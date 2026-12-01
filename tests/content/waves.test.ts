import {describe, expect, it} from 'vitest';
import type {Difficulty, DifficultyDef, EnemyDef, WaveDef} from '../../src/contracts';
import {getEndlessWave, getWaveBudgetLedger, getWaveLayerBudget, getWaves, getWaveSet} from '../../src/content/waves';

const regular = [
  'scarlet', 'amber', 'lemon', 'jade', 'azure', 'violet', 'iron', 'glass',
  'cloak', 'regrow', 'shield', 'split', 'ruby', 'glacier', 'copper', 'obsidian',
  'dart', 'swarm', 'aegis', 'royal', 'hollow', 'prismatic', 'juggernaut', 'herald',
];
const bosses: Record<number, string> = {
  10: 'boss-carapace', 20: 'boss-brood', 40: 'boss-mirror',
  60: 'boss-chrono', 80: 'boss-tempest', 100: 'boss-eclipse',
};
const ids = new Set([...regular, ...Object.values(bosses)]);

// Stand-in catalogue: the owning enemy/boss modules are independent and still
// have placeholders on the frozen base. No imports from unfinished neighbours.
function enemy(id: string, bounty: number, children: EnemyDef['children'] = [],
  phases: NonNullable<EnemyDef['boss']>['phases'] = []): EnemyDef {
  return {
    id, name: id, description: '', color: '#f0f', shape: 'orb', hp: 20, speed: 50,
    bounty, leak: 1, radius: 10, armor: 0, shield: 0, regen: 0,
    cloaked: false, flying: false, resist: {}, children,
    layers: [{hp: 12, cash: Math.floor(bounty / 2), color: '#a0a'},
      {hp: 8, cash: Math.ceil(bounty / 2), color: '#f0f'}],
    ...(phases.length ? {boss: {controlFactor: 0.5, phases}} : {}),
  };
}
const phase = (spawn: string, count: number) =>
  ({atHealth: 0.5, shield: 0, speedMul: 1, spawn, count, interval: 1});

describe('100 campaign rounds', () => {
  const waves = getWaves();
  it('contains exactly sequential 1..100 rounds, each with a unique schedule', () => {
    expect(waves.map(x => x.number)).toEqual(Array.from({length: 100}, (_, i) => i + 1));
    expect(new Set(waves.map(x => JSON.stringify(x.groups)) ).size).toBe(100);
  });
  it('uses only declared spawn/boss IDs and finite nonnegative schedules', () => {
    for (const wave of waves) {
      expect(wave.preview.length).toBeGreaterThan(4);
      expect(wave.reward).toBe(80 + 4 * wave.number);
      expect(wave.groups.length).toBeGreaterThan(0);
      expect(wave.boss).toBe(bosses[wave.number]);
      for (const group of wave.groups) {
        expect(ids.has(group.enemy), `Wave ${wave.number}: ${group.enemy}`).toBe(true);
        expect(Number.isSafeInteger(group.count) && group.count > 0).toBe(true);
        expect(Number.isFinite(group.at) && group.at >= 0).toBe(true);
        expect(Number.isFinite(group.every) && group.every >= 0).toBe(true);
        expect(Number.isSafeInteger(group.lane) && group.lane >= 0).toBe(true);
        if (group.count > 1) expect(group.every).toBeGreaterThan(0);
        expect(Number.isFinite(group.at + (group.count - 1) * group.every)).toBe(true);
        if (group.hpMul !== undefined) expect(Number.isFinite(group.hpMul) && group.hpMul > 0).toBe(true);
        if (group.speedMul !== undefined) expect(Number.isFinite(group.speedMul) && group.speedMul > 0).toBe(true);
        if (group.enemy.startsWith('boss-')) {
          expect(group.enemy).toBe(wave.boss);
          expect(group.count).toBe(1);
        }
      }
      if (wave.boss) {
        expect(wave.groups.filter(x => x.enemy === wave.boss)).toHaveLength(1);
      }
    }
    for (const before of [9, 19, 39, 59, 79, 99]) {
      expect(waves[before - 1].preview).toContain('Предупреждение');
    }
  });
  it.each([['easy', 40], ['normal', 60], ['hard', 80], ['extreme', 100]] as const)(
    '%s ends on its intended boss at wave %i', (difficulty, rounds) => {
      const selected = getWaveSet(difficulty);
      expect(selected).toHaveLength(rounds);
      expect(selected[rounds - 1].boss).toBe(bosses[rounds]);
      expect(selected).toEqual(waves.slice(0, rounds));
    },
  );
  it('returns independent copies to prevent cross-run schedule mutation', () => {
    const snapshot = getWaves();
    snapshot[0].groups[0].count = 9000;
    snapshot[0].preview = 'modified';
    getWaveSet('easy')[0].groups[0].at = 1000;
    expect(getWaves()[0]).toEqual(waves[0]);
    expect(() => getWaveSet('invalid' as Difficulty)).toThrow(RangeError);
    expect(() => getWaveSet('constructor' as Difficulty)).toThrow(RangeError);
  });
  it('has no busy-spawn spikes in the opening tutorial', () => {
    const openings = waves.slice(0, 10);
    expect(openings[0].groups.reduce((n, group) => n + group.count, 0)).toBe(8);
    for (const wave of openings) {
      expect(wave.groups.reduce((n, group) => n + group.count, 0)).toBeLessThanOrEqual(30);
      // This is pacing hygiene, NOT proof the map is winnable.
      expect(wave.groups.every(group => group.every === 0 || group.every >= 1.1)).toBe(true);
    }
  });
});

