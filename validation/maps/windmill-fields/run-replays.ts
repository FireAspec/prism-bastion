/**
 * Strictly ordered, deterministic v1 replay adapter for the central engine.
 * `--static` validates candidate metadata without claiming a simulated win.
 * `--simulate` (or no flag) runs the real engine; stubs fail explicitly.
 */
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createGame} from '../../../src/engine';
import {createCombat} from '../../../src/combat';
import {loadContent} from '../../../src/content';
import {getMap} from '../../../src/content/maps/windmill-fields';
import type {CombatModule,GameCommand,GameConfig,GameEngine,PathIndex,PlayerInfo,Tiers,Vec,TowerDef} from '../../../src/contracts';
import {canUpgrade} from '../../../src/contracts/rules';
import {canPlaceLand} from './geometry';

export const ALLOWED_TOWERS = [
 'needle','cannon','frost','beacon','scatter','ember','saw','venom',
] as const;
const BASE_COSTS:Record<string,number>={
 needle:250,cannon:550,frost:500,beacon:600,
 scatter:425,ember:600,saw:650,venom:650,
};
const TICKS_PER_SECOND=60;
const MAX_TICKS_PER_WAVE=50_000;

type PlaceAction={beforeWave:number;tick:number;type:'place';slot:string;tower:string;pos:Vec};
type UpgradeAction={beforeWave:number;tick:number;type:'upgrade';slot:string;path:PathIndex};
export type ReplayAction=PlaceAction|UpgradeAction;
export type ReplayScenario={
 id:string;modeId:'standard'|'half-cash'|'iron-oath';difficulty:'easy';seed:number;
 expected:{won:null|boolean;endingLives:number|null;endingCredits:number|null;note:string};
 actions:ReplayAction[];
};
type ReplaySet={
 version:number;mapId:string;verification:string;verificationReason:string;
 profile:{unlockedTowers:string[];knowledge:string[];players:PlayerInfo[]};
 scenarios:ReplayScenario[];
};
export const REPLAYS=JSON.parse(readFileSync(new URL('./replays.json',import.meta.url),'utf8')) as ReplaySet;

/** Base placement prices. Not an assertion about pending upgrade pathFactors. */
export function baseCostEasy(tower:string):number {
 const base=BASE_COSTS[tower];
 if(!base)throw new Error(`Unknown first-visit tower: ${tower}`);
 return Math.ceil(base*.85);
}
export function guaranteedRoundIncome(beforeWave:number,halfCash:boolean):number {
 const n=beforeWave-1;
 // The actual engine keeps fractional pop earnings in hundredths of a credit;
 // this report excludes all pop earnings and ignores upgrades altogether.
 return Math.floor((n*100+5*n*(n+1)/2)*(halfCash?.5:1));
}
export interface StaticBudgetPoint {
 beforeWave:number;guaranteedRoundRewards:number;estimatedSpentOnBasePlacements:number;
 baseOnlyFloor:number;requiresLayerIncomeOrUpgradeAccounting:boolean;
}
export function staticBudget(scenario:ReplayScenario):StaticBudgetPoint[] {
 const out:StaticBudgetPoint[]=[];
 let placed=0;
 const groups=new Map<number,ReplayAction[]>();
 for(const action of scenario.actions){
  const values=groups.get(action.beforeWave)??[];values.push(action);groups.set(action.beforeWave,values);
 }
 for(const [beforeWave,actions] of [...groups.entries()].sort((a,b)=>a[0]-b[0])){
  placed+=actions.filter((a):a is PlaceAction=>a.type==='place').reduce((n,a)=>n+baseCostEasy(a.tower),0);
  const roundRewards=guaranteedRoundIncome(beforeWave,scenario.modeId==='half-cash');
  const initial=scenario.modeId==='half-cash'?500:1000;
  const baseOnlyFloor=initial+roundRewards-placed;
  out.push({beforeWave,guaranteedRoundRewards:roundRewards,
   estimatedSpentOnBasePlacements:placed,baseOnlyFloor,
   requiresLayerIncomeOrUpgradeAccounting:baseOnlyFloor<0||actions.some(a=>a.type==='upgrade')});
 }
 return out;
}

