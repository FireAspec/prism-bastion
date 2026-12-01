import {WORLD,type GameAction,type GameEngine,type RunOptions,type PathIndex,type TowerDef} from '../../../src/contracts';
import {sites} from './geometry';

export const FIRST_VISIT_TOWERS=['needle','cannon','frost','beacon','scatter','ember'] as const;
type Tower=typeof FIRST_VISIT_TOWERS[number];
type Mode='standard'|'half-cash'|'iron-oath';
type Place={kind:'place';beforeWave:number;tick:0;slot:string;tower:Tower};
type Upgrade={kind:'upgrade';beforeWave:number;tick:0;slot:string;path:PathIndex};
export type ReplayStep=Place|Upgrade;
export interface ReplayCandidate{id:string;modeId:Mode;difficulty:'easy';verified:false;status:'unverified';description:string;counterplay:string[];steps:ReplayStep[];}
const p=(beforeWave:number,slot:string,tower:Tower):Place=>({kind:'place',beforeWave,tick:0,slot,tower});
const u=(beforeWave:number,slot:string,path:PathIndex):Upgrade=>({kind:'upgrade',beforeWave,tick:0,slot,path});
export const candidates:ReplayCandidate[]=[
 {id:"creek-standard-early-six",modeId:"standard",difficulty:'easy',verified:false,status:'unverified',
  description:"Двойной огонь первой петли, раннее обнаружение и независимый резерв у выхода.",
  counterplay:["Панцирник: игломёт A2/B2 и пушка C1 до волны 10.","Тени с волны 13: фонарь B1 охватывает игломёт и пушку.","Второй сад: scatter C2, у выхода печь B2; против боссов — пушка A3 и игломёт A4."],
  steps:[p(1,'upper','needle'),p(1,'lower','cannon'),u(3,'upper',0),u(4,'upper',0),u(5,'upper',1),u(7,'upper',1),u(8,'lower',2),p(12,'beacon','beacon'),u(13,'beacon',1),p(15,'garden','frost'),u(17,'upper',0),u(19,'lower',0),u(22,'lower',0),u(27,'lower',0),p(28,'court','scatter'),u(30,'court',2),u(32,'court',2),u(36,'upper',0),p(37,'final','ember'),u(39,'final',1),u(40,'final',1)]},
 {id:"creek-half-cash-conservation",modeId:"half-cash",difficulty:'easy',verified:false,status:'unverified',
  description:"Сосредоточенный экономный старт, раннее обнаружение, позже отдельная оборона второй петли.",
  counterplay:["До первого босса игломёт B1/A1, без расчёта на неподтверждённые денежные бонусы.","До первой скрытной волны — фонарь B1; затем усиление игломёта.","Второй сад scatter C2 видит скрытых самостоятельно; пушка получает C1/A1."],
  steps:[p(1,'upper','needle'),u(3,'upper',1),u(7,'upper',0),p(12,'beacon','beacon'),u(13,'beacon',1),u(15,'upper',0),u(17,'upper',1),p(22,'lower','cannon'),u(24,'lower',2),u(29,'upper',0),p(32,'court','scatter'),u(34,'court',2),u(37,'court',2),u(39,'lower',0)]},
 {id:"creek-iron-oath-no-leaks",modeId:"iron-oath",difficulty:'easy',verified:false,status:'unverified',
  description:"Две исходные позиции, ранний бронепробивающий игломёт и самостоятельное обнаружение второй петли.",
  counterplay:["Панцирник: игломёт B3/A1 до волны 10, пушка на нижней дуге.","Первая скрытая группа: фонарь B1 до запуска волны 13.","Никаких продаж и знаний; scatter C2 и печь B2 закрывают скрытных врагов во второй половине."],
  steps:[p(1,'upper','needle'),p(1,'lower','cannon'),u(3,'upper',1),u(5,'upper',1),u(7,'upper',0),u(9,'upper',1),p(12,'beacon','beacon'),u(13,'beacon',1),u(14,'upper',0),u(15,'lower',2),p(17,'garden','frost'),u(19,'lower',0),u(21,'lower',0),u(27,'lower',0),p(28,'court','scatter'),u(29,'court',2),u(31,'court',2),u(36,'upper',1),p(37,'meadow','ember'),u(38,'meadow',1),u(40,'meadow',1)]},
];