describe('deterministic endless', () => {
  const catalogue = [enemy('tiny', 3), enemy('splitter', 10, [{id: 'tiny', count: 3}]),
    enemy('medium', 9), enemy('heavy', 40), enemy('boss', 100, [], [phase('tiny', 5)])];
  it('repeats bit-for-bit for the same seed and is independent of input ordering', () => {
    for (const n of [101, 102, 125, 260, 1000]) {
      const first = getEndlessWave(n, -1245, catalogue);
      expect(first).toEqual(getEndlessWave(n, -1245, [...catalogue].reverse()));
      expect(first).toEqual(getEndlessWave(n, -1245, catalogue));
      expect(first.number).toBe(n);
      expect(first.reward).toBe(0);
      expect(first.boss).toBeUndefined();
    }
  });
  it('bounds roots and forbids split/phase summons, with HP and speed scaling', () => {
    let previous = 0;
    for (const n of [101, 103, 120, 150, 300, 1000, 10000]) {
      const wave = getEndlessWave(n, 42, catalogue);
      const roots = wave.groups.reduce((sum, group) => sum + group.count, 0);
      expect(roots).toBeLessThanOrEqual(36);
      expect(roots).toBeGreaterThanOrEqual(previous);
      expect(wave.groups.every(x => !['splitter', 'boss'].includes(x.enemy))).toBe(true);
      expect(wave.groups.every(x => x.hpMul! >= 1 && x.hpMul! <= 24)).toBe(true);
      expect(wave.groups.every(x => x.speedMul! >= 1 && x.speedMul! <= 1.8)).toBe(true);
      for (const group of wave.groups) {
        expect(group.count).toBeGreaterThan(0);
        expect(group.every).toBeGreaterThan(0);
        expect(group.lane).toBeGreaterThanOrEqual(0);
        expect(group.lane).toBeLessThan(4);
      }
      previous = roots;
    }
    expect(getEndlessWave(300, 42, catalogue).groups[0].hpMul)
      .toBeGreaterThan(getEndlessWave(101, 42, catalogue).groups[0].hpMul!);
  });
  it('mixes high seed bits and rejects ambiguous duplicate IDs', () => {
    const low = Array.from({length: 12}, (_, i) => getEndlessWave(101 + i, 7, catalogue));
    const high = Array.from({length: 12}, (_, i) => getEndlessWave(101 + i, 7 + 2 ** 32, catalogue));
    expect(low).not.toEqual(high);
    expect(() => getEndlessWave(101, 7, [...catalogue, catalogue[0]])).toThrow(RangeError);
  });
  it('rejects invalid indices, seeds, or no eligible units', () => {
    for (const value of [0, 100, -1, 1.5, NaN, Infinity]) {
      expect(() => getEndlessWave(value, 2, catalogue)).toThrow(RangeError);
    }
    expect(() => getEndlessWave(101, NaN, catalogue)).toThrow(RangeError);
    expect(() => getEndlessWave(101, 2, [catalogue[1]])).toThrow(RangeError);
  });
});