export function validateStaticReplay(set=REPLAYS):string[] {
 const errors:string[]=[];
 const allowed=new Set<string>(ALLOWED_TOWERS);
 const map=getMap();
 if(set.version!==1||set.mapId!==map.id)errors.push('Wrong replay version or map ID');
 if(set.verification!=='unverified')errors.push('Fixture must remain unverified until central simulation confirms it');
 if(set.profile.knowledge.length!==0)errors.push('Baseline profile must have no knowledge');
 if([...set.profile.unlockedTowers].sort().join(',')!==[...allowed].sort().join(','))
  errors.push('First-visit tower list has missing or future technology');
 if(set.profile.players.length!==1)errors.push('Baseline scenarios require exactly one solo player');
 if(set.scenarios.length!==3||new Set(set.scenarios.map(s=>s.modeId)).size!==3)
  errors.push('Expected three distinct standard/half-cash/iron-oath scenarios');
 for(const scenario of set.scenarios){
  if(scenario.expected.won!==null||scenario.expected.endingLives!==null||scenario.expected.endingCredits!==null)
   errors.push(`${scenario.id}: expected outcomes must be null before real replay`);
  if(scenario.difficulty!=='easy'||!Number.isSafeInteger(scenario.seed))
   errors.push(`${scenario.id}: invalid difficulty/seed`);
  let previousWave=0,previousTick=0,spentAtStart=0;
  const slots=new Map<string,{tower:string;tiers:Tiers}>(),points:Vec[]=[];
  let earlyDetection=false;
  for(const action of scenario.actions){
   if(!Number.isInteger(action.beforeWave)||action.beforeWave<1||action.beforeWave>40||
     !Number.isInteger(action.tick)||action.tick<0||action.tick>MAX_TICKS_PER_WAVE)
    errors.push(`${scenario.id}: invalid action schedule`);
   if(action.beforeWave<previousWave||(action.beforeWave===previousWave&&action.tick<previousTick))
    errors.push(`${scenario.id}: actions are out of order`);
   previousWave=action.beforeWave;previousTick=action.tick;
   if(action.type==='place'){
    if(!allowed.has(action.tower))errors.push(`${scenario.id}: future/unknown tower ${action.tower}`);
    if(slots.has(action.slot))errors.push(`${scenario.id}: slot ${action.slot} reused`);
    if(!canPlaceLand(action.pos,30,map))errors.push(`${scenario.id}: invalid footprint at ${action.slot}`);
    if(points.some(p=>Math.hypot(p.x-action.pos.x,p.y-action.pos.y)<60))
     errors.push(`${scenario.id}: overlapping footprints at ${action.slot}`);
    points.push(action.pos);slots.set(action.slot,{tower:action.tower,tiers:[0,0,0]});
    if(action.beforeWave===1&&allowed.has(action.tower))spentAtStart+=baseCostEasy(action.tower);
   }else if(action.type==='upgrade'){
    const slot=slots.get(action.slot);
    if(!slot||![0,1,2].includes(action.path)||!canUpgrade(slot.tiers,action.path))
     errors.push(`${scenario.id}: illegal upgrade at ${action.slot}`);
    else {
     slot.tiers[action.path]++;
     if(slot.tower==='beacon'&&slot.tiers[1]>=1&&action.beforeWave<=13&&action.tick===0)earlyDetection=true;
    }
   }else errors.push(`${scenario.id}: unknown action`);
  }
  if(!earlyDetection)errors.push(`${scenario.id}: beacon B1 required before wave 13`);
  if(spentAtStart>(scenario.modeId==='half-cash'?500:1000))
   errors.push(`${scenario.id}: wave-1 buildings exceed initial credits`);
  if(scenario.modeId==='iron-oath'&&scenario.actions.some(a=>a.type!=='place'&&a.type!=='upgrade'))
   errors.push('Iron-oath cannot sell or use income powers');
 }
 return errors;
}

function send(engine:GameEngine,command:GameCommand,context:string):string|undefined {
 const result=engine.dispatch(command);
 if(!result.ok)throw new Error(`${context}: rejected (${result.reason??'unknown'})`);
 return result.entity;
}

/** Optimistic credit ceiling, not a simulated win. All scheduled layers and
 * all possible descendants/phase spawns are paid; in practice leaks can lower it.
 * Prices come from the supplied real catalog, not a shadow tower implementation.
 * The fixtures buy no discount aura and take no knowledge. */
