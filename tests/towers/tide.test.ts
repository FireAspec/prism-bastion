import {readFileSync, existsSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import type {AttackDef, ResolvedTower, StatusSpec, Tiers, TowerDef} from '../../src/contracts';
import {legalTiers} from '../../src/contracts/rules';
import {getTower} from '../../src/content/towers/tide';

const artDir = join(process.cwd(), 'public/art/towers/tide');
const costs = [[425, 850, 2125, 5100, 12750],
  [450, 895, 2235, 5355, 13390],
  [405, 810, 2020, 4845, 12115]];

/** Frozen contract's order, reproduced locally while the shared engine is a stub. */
function resolveFixture(def: TowerDef, tiers: Tiers): ResolvedTower {
  const active = tiers.map((tier, path) => ({tier, path})).filter((x) => x.tier > 0);
  const main = active.sort((x, y) => y.tier - x.tier || x.path - y.path)[0];
  const replace = main && def.paths[main.path].upgrades
    .slice(0, main.tier).reverse().find((u) => !!u.replaceAttack)?.replaceAttack;
  const attack: AttackDef = structuredClone(replace ?? def.attack);
  const abilities = structuredClone(def.abilities);
  const effects = structuredClone(def.effects);
  let visual = structuredClone(def.visual);

  const mergeStatus = (status: StatusSpec) => {
    const index = attack.statuses.findIndex((s) => s.kind === status.kind);
    if (index === -1) attack.statuses.push(structuredClone(status));
    else {
      const old = attack.statuses[index];
      attack.statuses[index] = {
        ...old, power: Math.max(old.power, status.power),
        duration: Math.max(old.duration, status.duration),
        maxStacks: Math.max(old.maxStacks ?? 1, status.maxStacks ?? 1),
      };
    }
  };
  for (let path = 0; path < 3; path++) {
    for (const upgrade of def.paths[path].upgrades.slice(0, tiers[path])) {
      const delta = upgrade.delta;
      for (const [key, mul] of [
        ['damage', delta.damageMul], ['interval', delta.intervalMul],
        ['range', delta.rangeMul], ['shieldMultiplier', delta.shieldMultiplierMul],
        ['bossMultiplier', delta.bossMultiplierMul], ['projectileSpeed', delta.projectileSpeedMul],
        ['windup', delta.windupMul],
      ] as const) if (mul !== undefined) attack[key] *= mul;
      for (const [key, add] of [
        ['pierce', delta.pierceAdd], ['count', delta.countAdd],
        ['splash', delta.splashAdd], ['chains', delta.chainsAdd],
        ['chainRadius', delta.chainRadiusAdd], ['armorPierce', delta.armorPierceAdd],
        ['executeBelow', delta.executeBelowAdd], ['push', delta.pushAdd], ['arc', delta.arcAdd],
      ] as const) if (add !== undefined) attack[key] += add;
      if (delta.detects) attack.detects = true;
      for (const status of upgrade.addStatuses ?? []) mergeStatus(status);
      for (const effect of upgrade.effects ?? []) {
        const index = effects.findIndex((e) => e.id === effect.id);
        if (index !== -1) effects.splice(index, 1);
        effects.push(structuredClone(effect));
      }
      for (const ability of upgrade.abilities ?? []) {
        const index = abilities.findIndex((a) => a.id === ability.id);
        if (index !== -1) abilities.splice(index, 1);
        abilities.push(structuredClone(ability));
      }
    }
    if (main?.path === path) visual = structuredClone(def.paths[path].upgrades[tiers[path] - 1].visual);
  }
  const secondary = active.find((entry) => entry.path !== main?.path);
  return {
    attack, effects, abilities, visual,
    ...(main ? {mainPath: main.path as 0 | 1 | 2} : {}),
    ...(secondary ? {secondaryOverlay: `/art/towers/tide/${'abc'[secondary.path]}${secondary.tier}-overlay.svg`} : {}),
  };
}

function valid(tiers: Tiers): boolean {
  return legalTiers(tiers);
}

function allFinite(value: unknown): boolean {
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(allFinite);
  if (value !== null && typeof value === 'object') return Object.values(value).every(allFinite);
  return true;
}

describe('tide definition, prices and data', () => {
  it('has exactly 3 consecutive five-tier branches, distinct stable IDs and exact cost table', () => {
    const tower = getTower();
    expect(tower.id).toBe('tide');
    expect([tower.category, tower.placement, tower.cost, tower.footprint]).toEqual(['water', 'water', 850, 26]);
    expect([tower.attack.damage, tower.attack.interval, tower.attack.range]).toEqual([14, 1.3, 170]);
    expect(tower.attack.mode).toBe('shot');
    expect(tower.paths.map((p) => p.upgrades.length)).toEqual([5, 5, 5]);
    const ids = tower.paths.flatMap((path) => path.upgrades.map((u) => u.id));
    expect(new Set(ids).size).toBe(15);
    for (let path = 0; path < 3; path++) {
      expect(tower.paths[path].upgrades.map((u) => u.tier)).toEqual([1, 2, 3, 4, 5]);
      expect(tower.paths[path].upgrades.map((u) => u.cost)).toEqual(costs[path]);
      for (const u of tower.paths[path].upgrades) {
        expect(u.name.length).toBeGreaterThan(8);
        expect(u.description.length).toBeGreaterThanOrEqual(40);
        expect(u.cost).toBeGreaterThan(0);
        expect(allFinite(u)).toBe(true);
        if (u.tier <= 2) expect(u.replaceAttack).toBeUndefined();
      }
    }
    expect(allFinite(tower)).toBe(true);
  });

  it('returns a deep independent definition for content resolver safety', () => {
    const a = getTower();
    const b = getTower();
    a.attack.statuses[0].duration = 900;
    a.paths[0].upgrades[2].replaceAttack!.damage = 9999;
    a.paths[1].upgrades[0].delta.rangeMul = 100;
    expect(b.attack.statuses[0].duration).toBe(1.6);
    expect(b.paths[0].upgrades[2].replaceAttack!.damage).toBe(34);
    expect(b.paths[1].upgrades[0].delta.rangeMul).toBe(1.06);
  });

  it('resolves the complete legal tier matrix without nonfinite or invalid attacks', () => {
    const tower = getTower();
    let legal = 0;
    for (let a = 0; a <= 5; a++) for (let b = 0; b <= 5; b++) for (let c = 0; c <= 5; c++) {
      const tiers: Tiers = [a, b, c];
      if (!valid(tiers)) continue;
      legal++;
      const result = resolveFixture(tower, tiers);
      expect(allFinite(result), `matrix ${tiers}`).toBe(true);
      expect(result.attack.interval, `interval ${tiers}`).toBeGreaterThanOrEqual(0.05);
      expect(result.attack.damage, `damage ${tiers}`).toBeGreaterThan(0);
      expect(result.attack.range, `range ${tiers}`).toBeGreaterThan(0);
      expect(result.attack.pierce, `pierce ${tiers}`).toBeGreaterThan(0);
      expect(result.attack.count, `count ${tiers}`).toBeGreaterThan(0);
      expect(result.attack.statuses.length, `statuses ${tiers}`).toBeLessThanOrEqual(3);
      // Ring contact uses min(range, splash); never trigger outside the hit zone.
      if (result.attack.mode === 'ring') expect(result.attack.splash, `ring ${tiers}`).toBeGreaterThanOrEqual(result.attack.range);
      expect(result.attack.push, `push ${tiers}`).toBeLessThanOrEqual(36);
    }
    expect(legal).toBe(64);
  });

  it('keeps six main T5 silhouettes and distinctive cross-path properties', () => {
    const tower = getTower();
    let checked = 0;
    for (let main = 0; main < 3; main++) for (let secondary = 0; secondary < 3; secondary++) {
      if (main === secondary) continue;
      const tiers: Tiers = [0, 0, 0];
      tiers[main] = 5;
      const unmodified = resolveFixture(tower, tiers);
      tiers[secondary] = 2;
      const result = resolveFixture(tower, tiers);
      expect(result.mainPath).toBe(main);
      expect(result.visual.asset).toBe(unmodified.visual.asset);
      expect(result.secondaryOverlay).toBe(`/art/towers/tide/${'abc'[secondary]}2-overlay.svg`);
      expect(existsSync(join(artDir, `${'abc'[secondary]}2-overlay.svg`))).toBe(true);
      expect(result.attack).not.toEqual(unmodified.attack);
      checked++;
    }
    expect(checked).toBe(6);
  });

  it('uses attack mode transitions, finite hard-control durations and finite nova cooldowns', () => {
    const tower = getTower();
    expect(tower.paths.map((path) => path.upgrades[4].replaceAttack?.mode))
      .toEqual(['tide', 'ring', 'ring']);
    for (const path of tower.paths) {
      const final = path.upgrades[4];
      expect(final.replaceAttack?.count).toBeGreaterThanOrEqual(1);
      expect(final.abilities?.[0].kind).toBe('nova');
      expect(final.abilities?.[0].cooldown).toBeGreaterThanOrEqual(60);
      for (const status of final.replaceAttack?.statuses ?? []) {
        expect(status.duration).toBeLessThanOrEqual(4);
        if (status.kind === 'freeze') expect(status.duration).toBeLessThanOrEqual(0.5);
      }
    }
    expect(tower.effects).toEqual([]);
  });
});

describe('tide SVG and preview assets', () => {
  it('contains exactly 16 full SVGs, 6 transparent overlays and an HTML contact sheet', () => {
    const models = ['base', ...['a', 'b', 'c'].flatMap((p) => [1, 2, 3, 4, 5].map((n) => p + n))];
    const overlays = ['a', 'b', 'c'].flatMap((p) => [1, 2].map((n) => `${p}${n}-overlay`));
    const files = readdirSync(artDir);
    expect(files.filter((x) => x.endsWith('.svg')).length).toBe(22);
    for (const name of [...models, ...overlays]) {
      const svg = readFileSync(join(artDir, `${name}.svg`), 'utf8');
      expect(svg).toContain('viewBox="0 0 128 128"');
      expect(svg).toContain('<path');
      expect(svg).not.toMatch(/<script|<text\b|<image\b|<foreignObject|\bhref\s*=|@import|url\(\s*https?:/i);
      expect(svg).not.toMatch(/NaN|Infinity|undefined/);
    }
    const preview = readFileSync(join(artDir, 'preview.html'), 'utf8');
    for (const name of [...models, ...overlays]) expect(preview).toContain(`${name}.svg`);
  });
});