describe('potential layer budget, including descendants and phase spawns', () => {
  const definitions = [enemy('scarlet', 3), enemy('split', 4, [{id: 'scarlet', count: 2}]),
    enemy('iron', 9), enemy('boss-carapace', 18, [], [phase('iron', 3)])];
  const wave: WaveDef = {number: 10, preview: 'fixture', reward: 120, boss: 'boss-carapace',
    groups: [{enemy: 'split', count: 2, at: 1, every: 1, lane: 0},
      {enemy: 'boss-carapace', count: 1, at: 2, every: 0, lane: 0}]};
  it('sums exactly every payable layer, each descendant, and every boss summon', () => {
    // 2 × (4 + 2×3) + (18 + 3×9) = 65, not 65 + bounties + reward.
    expect(getWaveLayerBudget(wave, definitions)).toBe(65);
    expect(getWaveLayerBudget({...wave, groups: [wave.groups[0]]}, definitions)).toBe(20);
    expect(getWaveLayerBudget({...wave, groups: [wave.groups[1]]}, definitions)).toBe(45);
    expect(getWaveLayerBudget(wave, [...definitions].reverse())).toBe(65);
  });
  it('fails explicitly for missing IDs and wrong layer-control totals', () => {
    expect(() => getWaveLayerBudget(wave, definitions.slice(1))).toThrow('Missing enemy');
    expect(() => getWaveLayerBudget(wave, [...definitions, definitions[0]])).toThrow('Duplicate');
    expect(() => getWaveLayerBudget(wave, definitions.map(x => x.id === 'split' ?
      {...x, bounty: 999} : x))).toThrow('mismatch');
  });
});

describe('generation limit', () => {
  it('includes generations 0 through 3, but never pays generation 4', () => {
    const chain = [enemy('a', 1, [{id: 'b', count: 2}]), enemy('b', 3, [{id: 'c', count: 2}]),
      enemy('c', 5, [{id: 'd', count: 2}]), enemy('d', 7, [{id: 'a', count: 2}]),
      enemy('boss', 11, [], [phase('a', 1)])];
    const root: WaveDef = {number: 1, reward: 84, preview: 'fixture',
      groups: [{enemy: 'a', count: 1, at: 1, every: 1, lane: 0}]};
    expect(getWaveLayerBudget(root, chain)).toBe(83);
    expect(getWaveLayerBudget({...root, groups: [{...root.groups[0], enemy: 'boss'}]}, chain)).toBe(38);
    expect(getWaveLayerBudget({...root, groups: [...root.groups, {...root.groups[0], enemy: 'boss'}]}, chain)).toBe(121);
  });
});

