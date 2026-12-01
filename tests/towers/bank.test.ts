import {describe, expect, it} from 'vitest';
import {existsSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import type {AbilityDef, EffectDef, PathIndex, Tiers, TowerDef, VisualState} from '../../src/contracts';
import {legalTiers, sellRefund} from '../../src/contracts/rules';
import {getTower} from '../../src/content/towers/bank';

const bank = getTower();
const artRoot = fileURLToPath(new URL('../../public/art/towers/bank/', import.meta.url));
const prices = [[660,1315,3285,7875,19690],[625,1250,3125,7500,18750],[595,1190,2970,7125,17815]];

/** Contract v1 merge fixture; intentionally independent of unfinished combat and engine modules. */
function resolveFixture(tiers:Tiers):{effects:EffectDef[]; abilities:AbilityDef[]; visual:VisualState; overlay?:string} {
 if (!legalTiers(tiers)) throw new RangeError('illegal tiers');
 const effects = new Map(bank.effects.map(e => [e.id,e]));
 const abilities = new Map(bank.abilities.map(a => [a.id,a]));
 for (const p of [0,1,2] as PathIndex[]) {
  for (let i=0; i<tiers[p]; i++) {
   const u = bank.paths[p].upgrades[i];
   for (const e of u.effects??[]) effects.set(e.id,e);
   for (const a of u.abilities??[]) abilities.set(a.id,a);
  }
 }
 const candidates = ([0,1,2] as PathIndex[]).filter(p=>tiers[p]>0);
 const main = candidates.sort((a,b)=>tiers[b]-tiers[a]||a-b)[0];
 const secondary = candidates.find(p=>p!==main);
 return {
  effects:[...effects.values()], abilities:[...abilities.values()],
  visual:main===undefined?bank.visual:bank.paths[main].upgrades[tiers[main]-1].visual,
  overlay:secondary===undefined?undefined:`/art/towers/bank/${'abc'[secondary]}${tiers[secondary]}-overlay.svg`,
 };
}
function effect(t:Tiers,id:string):EffectDef|undefined {return resolveFixture(t).effects.find(e=>e.id===id);}
function ability(t:Tiers,id:string):AbilityDef|undefined {return resolveFixture(t).abilities.find(a=>a.id===id);}

describe('Кристальный банк: frozen API и цены',()=>{
 it('зарабатывает без атаки и соответствует базовому контракту',()=>{
  expect(bank).toMatchObject({id:'bank',cost:1250,footprint:26,placement:'land',category:'economy'});
  expect(bank.attack).toMatchObject({damage:0,interval:1,range:0});
  expect(bank.effects).toEqual([expect.objectContaining({kind:'income',power:70})]);
 });
 it('имеет 15 уникальных улучшений с точной таблицей цен и валидными конечными полями',()=>{
  expect(bank.paths).toHaveLength(3);
  const ids = new Set<string>();
  for (const [p,path] of bank.paths.entries()) {
   expect(path.upgrades).toHaveLength(5);
   for (const [i,u] of path.upgrades.entries()) {
    expect(ids.has(u.id)).toBe(false);ids.add(u.id);
    expect(u.id).toBe(`bank-${'abc'[p]}${i+1}`);
    expect(u.tier).toBe(i+1);expect(u.cost).toBe(prices[p][i]);
    expect(u.cost).toBeGreaterThan(0);
    expect(u.name.length).toBeGreaterThan(10);
    expect(u.description.length).toBeGreaterThan(35);
    expect(u.replaceAttack).toBeUndefined();
    for (const number of Object.values(u.delta)) expect(Number.isFinite(number as number)).toBe(true);
    for (const e of u.effects??[]) {
     expect(e.id).toMatch(/^bank-/);
     for (const key of ['power','cap','interval','duration','radius'] as const) expect(Number.isFinite(e[key])).toBe(true);
     expect(e.power).toBeGreaterThan(0);
    }
    for (const a of u.abilities??[]) {
     expect(a.kind).toBe('mint');expect(a.power).toBeGreaterThan(0);
     expect(Number.isFinite(a.cooldown)).toBe(true);expect(a.cooldown).toBeGreaterThan(0);
    }
   }
  }
  expect(ids.size).toBe(15);
 });
 it('возвращает глубокую независимую копию',()=>{
  const first = getTower();
  first.paths[0].upgrades[0].cost = -1;
  first.attack.damage = 55;
  first.effects[0].power = 99999;
  expect(getTower().paths[0].upgrades[0].cost).toBe(660);
  expect(getTower().attack.damage).toBe(0);
  expect(getTower().effects[0].power).toBe(70);
 });
 it('никогда не превращает продажу в доход и не закладывает нелимитированный процент',()=>{
  for (const path of bank.paths) {
   let total = bank.cost;
   for (const u of path.upgrades) {
    total += u.cost;
    expect(sellRefund(total)).toBeLessThan(total);
    for (const e of u.effects??[]) if(e.kind==='interest'){
     expect(e.cap).toBeGreaterThan(0);
     expect(e.power).toBeGreaterThan(0);
     expect(e.power).toBeLessThan(1);
    }
   }
  }
 });
});

describe('Разрешение каждой легальной матрицы 0–5',()=>{
 it('для каждой допустимой комбинации сохраняет полную базовую экономику и уникальные эффекты',()=>{
  let legal=0;
  for(let a=0;a<=5;a++)for(let b=0;b<=5;b++)for(let c=0;c<=5;c++){
   const t:Tiers=[a,b,c];
   if(!legalTiers(t)){expect(()=>resolveFixture(t)).toThrow();continue;}
   legal++;
   const resolved=resolveFixture(t);
   expect(resolved.effects.some(e=>e.id==='bank-vault-yield'&&e.power===70)).toBe(true);
   expect(new Set(resolved.effects.map(e=>e.id)).size).toBe(resolved.effects.length);
   expect(new Set(resolved.abilities.map(e=>e.id)).size).toBe(resolved.abilities.length);
   const primary = t.indexOf(Math.max(...t));
   const expected = t[primary]===0 ? 'base' : `${'abc'[primary]}${t[primary]}`;
   expect(resolved.visual.asset).toBe(`/art/towers/bank/${expected}.svg`);
   const secondary = t.findIndex((n,p)=>n>0&&p!==primary);
   expect(resolved.overlay).toBe(secondary<0?undefined:`/art/towers/bank/${'abc'[secondary]}${t[secondary]}-overlay.svg`);
   const pathsAboveTwo=t.filter(n=>n>2);
   expect(pathsAboveTwo.length).toBeLessThanOrEqual(1);
   if(resolved.overlay)expect(t.filter(n=>n>0).length).toBe(2);
   if(a>0)expect(effect(t,'bank-interest')).toBeDefined();
   if(b>0)expect(effect(t,'bank-policy')).toBeDefined();
   if(c>1)expect(ability(t,'bank-redeem')).toBeDefined();
  }
  expect(legal).toBe(64);
 });
 it('все шесть финальных сочетаний сохраняют T5 и показывают соответствующую накладку T2',()=>{
  const variants:Tiers[]=[[5,2,0],[5,0,2],[2,5,0],[0,5,2],[2,0,5],[0,2,5]];
  for(const t of variants){
   const r=resolveFixture(t);
   const main=t.findIndex(n=>n===5);
   const second=t.findIndex(n=>n===2);
   expect(r.visual.asset).toBe(`/art/towers/bank/${'abc'[main]}5.svg`);
   expect(r.overlay).toBe(`/art/towers/bank/${'abc'[second]}2-overlay.svg`);
   expect(r.effects.some(e=>e.id==='bank-vault-yield')).toBe(true);
  }
 });
 it('процент, выплаты и возмещение Т5 заменяют старые уровни без суммирования самих себя',()=>{
  expect(effect([5,0,0],'bank-interest')).toMatchObject({power:0.085,cap:2250});
  expect(effect([0,5,0],'bank-policy')).toMatchObject({power:12});
  expect(effect([0,5,0],'bank-policy-premium')).toMatchObject({power:1400});
  expect(ability([0,0,5],'bank-redeem')).toMatchObject({power:5500,cooldown:270});
  expect(resolveFixture([5,0,0]).effects.filter(e=>e.kind==='interest')).toHaveLength(1);
  expect(resolveFixture([0,0,5]).abilities.filter(a=>a.kind==='mint')).toHaveLength(1);
  expect(effect([5,2,0],'bank-policy-premium')?.power).toBe(110);
  expect(effect([2,5,0],'bank-interest')?.cap).toBe(90);
  expect(ability([5,0,2],'bank-redeem')?.power).toBe(160);
 });
 it('экономические случаи: малый остаток, большой остаток и предел выплаты',()=>{
  const a5=effect([5,0,0],'bank-interest')!;
  const yieldOf=(credits:number)=>Math.min(credits*a5.power,a5.cap);
  expect(yieldOf(0)).toBe(0);
  expect(yieldOf(1000)).toBeCloseTo(85);
  expect(yieldOf(10000)).toBeCloseTo(850);
  expect(yieldOf(100000)).toBe(2250);
  expect(effect([5,0,0],'bank-maturity')?.power).toBe(475);
  expect(effect([0,0,5],'bank-coupon')?.power).toBe(400);
 });
});

describe('Художественный комплект',()=>{
 it('существуют все 16 модели и 6 накладок + автономный preview.html',()=>{
  const files=['base.svg',...['a','b','c'].flatMap(b=>[1,2,3,4,5].map(t=>`${b}${t}.svg`)),
   ...['a','b','c'].flatMap(b=>[1,2].map(t=>`${b}${t}-overlay.svg`))];
  expect(files).toHaveLength(22);
  for(const name of files){
   const full=`${artRoot}${name}`;
   expect(existsSync(full),name).toBe(true);
   const xml=readFileSync(full,'utf8');
   expect(xml).toContain('viewBox="0 0 128 128"');
   expect(xml).toMatch(/<path|<circle|<ellipse|<rect/);
   expect(xml).not.toMatch(/<script|<text|<foreignObject|(?:xlink:)?href\s*=|url\(https?:|<image\b/i);
   expect(xml.trim()).toMatch(/^<svg[\s\S]*<\/svg>$/);
  }
  const html=readFileSync(`${artRoot}preview.html`,'utf8');
  for(const file of files)expect(html).toContain(file);
  expect(html).not.toMatch(/https?:\/\/|<script/i);
 });
});
