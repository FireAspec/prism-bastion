import type {Difficulty,GameEngine,GameAction,GameState,PathIndex,Targeting,Vec,Tiers} from '../../../src/contracts';
import {LAND_SITES} from './geometry';
import {canUpgrade} from '../../../src/contracts/rules';

/**
 * Executable candidates, NOT proof of victory. The real engine must supply
 * costs, enemy defenses, enemy bounties, and the win condition after integration.
 * An unsuccessful purchase is a replay failure, never an implicit free top-up.
 */
export const REPLAY_STATUS = 'unverified' as const;
export const REPLAY_SEED = 380101;
export const FIRST_VISIT_TOWERS = ['needle','cannon','frost','beacon'] as const;
export const RECOMMENDED_DIFFICULTY:Difficulty = 'easy';

type Placement = {kind:'place';wave:number;tick:number;key:string;tower:string;site:string};
type Upgrade = {kind:'upgrade';wave:number;tick:number;key:string;path:PathIndex};
type Target = {kind:'target';wave:number;tick:number;key:string;targeting:Targeting};
export type ReplayMove = Placement|Upgrade|Target;

export interface ReplayCandidate {
 id:string;modeId:'standard'|'half-cash'|'iron-oath';
 description:string;countermeasures:string[];
 difficulty:Difficulty;seed:number;status:typeof REPLAY_STATUS;
 allowedTowers:readonly string[];knowledge:readonly string[];
 expectedWaves:40;expectedMaxLives:200|1;
 actions:readonly ReplayMove[];
}

const P=(wave:number,key:string,tower:string,site:string,tick=0):Placement=>({kind:'place',wave,tick,key,tower,site});
const U=(wave:number,key:string,path:PathIndex,tick=0):Upgrade=>({kind:'upgrade',wave,tick,key,path});
const T=(wave:number,key:string,targeting:Targeting,tick=0):Target=>({kind:'target',wave,tick,key,targeting});