describe('per-wave theoretical purchasing budget', () => {
  const catalogue = [
    ...regular.map((id, i) => enemy(id, i % 4 === 0 ? 3 : i + 2,
      id === 'split' ? [{id: 'scarlet', count: 2}] :
        id === 'prismatic' ? [{id: 'royal', count: 2}] : [])),
    ...Object.values(bosses).map((id, i) => enemy(id, 50 + i * 50, [],
      [phase(i % 2 === 0 ? 'iron' : 'swarm', 2 + i)])),
  ];
  const presets: DifficultyDef[] = [
    {id: 'easy', name: 'easy', rounds: 40, lives: 200, startCredits: 1000,
      towerCostMul: 0.85, enemyHpMul: 0.85, roundRewardBase: 100,
      roundRewardStep: 5, popCashMul: 1, rewardMul: 0.7},
    {id: 'normal', name: 'normal', rounds: 60, lives: 150, startCredits: 900,
      towerCostMul: 1, enemyHpMul: 1, roundRewardBase: 80,
      roundRewardStep: 4, popCashMul: 1, rewardMul: 1},
    {id: 'hard', name: 'hard', rounds: 80, lives: 100, startCredits: 850,
      towerCostMul: 1.1, enemyHpMul: 1.1, roundRewardBase: 60,
      roundRewardStep: 3, popCashMul: 1, rewardMul: 1.35},
    {id: 'extreme', name: 'extreme', rounds: 100, lives: 1, startCredits: 850,
      towerCostMul: 1.2, enemyHpMul: 1.2, roundRewardBase: 50,
      roundRewardStep: 2, popCashMul: 1, rewardMul: 1.7},
  ];

  // Event-based oracle: physically expand spawn roots, split children and phase
  // summons, then deposit each layer's fixed-point cents separately.
  function simulateNoPurchaseIncome(def: DifficultyDef, half: boolean) {
    const factor = half ? 0.5 : 1;
    let cents = Math.round(def.startCredits * factor * 100);
    const map = new Map(catalogue.map(value => [value.id, value]));
    const check = [];
    for (const wave of getWaveSet(def.id)) {
      const before = cents;
      const stack: {id: string; generation: number}[] = [];
      for (const group of wave.groups) for (let n = 0; n < group.count; n++) stack.push({id: group.enemy, generation: 0});
      let payout = 0;
      while (stack.length) {
        const {id, generation} = stack.pop()!;
        const current = map.get(id)!;
        for (const layer of current.layers) {
          cents += Math.round(layer.cash * factor * def.popCashMul * 100);
          payout += layer.cash;
        }
        if (generation < 3) {
          for (const child of current.children) for (let n = 0; n < child.count; n++)
            stack.push({id: child.id, generation: generation + 1});
          for (const p of current.boss?.phases ?? []) {
            if (p.spawn) for (let n = 0; n < p.count; n++) stack.push({id: p.spawn, generation: generation + 1});
          }
        }
      }
      cents += Math.round((def.roundRewardBase + def.roundRewardStep * wave.number) * factor * 100);
      check.push({before, after: cents, layerCash: payout});
    }
    return check;
  }

  it.each(presets.flatMap(preset => [
    {preset, halfCash: false}, {preset, halfCash: true},
  ]))('audits every $preset.id round (half-cash $halfCash) against individual pay events',
    ({preset, halfCash}) => {
      const rows = getWaveBudgetLedger(preset, catalogue, halfCash);
      const oracle = simulateNoPurchaseIncome(preset, halfCash);
      expect(rows).toHaveLength(preset.rounds);
      for (let n = 0; n < rows.length; n++) {
        expect(rows[n].wave).toBe(n + 1);
        expect(rows[n].layerCash).toBe(oracle[n].layerCash);
        expect(rows[n].beforeCredits * 100 + rows[n].beforeSubunits).toBe(oracle[n].before);
        expect(rows[n].afterCredits * 100 + rows[n].afterSubunits).toBe(oracle[n].after);
      }
    });

  it('gets known first-wave receipts and retains partial half-cash credits', () => {
    const easy = getWaveBudgetLedger(presets[0], catalogue);
    const half = getWaveBudgetLedger(presets[0], catalogue, true);
    expect(easy[0]).toMatchObject({beforeCredits: 1000, afterCredits: 1129,
      beforeSubunits: 0, afterSubunits: 0, layerCash: 24, roundReward: 105});
    expect(half[0]).toMatchObject({beforeCredits: 500, afterCredits: 564,
      beforeSubunits: 0, afterSubunits: 50, layerCash: 24, roundReward: 52.5});
    expect(half[1].beforeSubunits).toBe(50);
  });

  it('rounds each layer event separately at fractional pop-cash rates', () => {
    const def = {...presets[0], popCashMul: 0.333};
    const rows = getWaveBudgetLedger(def, catalogue);
    const oracle = simulateNoPurchaseIncome(def, false);
    // The eight scarlets each pay layer amounts of 1 and 2: 33c + 67c.
    // Rounding the total of 24 credits at once instead gives only 799c.
    expect(rows[0].afterCredits).toBe(1113);
    expect(rows[0].afterSubunits).toBe(0);
    expect(rows[0].afterCredits * 100 + rows[0].afterSubunits).toBe(oracle[0].after);
    const half = getWaveBudgetLedger(def, catalogue, true);
    const halfOracle = simulateNoPurchaseIncome(def, true);
    expect(half[0].afterCredits * 100 + half[0].afterSubunits).toBe(halfOracle[0].after);
  });

  it('applies map overrides without changing the rule-owned round payout', () => {
    const base = getWaves()[0];
    const overrides = {1: {number: 999, reward: 99999, groups: [{...base.groups[0], count: 2}]}};
    const rows = getWaveBudgetLedger(presets[0], catalogue, true, overrides);
    expect(rows[0]).toMatchObject({wave: 1, layerCash: 6, paidLayerSubunits: 300,
      roundReward: 52.5, afterCredits: 555, afterSubunits: 50});
    expect(rows[1]).toMatchObject({beforeCredits: 555, beforeSubunits: 50});
    expect(getWaves()[0]).toEqual(base);
  });
  it('rejects malformed economy rules and non-matching round prefixes', () => {
    expect(() => getWaveBudgetLedger({...presets[0], rounds: 60}, catalogue)).toThrow(RangeError);
    expect(() => getWaveBudgetLedger({...presets[0], id: 'constructor' as Difficulty}, catalogue)).toThrow(RangeError);
    expect(() => getWaveBudgetLedger({...presets[0], popCashMul: NaN}, catalogue)).toThrow(RangeError);
    expect(() => getWaveBudgetLedger(presets[0], catalogue.slice(1))).toThrow('Missing enemy');
    expect(() => getWaveLayerBudget(getWaves()[0],
      catalogue.map(def => def.id === 'scarlet' ? {...def, hp: 21} : def)))
      .toThrow('HP mismatch');
  });
});

