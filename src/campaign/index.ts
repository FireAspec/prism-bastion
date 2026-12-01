import type { CampaignNode, Profile, RunResult } from '../contracts';
import type { CampaignService } from '../contracts/coop';
import { INITIAL_TOWERS } from '../contracts/story';
import { getCampaign } from '../content/campaign';

export const FINAL_CAMPAIGN_COSMETIC = 'keeper-of-light';
export interface Campaign extends CampaignService {
  reconcile(profile: Profile): Profile;
  completeRun(profile: Profile, result: RunResult): Profile;
}

function copyNode(node: CampaignNode): CampaignNode {
  return { ...node, prerequisites: [...node.prerequisites], unlocks: [...node.unlocks] };
}

export function createCampaign(nodes: CampaignNode[] = getCampaign()): Campaign {
  const catalog = nodes.map(copyNode);
  const byId = new Map<string, CampaignNode>();
  const byMap = new Map<string, CampaignNode>();
  for (const node of catalog) {
    if (!node.id || !node.mapId || byId.has(node.id) || byMap.has(node.mapId)) {
      throw new Error(`Invalid or duplicate campaign node/map: ${node.id}/${node.mapId}`);
    }
    byId.set(node.id, node);
    byMap.set(node.mapId, node);
  }
  const visiting = new Set<string>();
  const visited = new Set<string>();
  function visit(id: string): void {
    if (visited.has(id)) return;
    if (visiting.has(id)) throw new Error(`Campaign prerequisite cycle: ${id}`);
    const node = byId.get(id);
    if (!node) throw new Error(`Unknown campaign prerequisite: ${id}`);
    visiting.add(id);
    for (const prerequisite of node.prerequisites) visit(prerequisite);
    visiting.delete(id);
    visited.add(id);
  }
  for (const node of catalog) visit(node.id);

  // Node completions, not a room's temporary tower loadout, authorize rewards.
  const clears = (profile: Profile) => new Set(profile.completedNodes ?? []);
  const available = (node: CampaignNode, completed: Set<string>) =>
    node.prerequisites.every(id => completed.has(id));
  const earned = (profile: Profile) => {
    const completed = clears(profile);
    const towers = new Set<string>(INITIAL_TOWERS);
    for (const node of catalog) {
      if (completed.has(node.id) && available(node, completed)) {
        for (const tower of node.unlocks) towers.add(tower);
      }
    }
    return [...towers];
  };
  const known = new Set<string>([...INITIAL_TOWERS, ...catalog.flatMap(node => node.unlocks)]);
  function reconcile(profile: Profile): Profile {
    const completedNodes = [...clears(profile)];
    // Preserve IDs from absent/optional content, but never expose them as playable towers.
    const unlockedTowers = [...new Set([...earned(profile), ...(profile.unlockedTowers ?? []).filter(id => !known.has(id))])];
    const cosmetics = new Set(profile.unlockedCosmetics ?? []);
    const finale = byMap.get('heart-of-storm');
    if (finale && completedNodes.includes(finale.id) && available(finale, new Set(completedNodes))) {
      cosmetics.add(FINAL_CAMPAIGN_COSMETIC);
    }
    return { ...profile, completedNodes, unlockedTowers, unlockedCosmetics: [...cosmetics] };
  }
  function complete(profile: Profile, mapId: string, modeId: string, victory: boolean): Profile {
    const node = byMap.get(mapId);
    const completed = clears(profile);
    if (victory !== true || modeId !== 'standard' || !node || !available(node, completed)) return profile;
    completed.add(node.id);
    return reconcile({ ...profile, completedNodes: [...completed] });
  }
  return {
    get nodes() { return catalog.map(copyNode); },
    availableMaps: profile => {
      const completed = clears(profile);
      return catalog.filter(node => available(node, completed)).map(node => node.mapId);
    },
    availableTowers: earned,
    reconcile,
    complete,
    completeRun: (profile, result) => result.eligible === true ? complete(profile, result.mapId, result.modeId, result.won) : profile,
  };
}