const common={difficulty:'easy',seed:REPLAY_SEED,status:REPLAY_STATUS,allowedTowers:FIRST_VISIT_TOWERS,knowledge:[],expectedWaves:40} as const;
export const replayCandidates:readonly ReplayCandidate[] = [
 {
  ...common,id:'standard-crossfire',modeId:'standard',expectedMaxLives:200,
  description:'Два скорострельных игломёта на восточном развороте, обнаружение и поздняя западная поддержка.',
  countermeasures:['1–9: игломёт I с двумя ветками для скоростных целей и пробития.','10: I/B на strong против Панцирника.','12: фонарь D с Дозором B1 даёт обнаружение I/B.','20–21: пушка C и игломёты с пробитием для дочерних волн.','31–40: усиление I/B, мороз A, фокус босса.'],
  actions:[
   P(1,'nI','needle','I'),U(1,'nI',0),U(1,'nI',0),U(1,'nI',1),U(1,'nI',1),U(5,'nI',0),
   P(7,'nB','needle','B'),T(10,'nI','strong',1),T(10,'nB','strong',1),
   T(11,'nI','first'),T(11,'nB','first'),P(11,'bD','beacon','D'),U(12,'bD',1),
   U(13,'nB',0),U(14,'nB',0),U(17,'nB',1),U(17,'nB',1),P(19,'cC','cannon','C'),
   U(20,'cC',2),T(20,'nI','strong',1),T(20,'nB','strong',1),T(21,'nI','first'),T(21,'nB','first'),
   U(22,'cC',2),U(26,'nB',0),U(30,'nI',0),U(35,'nB',0),P(36,'fA','frost','A'),U(38,'fA',2),U(39,'fA',2),T(40,'nI','strong',1),T(40,'nB','strong',1),
  ],
 },
 {
  ...common,id:'half-cash-corridor',modeId:'half-cash',expectedMaxLives:200,
  description:'Одна ранняя башня B; экономия на размещениях, обнаружение D, постепенное усиление.',
  countermeasures:['1–9: дешёвое ядро B с пробитием.','10: приоритет strong.','12: Дозор B1 даёт B обнаружение; требуются честно заработанные кредиты.','20: усиленный игломёт, пробитие против скоплений.','31–40: I и пушка J, фокус двух игломётов на боссе.'],
  actions:[
   P(1,'nB','needle','B'),U(1,'nB',0),U(1,'nB',1),U(4,'nB',0),
   T(10,'nB','strong',1),T(11,'nB','first'),P(11,'bD','beacon','D'),U(12,'bD',1),
   U(15,'nB',1),T(20,'nB','strong',1),T(21,'nB','first'),U(23,'nB',0),P(26,'nI','needle','I'),U(26,'nI',0),
   U(28,'nI',0),U(30,'nI',1),U(30,'nI',1),U(34,'nI',0),P(38,'cJ','cannon','J'),U(39,'cJ',2),T(40,'nB','strong',1),T(40,'nI','strong',1),
  ],
 },
 {
  ...common,id:'iron-oath-bastions',modeId:'iron-oath',expectedMaxLives:1,
  description:'Пушка B и игломёт I с первой волны; без продаж, фермы и знаний.',
  countermeasures:['1–9: две башни, улучшение игломёта на пробитие.','10: B/I на strong, требуется реальный доход со слоёв.','12: фонарь D с Дозором B1, покрытие I/B.','20–21: пушка C, пробитие и контроль.','31–40: мороз A, игломёт J, фокус B/I; ни одной утечки.'],
  actions:[
   P(1,'cB','cannon','B'),U(1,'cB',2),P(1,'nI','needle','I'),U(2,'nI',0),U(4,'nI',0),U(5,'nI',1),U(6,'nI',1),U(9,'cB',0),U(10,'nI',0),
   T(10,'cB','strong',1),T(10,'nI','strong',1),T(11,'cB','first'),T(11,'nI','first'),P(11,'bD','beacon','D'),U(12,'bD',1),U(15,'cB',0),U(17,'cB',2),P(20,'cC','cannon','C'),T(20,'cB','strong',1),T(20,'nI','strong',1),T(21,'cB','first'),T(21,'nI','first'),U(21,'cC',2),U(23,'cC',2),U(26,'cB',0),U(29,'nI',0),P(32,'fA','frost','A'),U(34,'fA',2),U(35,'fA',2),P(38,'nJ','needle','J'),U(39,'nJ',0),U(40,'nJ',0),T(40,'cB','strong',1),T(40,'nI','strong',1),
  ],
 },
];

/** Wave-completion awards only: excludes all kill/layer bounties and passive income. */
export function guaranteedCreditsBeforeWave(wave:number,modeId:ReplayCandidate['modeId']):number {
 if(!Number.isInteger(wave)||wave<1||wave>41)throw new RangeError('Expected wave 1..41');
 const completed=wave-1;
 const normalAward=100*completed+5*completed*(completed+1)/2;
 return modeId==='half-cash'?500+Math.floor(normalAward/2):1000+normalAward;
}

export interface BudgetTower {id:string;cost:number;paths:readonly {upgrades:readonly {cost:number}[]}[];}
/** Award-only baseline; extra income is a requirement, not money granted to the engine. */
export function auditCandidateBudget(candidate:ReplayCandidate,catalog:readonly BudgetTower[],priceMul=0.85){
 if(!Number.isFinite(priceMul)||priceMul<=0)throw new Error('Invalid price multiplier');
 const placed=new Map<string,{def:BudgetTower;tiers:Tiers}>(),sites=new Set<string>();
 let spent=0,requiredLayerCredits=0,lastWave=0,lastTick=0;
 const purchases:{wave:number;tick:number;key:string;price:number;spent:number;extraRequired:number}[]=[];
 for(const move of candidate.actions){
  if(!Number.isInteger(move.wave)||move.wave<1||move.wave>candidate.expectedWaves||!Number.isInteger(move.tick)||move.tick<0||move.wave<lastWave||(move.wave===lastWave&&move.tick<lastTick))throw new Error('Invalid action order');
  lastWave=move.wave;lastTick=move.tick;
  let base:number;
  if(move.kind==='place'){
   const def=catalog.find(t=>t.id===move.tower);
   if(!def||!candidate.allowedTowers.includes(move.tower)||placed.has(move.key)||sites.has(move.site)||!LAND_SITES.some(s=>s.id===move.site))throw new Error(`Invalid placement ${move.key}`);
   placed.set(move.key,{def,tiers:[0,0,0]});sites.add(move.site);base=def.cost;
  }else{
   const tower=placed.get(move.key);if(!tower)throw new Error(`Unknown tower ${move.key}`);
   if(move.kind==='target')continue;
   if(!canUpgrade(tower.tiers,move.path))throw new Error(`Illegal upgrade ${move.key}`);
   base=tower.def.paths[move.path]?.upgrades[tower.tiers[move.path]]?.cost;
   tower.tiers[move.path]++;
  }
  if(!Number.isFinite(base)||base<0)throw new Error(`Invalid price ${move.key}`);
  const price=Math.max(1,Math.ceil(base*priceMul));spent+=price;
  const extraRequired=Math.max(0,spent-guaranteedCreditsBeforeWave(move.wave,candidate.modeId));
  requiredLayerCredits=Math.max(requiredLayerCredits,extraRequired);
  purchases.push({wave:move.wave,tick:move.tick,key:move.key,price,spent,extraRequired});
 }
 return {spent,requiredLayerCredits,purchases};
}