// Isolated cross-branch replay diagnostic. Run only on this branch's push CI.
// No other branch is merged or modified; the temporary checkout is deleted.
if (process.env.GITHUB_ACTIONS === 'true' && process.env.GITHUB_EVENT_NAME === 'push' &&
    process.env.GITHUB_REF === 'refs/heads/feature/35-waves') {
  it('replays the first map against pinned real battle modules', async () => {
    const fs = await import('node:fs');
    const {join, dirname} = await import('node:path');
    const {execFileSync} = await import('node:child_process');
    const work = fs.mkdtempSync(join(process.cwd(), '.wave-replay-'));
    const sources: [string, string[]][] = [["f271f1d0d6f74ae9e93f2383fe8ecf1cf6fd1fd5",["src/engine/index.ts"]],["dcbc5f47ee3b969af0136f3358b612f2b92c8087",["src/combat/index.ts","src/combat/attack.ts","src/combat/damage.ts","src/combat/resolve.ts","src/combat/movement.ts"]],["dd61c9e729e17a2c15228a12214c0b2cfe6e07c6",["src/content/towers/needle.ts"]],["0d26e1e45200b51185fb024f94fb8e8df568b070",["src/content/towers/cannon.ts"]],["607168dc581b6c7674915c2bf68fc4339b9f8be2",["src/content/towers/frost.ts"]],["7c37cd4273133668b1cc94413a62a4a0fc8364bc",["src/content/towers/beacon.ts"]],["7700ba52616f891868d245bce3c31f5b7d8a9e57",["src/content/enemies.ts"]],["72484b375dbc5b750c0c44af8dbce3bfd394a8db",["src/content/bosses.ts"]],["97e80c3ef5c5df46ec13eb0ada4373a31bfa202f",["src/content/maps/lantern-garden.ts"]],["8b87f04384ccd824bec77adfa513eff2245cf9b8",["src/modes/index.ts","src/modes/catalog.ts"]],["d08adb3da215d604d18bf886ceab71fd1b50f382",["src/content/economy.ts"]],["1580e23057a2fa2ea58b351574e2c550cfe6409d",["src/balance/replay.mjs","src/balance/strategies.mjs"]]];
    try {
      execFileSync('git', ['fetch', '--no-tags', '--depth=1', 'origin', ...sources.map(([sha]) => sha)],
        {stdio: 'pipe', timeout: 90000});
      for (const [sha, paths] of sources) for (const path of paths) {
        const destination = join(work, path);
        fs.mkdirSync(dirname(destination), {recursive: true});
        fs.writeFileSync(destination, execFileSync('git', ['show', sha + ':' + path], {maxBuffer: 8*1024*1024}));
      }
      fs.cpSync('src/contracts', join(work, 'src/contracts'), {recursive: true});
      fs.copyFileSync('src/content/waves.ts', join(work, 'src/content/waves.ts'));
      const runner = join(work, 'replay.mjs');
      fs.writeFileSync(runner, "import {createGame} from './src/engine/index.ts';\nimport {createCombat} from './src/combat/index.ts';\nimport {getTower as needle} from './src/content/towers/needle.ts';\nimport {getTower as cannon} from './src/content/towers/cannon.ts';\nimport {getTower as frost} from './src/content/towers/frost.ts';\nimport {getTower as beacon} from './src/content/towers/beacon.ts';\nimport {getEnemies} from './src/content/enemies.ts';\nimport {getBosses} from './src/content/bosses.ts';\nimport {getWaves,getEndlessWave} from './src/content/waves.ts';\nimport {getMap} from './src/content/maps/lantern-garden.ts';\nimport {getDifficulties,getModes} from './src/modes/index.ts';\nimport {getEconomy} from './src/content/economy.ts';\nimport {recordRun,replay,digest} from './src/balance/replay.mjs';\nimport {positions,sampleLanes} from './src/balance/strategies.mjs';\nconst cfg={version:1,towers:[needle(),cannon(),frost(),beacon()],enemies:[...getEnemies(),...getBosses()],waves:getWaves(),maps:[getMap()],modes:getModes(),difficulties:getDifficulties(),knowledge:[],campaign:[],economy:getEconomy(),contentVersion:'wave-audit-v1',knowledgeDiscount:0,startCredits:900,startLives:150,sellRatio:.7};\ncfg.contentDigest=digest(cfg);\ncfg.endlessWave=(n,s)=>getEndlessWave(n,s,cfg.enemies);\nconst seed=3512026;\nconst cell={mapId:'lantern-garden',difficulty:'easy',modeId:'standard',players:1,availableTowers:['needle','cannon','frost','beacon'],profile:'first-arrival'};\nconst combat=createCombat(), map=cfg.maps[0], samples=sampleLanes(map,12);\nconst plans=[\n['needle:220:R','needle:240:R','beacon:010:R','needle:250:R','needle:420:L','beacon:010:L','needle:520:L','needle:420:R','needle:042:L','needle:042:R'],\n['needle:202:R','needle:402:R','beacon:010:R','needle:502:R','needle:240:L','beacon:010:L','needle:250:L','needle:420:R','needle:420:L'],\n['needle:220:R','needle:420:R','beacon:010:R','needle:520:R','needle:240:L','beacon:010:L','needle:250:L','needle:420:R','needle:420:L'],\n['needle:220:R','needle:420:R','beacon:010:R','needle:520:R','needle:240:R','needle:250:R','frost:003:R','needle:420:R','needle:420:R'],\n['needle:202:R','needle:402:R','beacon:010:R','needle:502:R','needle:240:R','needle:250:R','beacon:210:R','needle:420:L','beacon:010:L','needle:420:L']\n];\nfunction makePlan(plan,focus=false){\n let cursor=0, active=null, prior=[];\n const candidates=new Map();\n return ({state,issue})=>{\n  if(focus){\n   const s=state();\n   const desired=s.enemies.some(e=>e.defId.startsWith('boss-'))?'strong':'first';\n   for(const t of s.towers)if(t.defId!=='beacon'&&t.targeting!==desired)issue({type:'target',tower:t.id,targeting:desired,actor:'p1'});\n  }\n  for(let i=0;i<40 && cursor<plan.length;i++){\n   let s=state(); const [id,tierstr,area]=plan[cursor].split(':'); const tiers=[...tierstr].map(Number), def=cfg.towers.find(t=>t.id===id);\n   const extend=prior.findLast(t=>t.id===id&&t.area===area&&t.tiers.every((n,k)=>n<=tiers[k])&&t.tiers.some((n,k)=>n<tiers[k]));\n   if(!active&&extend)active=extend;\n   if(!active){\n    if(s.credits<Math.ceil(def.cost*s.rules.towerCostMul))return;\n    const resolved=combat.resolveTower(def,tiers);\n    const range=resolved.attack.range;\n    const center=area==='R'?{x:980,y:300}:{x:325,y:525};\n    const key=id+':'+tierstr+':'+area;\n    if(!candidates.has(key)){\n     const pp=positions(map,def,samples,14).map(({p})=>{\n      const cover=samples[0].reduce((n,q)=>n+(Math.hypot(p.x-q.x,p.y-q.y)<=range?q.weight:0),0);\n      return {p,score:cover-Math.hypot(p.x-center.x,p.y-center.y)*1.4};\n     }).sort((a,b)=>b.score-a.score);\n     candidates.set(key,pp);\n    }\n    let pp=candidates.get(key).filter(({p})=>s.towers.every(t=>Math.hypot(p.x-t.pos.x,p.y-t.pos.y)>=52));\n    if(id==='beacon')pp=pp.map(v=>({...v,score:v.score+s.towers.filter(t=>t.defId!=='beacon'&&Math.hypot(v.p.x-t.pos.x,v.p.y-t.pos.y)<175).length*400})).sort((a,b)=>b.score-a.score);\n    let ok=false;\n    for(const {p} of pp.slice(0,100)){if(issue({type:'place',tower:id,pos:p,actor:'p1'})){const t=state().towers.at(-1);active={entity:t.id,id,area,tiers:[...t.tiers]};prior.push(active);ok=true;break;}}\n    if(!ok)return;\n   }\n   s=state();let t=s.towers.find(t=>t.id===active.entity);\n   if(t.tiers.every((n,k)=>n===tiers[k])){active.tiers=[...t.tiers];active.done=true;active=null;cursor++;continue;}\n   // Buy secondary path first, then primary to preserve early damage.\n   const order=tiers[0]>=3?[1,2,0]:tiers[1]>=3?[0,2,1]:[0,1,2];\n   const p=order.find(k=>t.tiers[k]<tiers[k]);\n   if(!issue({type:'upgrade',tower:t.id,path:p,actor:'p1'}))return;\n   active.tiers=[...state().towers.find(v=>v.id===t.id).tiers];\n  }\n };\n}\nlet bossLeaks=[],bossIds=new Set(),purchases=[];\nconst makeEngine=options=>{bossLeaks=[];bossIds=new Set();purchases=[];const actual=createGame(cfg,options,createCombat());return {\n dispatch:c=>{const before=actual.getSnapshot();const result=actual.dispatch(c);if(result.ok&&['place','upgrade'].includes(c.type))purchases.push({tick:before.tick,wave:before.wave,before:before.credits,command:c,after:actual.getSnapshot().credits});return result;},\n step:dt=>actual.step(dt),\n getSnapshot:()=>{const s=actual.getSnapshot();for(const e of s.enemies)if(e.defId.startsWith('boss-'))bossIds.add(e.id);return s;},\n drainEvents:()=>{const events=actual.drainEvents();for(const e of events)if(e.kind==='leak'&&bossIds.has(e.target))bossLeaks.push(e.target);return events;}\n }};\nlet won=false;\nfor(const [i,focus] of [[0,false],[0,true],[2,true],[4,true]]){\n const id='targeted-'+i+(focus?'-strong':''),strategy={id,plan:plans[i]},policy=makePlan(plans[i],focus);\n try{\n const record=recordRun(cfg,cell,seed,strategy,makeEngine,policy,480000);\n const leaks=[...bossLeaks],buy=[...purchases];\n console.log('WAVE_REPLAY_ATTEMPT '+JSON.stringify({id,result:record.result,bossLeaks:leaks,digest:record.digest,actions:record.actions.length}));\n if(record.result.won){\n  const verify=replay(cfg,record,makeEngine,480000);\n  console.log('WAVE_REPLAY_VERIFIED '+JSON.stringify({verified:verify.won,bossLeaks,record,purchases:buy}));\n  won=won||verify.won;\n  if(verify.won&&bossLeaks.length===0)break;\n }\n }catch(error){console.log('WAVE_REPLAY_ERROR '+id+' '+String(error));}\n}\nif(!won)process.exitCode=1;\n");
      execFileSync(process.execPath, ['--import', 'tsx', runner], {stdio: 'inherit', timeout: 360000});
    } finally { fs.rmSync(work, {recursive: true, force: true}); }
  }, 460000);
}