export function auditCatalogReplay(scenario:ReplayScenario,config:GameConfig):{
 beforeWave:number;spent:number;roundOnlyBalance:number;optimisticBalance:number;
}[] {
 const difficulty=config.difficulties.find(d=>d.id===scenario.difficulty);
 const mode=config.modes.find(m=>m.id===scenario.modeId);
 const map=config.maps.find(m=>m.id==='windmill-fields');
 if(!difficulty||!mode||!map)throw new Error('Replay catalog is incomplete');
 const rules=mode.modifiers;
 const income=rules.incomeMul??1;
 const pop=rules.popCashMul??difficulty.popCashMul;
 const priceMul=rules.towerCostMul??difficulty.towerCostMul;
 const start=Math.floor(difficulty.startCredits*(rules.startingCashMul??1));
 const towers=new Map(config.towers.map(t=>[t.id,t]));
 const enemies=new Map(config.enemies.map(e=>[e.id,e]));
 const totalBounty=(id:string,generation=0):number=>{
  const enemy=enemies.get(id);
  if(!enemy)throw new Error('Unknown wave enemy '+id);
  let total=enemy.layers.reduce((sum,layer)=>sum+layer.cash,0);
  if(generation<3){
   for(const child of enemy.children)total+=child.count*totalBounty(child.id,generation+1);
   for(const phase of enemy.boss?.phases??[])if(phase.spawn)total+=phase.count*totalBounty(phase.spawn,generation+1);
  }
  return total;
 };
 let spent=0,rounds=0,pops=0,completed=0;
 const slots=new Map<string,{def:TowerDef;pos:Vec;tiers:Tiers}>();
 const checkpoints:{beforeWave:number;spent:number;roundOnlyBalance:number;optimisticBalance:number}[]=[];
 for(const a of scenario.actions){
  while(completed<a.beforeWave-1){
   completed++;
   const wave=config.waves.find(w=>w.number===completed);
   if(!wave)throw new Error('Missing wave '+completed);
   rounds+=((rules.roundRewardBase??difficulty.roundRewardBase)+(rules.roundRewardStep??difficulty.roundRewardStep)*completed)*income;
   for(const group of map.waveOverrides[completed]?.groups??wave.groups)
    pops+=group.count*totalBounty(group.enemy)*income*pop;
  }
  let cost:number;
  if(a.type==='place'){
   const def=towers.get(a.tower);
   if(!def||!ALLOWED_TOWERS.includes(a.tower as typeof ALLOWED_TOWERS[number])||def.placement==='water'||!canPlaceLand(a.pos,def.footprint,map))
    throw new Error('Invalid catalog footprint or tower '+a.slot);
   if([...slots.values()].some(s=>Math.hypot(s.pos.x-a.pos.x,s.pos.y-a.pos.y)<s.def.footprint+def.footprint))
    throw new Error('Overlapping real tower footprints '+a.slot);
   if(slots.has(a.slot))throw new Error('Duplicate slot '+a.slot);
   slots.set(a.slot,{def,pos:a.pos,tiers:[0,0,0]});
   cost=def.cost;
  }else{
   const slot=slots.get(a.slot);
   if(!slot||!canUpgrade(slot.tiers,a.path))throw new Error('Illegal catalog upgrade '+a.slot);
   const upgrade=slot.def.paths[a.path].upgrades[slot.tiers[a.path]];
   if(!upgrade)throw new Error('Missing catalog upgrade '+a.slot);
   cost=upgrade.cost;slot.tiers[a.path]++;
  }
  spent+=Math.max(1,Math.ceil(cost*priceMul));
  const point={beforeWave:a.beforeWave,spent,roundOnlyBalance:start+Math.floor(rounds)-spent,
   optimisticBalance:start+Math.floor(rounds+pops)-spent};
  checkpoints.push(point);
  // All authored actions are at tick zero, so current-wave kills are unavailable.
  if(a.tick===0&&point.optimisticBalance<0)throw new Error(`Wave ${a.beforeWave}: purchase ${a.slot} exceeds even the optimistic layer-income ceiling by ${-point.optimisticBalance}`);
 }
 return checkpoints;
}