export interface ReplayAudit {
 candidate:string;status:'won'|'lost'|'rejected';completedWaves:number;
 credits:number;lives:number;spent:number;earned:number;
 placements:{key:string;entity:string;site:string;creditsBefore:number;creditsAfter:number}[];
 failures:string[];bossesKilled:string[];bossesLeaked:string[];
}

/**
 * Requires an actual, already-created GameEngine. Does not construct a mock
 * engine, amend credits, force enemy deaths, or imply a completed run.
 */
export function executeCandidate(engine:GameEngine,candidate:ReplayCandidate,maxTicksPerWave=36000):ReplayAudit {
 const start=engine.getSnapshot();
 const expected=[...candidate.allowedTowers].sort().join(',');
 if(start.options.mapId!=='lantern-garden'||start.options.difficulty!==candidate.difficulty||
    start.options.modeId!==candidate.modeId||start.options.seed!==candidate.seed||
    [...start.options.unlockedTowers].sort().join(',')!==expected||
    start.options.knowledge.length!==0||start.options.endless||start.options.players.length!==1||
    start.towers.length!==0||start.phase!=='build'||start.wave!==0||start.tick!==0||
    start.paused||start.autoStart||start.speed!==1||start.rules.rounds!==40||
    start.lives!==candidate.expectedMaxLives||start.rules.maxLives!==candidate.expectedMaxLives||
    start.credits!==guaranteedCreditsBeforeWave(1,candidate.modeId)||
    (candidate.modeId==='half-cash'&&
     (start.rules.startingCashMul!==0.5||start.rules.incomeMul!==0.5))||
    (candidate.modeId==='iron-oath'&&
     (start.rules.sellAllowed||start.rules.allowPassiveIncome||start.rules.allowKnowledge))){
  throw new Error('Engine/options do not match this unmodified first-visit solo replay');
 }
 if(candidate.actions.some(a=>!Number.isInteger(a.wave)||a.wave<1||a.wave>40||a.tick<0||!Number.isInteger(a.tick))){
  throw new Error('Malformed action wave/tick');
 }
 if(!Number.isInteger(maxTicksPerWave)||maxTicksPerWave<1)throw new RangeError('Invalid tick cap');
 const placements:ReplayAudit['placements']=[],failures:string[]=[],ids=new Map<string,string>();
 const bossIds=new Map<string,string>(),killed=new Set<string>(),leaked=new Set<string>();
 const capture=():GameState=>{
  const events=engine.drainEvents(),snapshot=engine.getSnapshot();
  for(const enemy of snapshot.enemies)if(enemy.defId.startsWith('boss-'))bossIds.set(enemy.id,enemy.defId);
  for(const event of events){const boss=event.target&&bossIds.get(event.target);if(!boss)continue;
   if(event.kind==='kill')killed.add(boss);if(event.kind==='leak')leaked.add(boss);
  }
  return snapshot;
 };
 const lookup:Map<string,Vec>=new Map(LAND_SITES.map(site=>[site.id,site.pos] as const));
 const handle=(move:ReplayMove):void=>{
  const before=engine.getSnapshot().credits;
  let command:GameAction;
  if(move.kind==='place'){
   const pos:Vec|undefined=lookup.get(move.site);
   if(!pos||!candidate.allowedTowers.includes(move.tower)||ids.has(move.key)){
    failures.push(`wave ${move.wave}/tick ${move.tick}: invalid site/tower/key ${move.key}`);return;
   }
   command={type:'place',tower:move.tower,pos};
  }else{
   const entity=ids.get(move.key);
   if(!entity){failures.push(`wave ${move.wave}/tick ${move.tick}: missing placed ${move.key}`);return;}
   command=move.kind==='upgrade'?{type:'upgrade',tower:entity,path:move.path}:{type:'target',tower:entity,targeting:move.targeting};
  }
  const response=engine.dispatch(command);
  if(!response.ok||response.pending){
   failures.push(`wave ${move.wave}/tick ${move.tick}: ${move.kind} ${move.key}: ${response.reason??'command rejected/pending'}`);return;
  }
  if(move.kind==='place'){
   if(!response.entity){failures.push(`wave ${move.wave}: place ${move.key} returned no entity id`);return;}
   ids.set(move.key,response.entity);
   placements.push({key:move.key,entity:response.entity,site:move.site,creditsBefore:before,creditsAfter:engine.getSnapshot().credits});
  }
 };
 const makeAudit=(status:ReplayAudit['status'],completedWaves:number):ReplayAudit=>{
  const state=engine.getSnapshot();
  return {candidate:candidate.id,status,completedWaves,credits:state.credits,lives:state.lives,
   spent:state.stats.spent,earned:state.stats.earned,placements,failures,bossesKilled:[...killed],bossesLeaked:[...leaked]};
 };
 for(let wave=1;wave<=candidate.expectedWaves;wave++){
  const planned=candidate.actions.filter(a=>a.wave===wave).sort((a,b)=>a.tick-b.tick);
  for(const move of planned.filter(a=>a.tick===0)){handle(move);if(failures.length)return makeAudit('rejected',wave-1);}
  const startResult=engine.dispatch({type:'startWave'});
  if(!startResult.ok||startResult.pending){failures.push(`wave ${wave}: startWave rejected ${startResult.reason??''}`);return makeAudit('rejected',wave-1);}
  let ticks=0,next=0;
  const during=planned.filter(a=>a.tick>0);
  let state=capture();
  if(state.phase!=='wave'||state.wave!==wave){failures.push(`wave ${wave}: startWave did not start expected wave`);return makeAudit('rejected',wave-1);}
  while(state.phase==='wave'&&ticks<maxTicksPerWave){
   ticks++;
   while(next<during.length&&during[next].tick===ticks)handle(during[next++]);
   if(failures.length>0)return makeAudit('rejected',wave-1);
   engine.step(1/60);state=capture();
  }
  if(ticks===maxTicksPerWave&&state.phase==='wave'){
   failures.push(`wave ${wave}: exceeded ${maxTicksPerWave} simulation ticks`);return makeAudit('rejected',wave-1);
  }
  if(next!==during.length){failures.push(`wave ${wave}: wave ended before planned action tick`);return makeAudit('rejected',wave-1);}
  if(state.phase==='defeat')return makeAudit('lost',wave-1);
  if(wave<40&&state.phase!=='build'){
   failures.push(`wave ${wave}: expected build phase after wave, found ${state.phase}`);return makeAudit('rejected',wave);
  }
  if(wave===40){
   const expectedBosses=['boss-carapace','boss-brood','boss-mirror'];
   if(state.phase!=='victory'||state.wave!==40)failures.push('Final wave did not end in victory');
   if(leaked.size||expectedBosses.some(id=>!killed.has(id)))failures.push('All three bosses must be killed, not leaked');
   if(candidate.modeId==='iron-oath'&&(state.stats.leaks!==0||state.lives!==1))failures.push('Iron oath requires zero leaks');
   return makeAudit(failures.length?'rejected':'won',40);
  }
 }
 return makeAudit('rejected',40);
}