// Immutable reference prices from the published tower content blobs.
// The optional real catalog is used for an integrated run, so drift is visible.
export const PRICE_SNAPSHOT={
  "needle": {
    "base": 250,
    "paths": [
      [
        125,
        250,
        625,
        1500,
        3750
      ],
      [
        125,
        250,
        625,
        1500,
        3750
      ],
      [
        125,
        250,
        625,
        1500,
        3750
      ]
    ],
    "sha": "fd1367fadac2c111abe8033e646255fb8132f6f9"
  },
  "cannon": {
    "base": 550,
    "paths": [
      [
        275,
        550,
        1375,
        3300,
        8250
      ],
      [
        305,
        605,
        1515,
        3630,
        9075
      ],
      [
        250,
        495,
        1240,
        2970,
        7425
      ]
    ],
    "sha": "fedbf4022aad2ab47e396748a6d460f7913a1413"
  },
  "scatter": {
    "base": 425,
    "paths": [
      [
        215,
        425,
        1065,
        2550,
        6375
      ],
      [
        195,
        385,
        960,
        2295,
        5740
      ],
      [
        235,
        470,
        1170,
        2810,
        7015
      ]
    ],
    "sha": "5fe5a4df6611d9cfbaeb74d5aba534f7ae473917"
  },
  "ember": {
    "base": 600,
    "paths": [
      [
        300,
        600,
        1500,
        3600,
        9000
      ],
      [
        330,
        660,
        1650,
        3960,
        9900
      ],
      [
        285,
        570,
        1425,
        3420,
        8550
      ]
    ],
    "sha": "36ccd81e7e0329a3ed44ebe9371adc9a63848786"
  },
  "frost": {
    "base": 500,
    "paths": [
      [
        225,
        450,
        1125,
        2700,
        6750
      ],
      [
        275,
        550,
        1375,
        3300,
        8250
      ],
      [
        250,
        500,
        1250,
        3000,
        7500
      ]
    ],
    "sha": "be29bdc2e4b16ff28a7d1166ab7a2cede7726c5a"
  },
  "beacon": {
    "base": 600,
    "paths": [
      [
        300,
        600,
        1500,
        3600,
        9000
      ],
      [
        300,
        600,
        1500,
        3600,
        9000
      ],
      [
        285,
        570,
        1425,
        3420,
        8550
      ]
    ],
    "sha": "10b2856326c5331811f73831c3ed13406d509310"
  }
} as const;
export interface BudgetRow{beforeWave:number;step:string;estimatedCost:number;guaranteedIncome:number;estimatedCash:number;}
export function estimateBudget(candidate:ReplayCandidate,catalog?:readonly TowerDef[]):BudgetRow[]{
 const cash0=candidate.modeId==='half-cash'?500:1000,mul=candidate.modeId==='half-cash'?.5:1;
 const tiers=new Map<string,[number,number,number]>(),towers=new Map<string,Tower>();let spent=0;
 const find=(id:Tower)=>{const def=catalog?.find(t=>t.id===id);if(catalog&&!def)throw new Error('Missing tower '+id);return def;};
 return candidate.steps.map(step=>{
  let cost:number;
  if(step.kind==='place'){
   if(towers.has(step.slot))throw new Error('Duplicate placement '+step.slot);
   cost=find(step.tower)?.cost??PRICE_SNAPSHOT[step.tower].base;
   towers.set(step.slot,step.tower);tiers.set(step.slot,[0,0,0]);
  }else{
   const t=tiers.get(step.slot),tower=towers.get(step.slot);
   if(!t||!tower)throw new Error('Upgrade before placement '+step.slot);
   const tier=++t[step.path];
   if(tier>5||t.filter(n=>n>0).length>2||t.filter(n=>n>2).length>1)throw new Error('Illegal tier combination '+step.slot);
   const def=find(tower);
   const upgrade=def?.paths[step.path].upgrades[tier-1];
   if(def&&(!upgrade||upgrade.tier!==tier))throw new Error('Missing upgrade '+tower+' '+step.path+' '+tier);
   cost=upgrade?.cost??PRICE_SNAPSHOT[tower].paths[step.path][tier-1];
  }
  if(!Number.isFinite(cost)||cost<=0)throw new Error('Invalid price');
  const estimatedCost=Math.ceil(cost*.85);spent+=estimatedCost;
  const n=step.beforeWave-1;
  // Engine keeps fractional income in subunits; only whole credits are spendable.
  const guaranteedIncome=Math.floor(mul*(n*100+n*(n+1)*2.5));
  return {beforeWave:step.beforeWave,step:step.kind+':'+step.slot,estimatedCost,guaranteedIncome,
   estimatedCash:cash0+guaranteedIncome-spent};
 });
}
export function optionsFor(candidate:ReplayCandidate):RunOptions{return {mapId:'copper-creek',difficulty:'easy',seed:390002,
 endless:false,modeId:candidate.modeId,unlockedTowers:[...FIRST_VISIT_TOWERS],knowledge:[],runId:`replay-${candidate.id}`,
 players:[{id:'solo',name:'Защитник',color:'#c5deb5',connected:true}]};}