export function runScenario(scenario:ReplayScenario,config:GameConfig=loadContent(),combat:CombatModule=createCombat()):{
 scenario:string;won:boolean;wave:number;lives:number;credits:number;spent:number;earned:number;
 checkpoints:{wave:number;lives:number;credits:number}[];
} {
 auditCatalogReplay(scenario,config);
 const options={
  mapId:'windmill-fields',difficulty:'easy' as const,seed:scenario.seed,
  endless:false,modeId:scenario.modeId,unlockedTowers:[...ALLOWED_TOWERS],
  players:REPLAYS.profile.players.map(p=>({...p})),
  knowledge:[] as string[],runId:`map40-${scenario.id}-${scenario.seed}`,
 };
 const engine=createGame(config,options,combat);
 const slots=new Map<string,string>();
 const checkpoints:{wave:number;lives:number;credits:number}[]=[];
 const action=(a:ReplayAction)=>{
  if(a.type==='place'){
   const id=send(engine,{type:'place',tower:a.tower,pos:{...a.pos},actor:'solo'},
    `${scenario.id} wave ${a.beforeWave} tick ${a.tick} place ${a.slot}`);
   if(!id)throw new Error(`Engine did not return placed tower id for ${a.slot}`);
   slots.set(a.slot,id);
  }else{
   const id=slots.get(a.slot);
   if(!id)throw new Error(`No entity for slot ${a.slot}`);
   send(engine,{type:'upgrade',tower:id,path:a.path,actor:'solo'},
    `${scenario.id} wave ${a.beforeWave} tick ${a.tick} upgrade ${a.slot}`);
  }
 };
 for(let wave=1;wave<=40;wave++){
  const before=engine.getSnapshot();
  if(before.phase!=='build'||before.wave!==wave-1)
   throw new Error(`Wave ${wave}: expected build after ${wave-1}, got ${before.phase}/${before.wave}`);
  const actions=scenario.actions.filter(a=>a.beforeWave===wave);
  for(const a of actions.filter(a=>a.tick===0))action(a);
  send(engine,{type:'startWave',actor:'solo'},`${scenario.id} start wave ${wave}`);
  let stopped=false;
  for(let tick=1;tick<=MAX_TICKS_PER_WAVE;tick++){
   engine.step(1/TICKS_PER_SECOND);
   for(const a of actions.filter(a=>a.tick===tick))action(a);
   engine.drainEvents(); // keep long headless runs from accumulating presentation events
   const current=engine.getSnapshot();
   if(current.phase==='defeat'){
    checkpoints.push({wave,lives:current.lives,credits:current.credits});
    return {scenario:scenario.id,won:false,wave,lives:current.lives,credits:current.credits,
     spent:current.stats.spent,earned:current.stats.earned,checkpoints};
   }
   if(current.phase==='victory'||current.phase==='build'){
    if(actions.some(a=>a.tick>tick))throw new Error(`${scenario.id}: action after wave ${wave} ended`);
    checkpoints.push({wave,lives:current.lives,credits:current.credits});
    stopped=true;
    if(current.phase==='victory'){
     if(wave!==40)throw new Error(`${scenario.id}: premature victory at wave ${wave}`);
     return {scenario:scenario.id,won:true,wave,lives:current.lives,credits:current.credits,
      spent:current.stats.spent,earned:current.stats.earned,checkpoints};
    }
    break;
   }
  }
  if(!stopped)throw new Error(`${scenario.id}: wave ${wave} exceeded ${MAX_TICKS_PER_WAVE} ticks`);
 }
 const final=engine.getSnapshot();
 throw new Error(`${scenario.id}: 40 waves passed but final phase=${final.phase}; no victory event`);
}

const isEntry=!!process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(isEntry){
 const errors=validateStaticReplay();
 if(errors.length){process.stderr.write(`STATIC FAIL:\n${errors.join('\n')}\n`);process.exitCode=1;}
 else{
  process.stdout.write('STATIC PASS: fixtures structurally valid; victory still unverified.\n');
  for(const scenario of REPLAYS.scenarios){
   const budget=staticBudget(scenario);
   process.stdout.write(`${scenario.id}: base-only budget ${JSON.stringify(budget)}\n`);
  }
  if(!process.argv.includes('--static')){
   for(const scenario of REPLAYS.scenarios){
    try{
     const result=runScenario(scenario);
     process.stdout.write(`SIMULATION ${JSON.stringify(result)}\n`);
     if(!result.won)process.exitCode=1;
    }catch(error){
     process.stderr.write(`NOT VERIFIED (${scenario.id}): ${String(error)}\n`);
     process.exitCode=2;
    }
   }
  }
 }
}
