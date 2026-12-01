import { describe, expect, it } from 'vitest';
import { createCampaign, FINAL_CAMPAIGN_COSMETIC } from '../../src/campaign';
import { getCampaign } from '../../src/content/campaign';
import type { Profile, RunResult } from '../../src/contracts';

const initial = ['needle', 'cannon', 'frost', 'beacon'];
const rewards = ['scatter ember', 'saw venom', 'rail tesla', 'mortar observatory', 'mint orchard', 'drone rocket', 'resonator forge', 'harbor', 'tide', 'coral', 'chrono', 'gravity', 'prism', 'mirror', 'mine', 'portal', 'bank', 'storm', 'bastion', ''];
const mapIds = 'lantern-garden copper-creek windmill-fields old-aqueduct orchard-wall freight-yard bell-foundry tidal-docks salt-marsh coral-gate clock-square fallen-observatory prism-quarry mirror-terrace glass-switchback fracture-bridge vault-district storm-coast black-lighthouse heart-of-storm'.split(' ');
function profile(): Profile {
  return {version:1, settings:{master:1,music:1,sfx:1,language:'ru',fullscreen:false,reducedMotion:false,quality:'high',colorblind:false},medals:{},unlockedCosmetics:[],bestWave:{},completedRuns:0,tutorialSeen:false,completedNodes:[],unlockedTowers:[...initial],xp:0,level:1,seals:0,knowledgePoints:0,knowledgeUnlocked:[],knowledgePaid:[],claimedRuns:[],respecCount:0};
}
function result(mapId: string, eligible = true): RunResult {
  return {runId:'run',mapId,modeId:'standard',won:true,wave:40,rounds:40,seed:1,eligible,durationSeconds:720,contentDigest:'fixture',difficulty:'easy'};
}
describe('campaign', () => {
  it('opens the exact sequence of twenty maps and all thirty technologies before the finale', () => {
    const service = createCampaign();
    let p = profile();
    const expected = [...initial];
    expect(service.nodes.map(n=>n.mapId)).toEqual(mapIds);
    expect(new Set(service.nodes.map(n=>n.briefing)).size).toBe(20);
    expect(new Set(service.nodes.map(n=>n.outro)).size).toBe(20);
    for (let i=0;i<mapIds.length;i++) {
      expect(service.availableMaps(p)).toEqual(mapIds.slice(0,i+1));
      expect(service.availableTowers(p)).toEqual(expected);
      expect(p.unlockedTowers).toEqual(expected);
      expect(service.nodes[i].unlocks).toEqual(rewards[i].split(' ').filter(Boolean));
      if (i===19) expect(expected).toHaveLength(30);
      p=service.complete(p,mapIds[i],'standard',true);
      expected.push(...rewards[i].split(' ').filter(Boolean));
    }
    expect(new Set(p.unlockedTowers).size).toBe(30);
    expect(p.completedNodes).toEqual(mapIds);
    expect(p.unlockedCosmetics).toEqual([FINAL_CAMPAIGN_COSMETIC]);
    expect(service.complete(p,mapIds[19],'standard',true)).toEqual(p);
  });
  it('rejects losses, locked nodes, nonstandard modes and unknown maps', () => {
    const s=createCampaign(), p=profile();
    for(const [id, mode, won] of [[mapIds[0],'standard',false],[mapIds[1],'standard',true],[mapIds[0],'half-cash',true],['missing','standard',true]] as const) {
      expect(s.complete(p,id,mode,won)).toBe(p);
    }
    expect(s.completeRun(p,result(mapIds[0],false))).toBe(p);
    expect(s.completeRun(p,result(mapIds[1]))).toBe(p);
    expect(s.completeRun(p,result(mapIds[0])).completedNodes).toEqual([mapIds[0]]);
  });
  it('does not persist the temporary host loadout or alter progression rewards', () => {
    const s=createCampaign();
    const p={...profile(),unlockedTowers:[...initial,'bastion','rail'],xp:123,seals:44,medals:{'lantern-garden:easy:standard':1},claimedRuns:['previous']};
    expect(s.availableTowers(p)).toEqual(initial);
    const next=s.complete(p,mapIds[0],'standard',true);
    expect(next.unlockedTowers).toEqual([...initial,'scatter','ember']);
    expect(next).toEqual({...p,completedNodes:[mapIds[0]],unlockedTowers:[...initial,'scatter','ember']});
    expect(p.completedNodes).toEqual([]);
  });
  it('reconciles retroactive unlocks and new nodes without erasing old progress', () => {
    const nodes=getCampaign();
    const old=createCampaign(nodes).complete(profile(),mapIds[0],'standard',true);
    const p={...old,completedNodes:[...old.completedNodes,'legacy-clear'],unlockedTowers:[...old.unlockedTowers,'legacy-tower'],medals:{legacy:3},unlockedCosmetics:['legacy-medal']};
    nodes[0].unlocks.push('retro');
    nodes.push({id:'extension',mapId:'extension-map',title:'Дополнение',briefing:'Новый участок',outro:'Восстановлен',prerequisites:[mapIds[0]],unlocks:['extension-tower']});
    const s=createCampaign(nodes);
    expect(s.availableMaps(p)).toContain('extension-map');
    expect(s.availableTowers(p)).toContain('retro');
    const next=s.reconcile(p);
    expect(next.unlockedTowers).toContain('retro');
    expect(next.unlockedTowers).toContain('legacy-tower');
    expect(next.completedNodes).toEqual(p.completedNodes);
    expect(next.medals).toEqual(p.medals);
    expect(next.unlockedCosmetics).toEqual(p.unlockedCosmetics);
    expect(s.complete(next,'extension-map','standard',true).unlockedTowers).toContain('extension-tower');
    expect(s.reconcile(next)).toEqual(next);
  });
  it('validates graphs and isolates catalog mutations', () => {
    const nodes=getCampaign();
    const s=createCampaign(nodes);
    nodes[0].unlocks.length=0;
    s.nodes[0].prerequisites.push('bad');
    expect(s.nodes[0].unlocks).toEqual(['scatter','ember']);
    expect(s.availableMaps(profile())).toEqual([mapIds[0]]);
    expect(getCampaign()[0].unlocks).toEqual(['scatter','ember']);
    const cycle=getCampaign(); cycle[0].prerequisites=[cycle[1].id];
    expect(()=>createCampaign(cycle)).toThrow(/cycle/);
    const missing=getCampaign(); missing[0].prerequisites=['unknown'];
    expect(()=>createCampaign(missing)).toThrow(/Unknown/);
    expect(()=>createCampaign([...getCampaign(),getCampaign()[0]])).toThrow(/duplicate/);
  });
});