export interface ReplayOutcome{
 status:'won'|'lost'|'invalid'|'timeout';candidate:string;wave:number;lives:number;credits:number;commands:number;
 seed:number;modeId:Mode;difficulty:'easy';ticks:number;bossKills:string[];bossLeaks:string[];reason?:string;
}
const BOSS_WAVES:Record<number,string>={10:'boss-carapace',20:'boss-brood',40:'boss-mirror'};
/** Only the authoritative engine may provide victory evidence. */
export function executeReplay(engine:GameEngine,candidate:ReplayCandidate,maxTicksPerWave=60*600):ReplayOutcome{
 const ids=new Map<string,string>(),activeBosses=new Map<string,string>(),bossKills:string[]=[],bossLeaks:string[]=[];
 let commands=0;
 const expected=optionsFor(candidate);
 const result=(status:ReplayOutcome['status'],wave:number,reason?:string):ReplayOutcome=>{
  const s=engine.getSnapshot();return {status,candidate:candidate.id,wave,lives:s.lives,credits:s.credits,commands,
   seed:expected.seed,modeId:candidate.modeId,difficulty:candidate.difficulty,ticks:s.tick,
   bossKills:[...bossKills],bossLeaks:[...bossLeaks],reason};
 };
 const initial=engine.getSnapshot(),o=initial.options;
 if(!Number.isSafeInteger(maxTicksPerWave)||maxTicksPerWave<1)return result('invalid',0,'Invalid tick limit');
 if(!o||o.mapId!==expected.mapId||o.seed!==expected.seed||o.difficulty!==expected.difficulty||o.modeId!==expected.modeId||
  o.endless||o.players.length!==1||o.knowledge.length!==0||
  [...o.unlockedTowers].sort().join(',')!==[...FIRST_VISIT_TOWERS].sort().join(',')||
  initial.phase!=='build'||initial.wave!==0||initial.tick!==0||initial.towers.length!==0||initial.enemies.length!==0||
  initial.paused||initial.autoStart||initial.speed!==1||initial.rules.rounds!==40||
  initial.lives!==(candidate.modeId==='iron-oath'?1:200)||initial.credits!==(candidate.modeId==='half-cash'?500:1000))
  return result('invalid',0,'Engine does not match fresh replay options');
 for(let wave=1;wave<=40;wave++){
  const before=engine.getSnapshot();
  if(before.phase!=='build'||before.wave!==wave-1)return result('invalid',wave,'Expected next build phase');
  for(const step of candidate.steps.filter(s=>s.beforeWave===wave)){
   const site=sites.find(s=>s.id===step.slot);
   if(!site||site.kind!=='land')return result('invalid',wave,'Invalid land slot '+step.slot);
   const command:GameAction=step.kind==='place'?{type:'place',tower:step.tower,pos:{...site.pos}}:
    {type:'upgrade',tower:ids.get(step.slot)??'',path:step.path};
   const response=engine.dispatch(command);commands++;
   if(!response.ok||response.pending)return result('invalid',wave,'Rejected '+step.kind+' '+step.slot+': '+(response.reason??'pending'));
   if(step.kind==='place'){
    const id=response.entity??engine.getSnapshot().towers.find(t=>t.defId===step.tower&&t.pos.x===site.pos.x&&t.pos.y===site.pos.y)?.id;
    if(!id)return result('invalid',wave,'Missing entity '+step.slot);ids.set(step.slot,id);
   }
  }
  const start=engine.dispatch({type:'startWave'});commands++;
  if(!start.ok||start.pending)return result('invalid',wave,'Start rejected: '+(start.reason??'pending'));
  let s=engine.getSnapshot(),ticks=0;
  if(s.wave!==wave||s.phase!=='wave')return result('invalid',wave,'Start did not enter expected wave');
  // Fixed-tick batches; the published simulation accepts up to 0.25 s.
  // A boss must be observed and its authoritative kill event recorded.
  while(s.phase==='wave'&&ticks<maxTicksPerWave){
   const chunk=Math.min(15,maxTicksPerWave-ticks),lastTick=s.tick;
   engine.step(WORLD.tick*chunk);ticks+=chunk;
   const events=engine.drainEvents();s=engine.getSnapshot();
   for(const enemy of s.enemies)if(enemy.defId===BOSS_WAVES[wave])activeBosses.set(enemy.id,enemy.defId);
   for(const e of events){
    const boss=e.target?activeBosses.get(e.target):undefined;
    if(!boss)continue;
    if(e.kind==='kill'){bossKills.push(boss);activeBosses.delete(e.target!);}
    if(e.kind==='leak'){bossLeaks.push(boss);activeBosses.delete(e.target!);}
   }
   if(s.phase==='wave'&&s.tick<=lastTick)return result('invalid',wave,'Simulation tick did not advance');
  }
  if(s.phase==='defeat'||bossLeaks.length>0)return result('lost',wave,bossLeaks.length?'Boss leaked':undefined);
  if(s.phase==='wave')return result('timeout',wave,'Wave exceeded tick limit');
  if(s.wave!==wave)return result('invalid',wave,'Unexpected wave transition');
  if(BOSS_WAVES[wave]&&!bossKills.includes(BOSS_WAVES[wave]))return result('invalid',wave,'Missing authoritative boss kill');
  if(s.phase==='victory')return wave===40&&s.lives>0?result('won',wave):result('invalid',wave,'Premature victory');
  if(s.phase!=='build')return result('invalid',wave,'Unexpected phase');
 }
 return result('invalid',40,'No victory after 40 waves');
}
