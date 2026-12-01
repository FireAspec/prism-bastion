import type {GameConfig,RunOptions} from '../../../src/contracts';
import {createGame} from '../../../src/engine';
import {createCombat} from '../../../src/combat';
import {getTower as needle} from '../../../src/content/towers/needle';
import {getTower as cannon} from '../../../src/content/towers/cannon';
import {getTower as frost} from '../../../src/content/towers/frost';
import {getTower as beacon} from '../../../src/content/towers/beacon';
import {getEnemies} from '../../../src/content/enemies';
import {getBosses} from '../../../src/content/bosses';
import {getWaves} from '../../../src/content/waves';
import {getModes,getDifficulties} from '../../../src/modes';
import {getEconomy} from '../../../src/content/economy';
import {getMap} from '../../../src/content/maps/lantern-garden';
import {auditCandidateBudget,executeCandidate,replayCandidates} from './replay.fixture';

/** Isolated first-visit combat, using the real modules, not a campaign or UI mock. */
export function runIntegrated(){
 const difficulties=getDifficulties(),normal=difficulties.find(d=>d.id==='normal');
 const easy=difficulties.find(d=>d.id==='easy');
 if(!normal||!easy)throw new Error('Difficulty catalog missing');
 const config:GameConfig={version:1,towers:[needle(),cannon(),frost(),beacon()],
  enemies:[...getEnemies(),...getBosses()],waves:getWaves(),maps:[getMap()],modes:getModes(),
  campaign:[],contentVersion:'0.1.0',contentDigest:'lantern-garden-isolated-validation',knowledge:[],economy:getEconomy(),
  difficulties,knowledgeDiscount:0,startCredits:normal.startCredits,startLives:normal.lives,sellRatio:0.7};
 return replayCandidates.map(candidate=>{
  const options:RunOptions={mapId:'lantern-garden',difficulty:candidate.difficulty,seed:candidate.seed,endless:false,
   modeId:candidate.modeId,unlockedTowers:[...candidate.allowedTowers],knowledge:[],
   players:[{id:'p1',name:'Validation',color:'#dfbb71',connected:true}],runId:`validation-${candidate.id}`};
  return {budget:auditCandidateBudget(candidate,config.towers,easy.towerCostMul),
   result:executeCandidate(createGame(config,options,createCombat()),candidate)};
 });
}
if(process.argv[1]?.replaceAll('\\','/').endsWith('/lantern-garden/run-integrated.ts')){
 try{const report=runIntegrated();console.log(JSON.stringify(report,null,2));if(report.some(r=>r.result.status!=='won'))process.exitCode=1;}
 catch(error){console.error(error);process.exitCode=1;}
}
