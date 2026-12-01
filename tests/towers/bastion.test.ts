import {readFileSync, existsSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import type {EffectDef, AbilityDef, PathIndex, ResolvedTower, Tiers, TowerDef} from '../../src/contracts';
import {legalTiers, upgradeCost, sellRefund} from '../../src/contracts/rules';
import {getTower} from '../../src/content/towers/bastion';

const prices = [[450,900,2250,5400,13500], [475,945,2365,5670,14175], [430,855,2140,5130,12825]];
const ART = join(process.cwd(), 'public/art/towers/bastion');

/** Contract-v1 fixture: primary replacement, then deltas A → B → C, then ID-based effects. */
function fixtureResolve(tower: TowerDef, tiers: Tiers): ResolvedTower {
  if (!legalTiers(tiers)) throw new RangeError('Illegal tier combination');
  const main = tiers.findIndex(t => t > 2) >= 0
    ? tiers.findIndex(t => t > 2)
    : tiers.indexOf(Math.max(...tiers));
  const mainPath = main as PathIndex;
  let attack = structuredClone(tower.attack);
  for (const step of tower.paths[mainPath].upgrades.slice(0, tiers[mainPath])) {
    if (step.replaceAttack) attack = structuredClone(step.replaceAttack);
  }
  const effects = new Map<string, EffectDef>(tower.effects.map(e => [e.id, structuredClone(e)]));
  const abilities = new Map<string, AbilityDef>(tower.abilities.map(a => [a.id, structuredClone(a)]));
  for (let p = 0; p < 3; p++) {
    for (const u of tower.paths[p].upgrades.slice(0, tiers[p])) {
      const d = u.delta;
      for (const field of ['damage','interval','range','shieldMultiplier','bossMultiplier','projectileSpeed','windup'] as const) {
        const key = `${field}Mul` as keyof typeof d;
        if (d[key] !== undefined) attack[field] *= d[key] as number;
      }
      for (const [key, target] of [
        ['pierceAdd','pierce'],['countAdd','count'],['splashAdd','splash'],['chainsAdd','chains'],
        ['chainRadiusAdd','chainRadius'],['armorPierceAdd','armorPierce'],['executeBelowAdd','executeBelow'],
        ['pushAdd','push'],['arcAdd','arc'],
      ] as const) {
        if (d[key] !== undefined) (attack[target] as number) += d[key] as number;
      }
      if (d.detects !== undefined) attack.detects = d.detects;
      for (const status of u.addStatuses ?? []) {
        const index = attack.statuses.findIndex(s => s.kind === status.kind);
        if (index === -1) attack.statuses.push(structuredClone(status));
        else attack.statuses[index] = structuredClone(status);
      }
      for (const effect of u.effects ?? []) effects.set(effect.id, structuredClone(effect));
      for (const ability of u.abilities ?? []) abilities.set(ability.id, structuredClone(ability));
    }
  }
  const secondary = tiers.findIndex((t,p) => p !== main && t > 0);
  const secondaryOverlay = secondary < 0 ? undefined :
    `/art/towers/bastion/${'abc'[secondary]}${tiers[secondary]}-overlay.svg`;
  const visual = tiers[main] ? structuredClone(tower.paths[main].upgrades[tiers[main]-1].visual)
    : structuredClone(tower.visual);
  return {attack, effects: [...effects.values()], abilities: [...abilities.values()], visual,
    secondaryOverlay, mainPath};
}

function localAsset(url: string): string {
  expect(url).toMatch(/^\/art\/towers\/bastion\/[a-z0-9-]+\.svg$/);
  return join(ART, url.split('/').at(-1)!);
}

describe('bastion catalog', () => {
  it('has contract-compatible baseline and independent data', () => {
    const first = getTower();
    expect(first).toMatchObject({id: 'bastion', cost: 900, footprint: 26, placement: 'land', category: 'support'});
    expect(first.attack).toMatchObject({damage: 6, interval: 1, range: 140, mode: 'shot'});
    expect(first.effects[0]).toMatchObject({kind: 'aura', stat: 'damage', power: 0.06});
    first.attack.damage = 10000;
    first.paths[0].upgrades[0].effects![0].power = 999;
    expect(getTower().attack.damage).toBe(6);
    expect(getTower().paths[0].upgrades[0].effects![0].power).toBe(1);
  });

  it('has exactly 15 positive, unique, sequential purchases at the agreed prices', () => {
    const tower = getTower();
    const ids = new Set<string>();
    expect(tower.paths).toHaveLength(3);
    tower.paths.forEach((path,p) => {
      expect(path.upgrades).toHaveLength(5);
      path.upgrades.forEach((up,i) => {
        expect(up.tier).toBe(i+1);
        expect(up.cost).toBe(prices[p][i]);
        expect(up.cost).toBe(upgradeCost(900,[1,1.05,0.95][p],up.tier));
        expect(up.name.length).toBeGreaterThan(8);
        expect(up.description.length).toBeGreaterThan(25);
        expect(ids.has(up.id)).toBe(false);
        ids.add(up.id);
        if (i < 2) expect(up.replaceAttack).toBeUndefined();
      });
    });
    expect(ids.size).toBe(15);
  });

  it('resolves the entire legal 3D tier matrix without invalid attacks, effects, or abilities', () => {
    const tower = getTower();
    let checked = 0;
    for (let a = 0; a <= 5; a++) for (let b = 0; b <= 5; b++) for (let c = 0; c <= 5; c++) {
      const tiers: Tiers = [a,b,c];
      if (!legalTiers(tiers)) {
        expect(() => fixtureResolve(tower,tiers)).toThrow();
        continue;
      }
      const result = fixtureResolve(tower,tiers);
      checked++;
      const atk = result.attack;
      for (const [k,v] of Object.entries(atk)) {
        if (typeof v === 'number') expect(Number.isFinite(v), `${tiers}/${k}`).toBe(true);
      }
      expect(atk.interval).toBeGreaterThanOrEqual(.05);
      expect(atk.count).toBeGreaterThanOrEqual(1);
      expect(atk.range).toBeGreaterThan(0);
      expect(atk.damage).toBeGreaterThan(0);
      expect(atk.statuses.every(s => Number.isFinite(s.power) && s.duration > 0)).toBe(true);
      expect(new Set(result.effects.map(e=>e.id)).size).toBe(result.effects.length);
      expect(new Set(result.abilities.map(a=>a.id)).size).toBe(result.abilities.length);
      for (const ability of result.abilities) if (ability.kind === "barrier") {
        expect(ability.power).toBeLessThanOrEqual(12);
        expect(ability.duration).toBe(0);
        expect(ability.radius).toBe(0);
      }
      for (const effect of result.effects) {
        for (const value of [effect.power,effect.radius,effect.interval,effect.duration,effect.cap]) {
          expect(Number.isFinite(value)).toBe(true);
          expect(value).toBeGreaterThanOrEqual(0);
        }
        if (effect.kind === 'aura' && effect.stat === 'damage') expect(effect.power).toBeLessThanOrEqual(.4);
        if (effect.kind === 'aura' && effect.stat === 'attackSpeed') expect(effect.power).toBeLessThanOrEqual(.5);
      }
      for (const ability of result.abilities) {
        for (const value of [ability.cooldown,ability.power]) {
          expect(Number.isFinite(value)).toBe(true);
          expect(value).toBeGreaterThan(0);
        }
      }
      expect(existsSync(localAsset(result.visual.asset))).toBe(true);
      if (result.secondaryOverlay) expect(existsSync(localAsset(result.secondaryOverlay))).toBe(true);
      const invested = tower.cost + tiers.reduce((sum,t,p) => sum + prices[p].slice(0,t).reduce((x,y)=>x+y,0),0);
      expect(sellRefund(invested)).toBe(Math.floor(invested*.7));
      expect(sellRefund(invested)).toBeLessThan(invested);
    }
    expect(checked).toBe(64);
  });

  it('preserves all six 5–2 cross silhouettes and their secondary overlays', () => {
    for (const [tiers,main,secondary] of [
      [[5,2,0],0,'b2'],[[5,0,2],0,'c2'],[[2,5,0],1,'a2'],
      [[0,5,2],1,'c2'],[[2,0,5],2,'a2'],[[0,2,5],2,'b2'],
    ] as const) {
      const result = fixtureResolve(getTower(),[...tiers]);
      expect(result.mainPath).toBe(main);
      expect(result.visual.asset).toContain(`${'abc'[main]}5.svg`);
      expect(result.secondaryOverlay).toContain(`${secondary}-overlay.svg`);
    }
  });

  it('has different T3 mechanics and genuine fifth-tier transformations', () => {
    const a3 = fixtureResolve(getTower(),[3,0,0]);
    const b3 = fixtureResolve(getTower(),[0,3,0]);
    const c3 = fixtureResolve(getTower(),[0,0,3]);
    expect([a3.attack.mode,b3.attack.mode,c3.attack.mode]).toEqual(['ring','melee','pulse']);
    expect(a3.effects.find(e=>e.kind==='barrier')?.power).toBe(1);
    expect(b3.attack.windup).toBeGreaterThan(0);
    expect(c3.abilities.find(a=>a.kind==='barrier')?.power).toBe(3);
    const a5 = fixtureResolve(getTower(),[5,0,0]);
    const b5 = fixtureResolve(getTower(),[0,5,0]);
    const c5 = fixtureResolve(getTower(),[0,0,5]);
    expect(a5.effects.find(e=>e.kind==='barrier')?.power).toBe(7);
    expect(a5.attack).toMatchObject({mode:'ring',damage:40.5,push:8});
    expect(b5.attack.mode).toBe('shot');
    expect(b5.attack.count).toBe(4);
    expect(b5.attack.splash).toBe(22);
    expect(b5.attack.armorPierce).toBe(7);
    expect(c5.attack.mode).toBe('ring');
    expect(c5.attack.damage).toBe(50);
    expect(c5.effects.find(e=>e.stat==='damage')?.power).toBe(.4);
    expect(c5.abilities.find(a=>a.kind==='barrier')).toMatchObject({power:12,duration:0,radius:0,cooldown:35});
  });

  it('applies early cross-effects without clobbering primary attacks', () => {
    const b5c2 = fixtureResolve(getTower(),[0,5,2]);
    expect(b5c2.attack.mode).toBe('shot');
    expect(b5c2.attack.count).toBe(4);
    expect(b5c2.attack.interval).toBeCloseTo(.75*.9*.9*.92);
    expect(b5c2.effects.find(e=>e.stat==='damage')?.power).toBe(.11);
    expect(b5c2.effects.find(e=>e.stat==='attackSpeed')?.power).toBe(.1);
    const a5b2 = fixtureResolve(getTower(),[5,2,0]);
    expect(a5b2.attack.mode).toBe('ring');
    expect(a5b2.attack.damage).toBeCloseTo(30*1.35*1.35);
    expect(a5b2.attack.interval).toBeCloseTo(.9*.9);
    const c5a2 = fixtureResolve(getTower(),[2,0,5]);
    expect(c5a2.attack.mode).toBe('ring');
    expect(c5a2.effects.some(e=>e.stat==='detect')).toBe(true);
    expect(c5a2.effects.some(e=>e.stat==='range')).toBe(true);
  });

  it('ships all 22 clean vector illustrations plus static contact sheet', () => {
    const names = ['base',...['a','b','c'].flatMap(path=>[1,2,3,4,5].map(n=>`${path}${n}`)),
      ...['a','b','c'].flatMap(path=>[1,2].map(n=>`${path}${n}-overlay`))];
    expect(names).toHaveLength(22);
    for (const name of names) {
      const svg = readFileSync(join(ART,`${name}.svg`),'utf8');
      expect(svg).toMatch(/<svg\b[^>]*viewBox="0 0 128 128"/);
      expect(svg).toContain('</svg>');
      expect(svg).toMatch(/<(?:path|polygon|circle|ellipse|rect)\b/);
      expect(svg.replace('http://www.w3.org/2000/svg','')).not.toMatch(/<script|<foreignObject|<text\b|<image\b|https?:\/\/|url\(https?:/i);
    }
    const preview = readFileSync(join(ART,'preview.html'),'utf8');
    for (const name of names) expect(preview).toContain(`${name}.svg`);
  });
});
