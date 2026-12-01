import type {GameConfig} from '../../../src/contracts';
import {getMap} from '../../../src/content/maps/copper-creek';
import {getTower as needle} from '../../../src/content/towers/needle';
import {getTower as cannon} from '../../../src/content/towers/cannon';
import {getTower as frost} from '../../../src/content/towers/frost';
import {getTower as beacon} from '../../../src/content/towers/beacon';
import {getTower as scatter} from '../../../src/content/towers/scatter';
import {getTower as ember} from '../../../src/content/towers/ember';
import {getEnemies} from '../../../src/content/enemies';
import {getBosses} from '../../../src/content/bosses';
import {getWaves} from '../../../src/content/waves';
import {getEconomy} from '../../../src/content/economy';
import {getModes,getDifficulties} from '../../../src/modes';
import {createGame} from '../../../src/engine';
import {createCombat} from '../../../src/combat';
import {candidates,estimateBudget,executeReplay,optionsFor} from './replays';
import {inspectGeometry,isBuildable,sites} from './geometry';

try{
 const map=getMap();
 const config:GameConfig={version:1,towers:[needle(),cannon(),frost(),beacon(),scatter(),ember()],
  enemies:[...getEnemies(),...getBosses()],waves:getWaves(),maps:[map],modes:getModes(),
  campaign:[],contentVersion:'copper-creek-isolated-v1',contentDigest:'copper-creek-isolated-v1',
  knowledge:[],economy:getEconomy(),difficulties:getDifficulties(),knowledgeDiscount:0,
  startCredits:900,startLives:150,sellRatio:0.7};
 const geometry=inspectGeometry(map);
 if(!geometry.ok)throw new Error('Invalid map geometry: '+geometry.issues.join(','));
 if(config.waves.length!==100||config.enemies.length!==30)throw new Error('Incomplete enemy or wave catalog');
 const results=candidates.map(candidate=>{
  for(const step of candidate.steps)if(step.kind==='place'){
   const site=sites.find(s=>s.id===step.slot),tower=config.towers.find(t=>t.id===step.tower);
   if(!site||!tower||!isBuildable(map,{...site,radius:tower.footprint}))throw new Error('Invalid actual footprint: '+step.slot);
  }
  const budget=estimateBudget(candidate,config.towers);
  const options=optionsFor(candidate),result=executeReplay(createGame(config,options,createCombat()),candidate);
  return {options,result,minimumConservativeCash:Math.min(...budget.map(r=>r.estimatedCash))};
 });
 const passed=results.every(r=>r.result.status==='won');
 console.log(JSON.stringify({map:map.id,scope:'isolated-real-combat',passed,results},null,2));
 if(!passed)process.exitCode=1;
}catch(error){
 console.error(JSON.stringify({map:'copper-creek',status:'unverified',reason:error instanceof Error?error.message:String(error)},null,2));
 process.exitCode=2;
}
