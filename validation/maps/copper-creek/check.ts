import {inspectGeometry} from './geometry';
import {candidates,estimateBudget,PRICE_SNAPSHOT} from './replays';
const geometry=inspectGeometry(),issues=[...geometry.issues];
const budget=candidates.map(c=>{const rows=estimateBudget(c);return {id:c.id,mode:c.modeId,status:c.status,
 minimumCashWithoutLayerIncome:Math.min(...rows.map(r=>r.estimatedCash)),
 finalEstimatedCash:rows.at(-1)?.estimatedCash??0};});
for(const r of budget)if(r.minimumCashWithoutLayerIncome<0)issues.push('negative-conservative-budget:'+r.id);
console.log(JSON.stringify({schema:2,map:'copper-creek',geometry,budget,issues,ok:issues.length===0,
 priceSourceBlobs:Object.fromEntries(Object.entries(PRICE_SNAPSHOT).map(([id,p])=>[id,p.sha])),
 combatReplay:{status:'unverified',reason:'Run the headless replay gate with the real dependency modules; a budget check is not a win.'}},null,2));
if(issues.length)process.exitCode=1;
