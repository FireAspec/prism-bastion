# Bosses — content module 34

## Contract and scope

`getBosses(): EnemyDef[]` returns six independent, deep-cloned `EnemyDef` records using the frozen v1 contract. Bosses are inserted into `GameConfig.enemies` by the content registry; a wave spawns them by the public ID below. No battle timers, UI code, economy hooks or engine-specific state live in boss data.

| Wave | ID | Base HP | Speed (px/s) | Initial shield | Armor | Control factor | Layers / bounty |
|---:|---|---:|---:|---:|---:|---:|---|
| 10 | `boss-carapace` | 6,000 | 18 | 300 | 5 | .36 | 5 / 350 |
| 20 | `boss-brood` | 22,000 | 16 | 0 | 3 | .30 | 7 / 1,200 |
| 40 | `boss-mirror` | 65,000 | 17 | 14,000 | 8 | .27 | 6 / 1,800 |
| 60 | `boss-chrono` | 160,000 | 18 | 2,500 | 11 | .20 | 7 / 3,700 |
| 80 | `boss-tempest` | 360,000 | 16 | 50,000 | 13 | .22 | 7 / 7,100 |
| 100 | `boss-eclipse` | 800,000 | 15 | 0 | 34 | .16 | 7 / 14,000 |

These are **initial tuning numbers**, not validated completion thresholds for every map and mode. The engine's difficulty multiplier and cooperative HP multiplier apply once at spawn. The content does not secretly scale HP by map or prevent sales.

## One-shot phases and visible counterplay

Each boss has an initial `boss-<name>.svg` and three transitions when its health falls **to or below** the indicated share of its own original max HP. `speedMul` is a *phase speed multiplier*, not an additive boost. `shield` is the finite new shield amount for the phase, not a constantly regenerated shield. No boss is fully immune to any element, invisible, airborne or permanently immune to control.

| Boss | Phase thresholds | Triggered minions (per phase) | Total | Primary counter / cue |
|---|---|---|---:|---|
| Панцирник | 70%, 35%, 12% | iron ×2 / ×3 / ×1 | 6 | Cannon, armor-piercing needle; outer armor parts fall away |
| Матка осколков | 75%, 50%, 25% | swarm ×8 / ×10 / ×12 | 30 | Cannon splash and frost slow; eggs split open, expanding swarm |
| Зеркальный регент | 74%, 49%, 24% | cloak ×3 / hollow ×4 / cloak ×5 | 12 | Beacon detection plus mixed shots; mirror facets shift and split |
| Пожиратель секунд | 72%, 45%, 20% | dart ×3 / amber ×5 / dart ×6 | 14 | Early route coverage and control; broken dial, accelerating hands |
| Сердце шторма | 73%, 46%, 20% | aegis ×3 / dart ×6 / copper ×5 | 14 | Shield damage + distributed cover; turbulent orbit, lightning |
| Затмение | 75%, 49%, 23% | royal ×2 / aegis ×4 / herald ×2 | 8 | Armor piercing, then shield damage, then end-of-lane burst; open wings |

The chosen summon IDs are all defined in the shared enemy roster. The `children` arrays are intentionally empty: `BossPhase.spawn` is the only source of summoned escorts, avoiding an accidental death cascade. Each phase has a positive `interval`, a fixed count, and a unique descending threshold. The highest total is 30, well below the global live-enemy cap of 1,800; summoned ordinary enemies remain subject to the global generation limit when *their* children split.

### Integration rules for combat (owner: module 02)

- Check `phase.atHealth` against `enemy.hp / enemy.maxHp` after applying the hit. Process all crossed thresholds in **descending threshold order** even for one very large hit. Track a persistent `bossPhaseMask` (or equivalent) in `EnemyState.memory`. Do not emit a phase twice, including after restore, reconnect, overkill or regeneration.
- Trigger `bossPhase` with `target` and the 1-based stage in `amount`; `fromVisual` and `toVisual` can carry the explicit asset paths. The optional pure helper `bossAssetForPhase(id, phase)` resolves stage 0..3, rejecting invalid IDs and stages. The renderer/motion layer should keep the previous shape until the transition event starts; reduced-motion mode may instantly swap shapes. Display a conspicuous HP threshold tick and shield restoration cue.
- Apply the supplied shield once at transition, scaled by `enemy.maxHp / def.hp`. Combat currently uses `max(currentShield, phaseShield)` for burst-crossed phases. Carapace has zero replacement shield at every threshold. The ordinary damage calculation must still reach HP after the shield is broken; `bossMultiplier`, armor piercing, slows and detec­tion still work.
- Spawn exactly `count` instances of `spawn` at intervals of `interval` simulation seconds, retaining the parent's lane and route progress. Use bounded schedulers persisted through save/load; burst multi-phase crossing may enqueue several finite groups without duplicating any.
- Respect the global boss control rules (control factor at least .15, hard-control duration at most .5 seconds per use, 2-second subsequent resistance). No absolute stun immunity or perpetual pushback.
- Only *newly crossed and unpaid* `layers` produce credit via the shared runtime. Never award `bounty` again on death, after phase reset, on hit, or after reconnect. The sum of layer `hp` equals `hp`, and the sum of layer `cash` equals `bounty`. Shields have no remunerated layers.
- Include a `boss` identifier in the appropriate `WaveDef` and show the upcoming boss as part of the **previous** wave's preview (9, 19, 39, 59, 79, 99). This is owned by waves/UI modules, not by static enemy data. The information is also stated in the boss description for encyclopedia cards.

The frozen `EnemyDef` has no `visual` or phase asset field. Asset resolution therefore uses this stable convention:

| State | Asset |
|---|---|
| Initial spawn | `/art/bosses/<id>.svg` |
| Crossing phase *n*, n=1..3 | `/art/bosses/<id>/<id>-phase-<n>.svg` |

The `public/art/bosses/preview.html` gallery links to six **offline** `public/art/bosses/<id>/preview.html` pages. Each page displays initial art and all three stages together, and provides a manual or timed stage-transition rehearsal with a warning for the preceding wave, phase thresholds, 1×/3× preview timing, pause and reduced-motion support. The rehearsal is local art QA, not a combat simulation. Transparent 256×256 SVG images are self-contained (no external assets, scripts, or fonts). The viewBox is larger than tower art to preserve boss silhouette at 4K; render using the gameplay radius/zoom rather than SVG intrinsic physical size.

## Early-map calculation: actual Lantern Garden geometry

Inspected map branch `feature/38-map-lantern-garden`, wave branch `feature/35-waves`, enemy branch `feature/33-enemies`, and the four starting tower branches 03, 04, 09, 23. The map lane consists of 34 points and is **3248.238154 px** long, with a 46 px path width. No wave-10 override is currently declared in that map. Uncontrolled base travel times on this lane, not including phase speed changes, are:

| Boss | Travel time (s) |
|---|---:|
| Carapace | 180.46 |
| Brood | 203.01 |
| Mirror | 191.07 |
| Chrono | 180.46 |
| Tempest | 203.01 |
| Eclipse | 216.55 |

### Affordable first-boss layout on easy

The actual wave 1–9 schedules award at most 584 layer credits (assuming every ordinary enemy is defeated). Starting cash 1,000 + 9 wave rewards (100 + 5n) = 2,125 before layer credits; maximum budget before wave 10 = **2,709**. Easy price multiplier .85, ceil per transaction, no knowledge, no sales, no co-op, no passive farm income. Example purchase set:

| Tower | Position | Tiers A/B/C | Cost incl. upgrades |
|---|---|---|---:|
| Needle | (380,520) | 2/2/0 | 853 |
| Cannon | (500,520) | 1/0/0 | 702 |
| Frost | (560,520) | 0/0/0 | 425 |
| Beacon | (440,520) | 0/0/0 | 510 |
| Total | | | 2,490 |

Cost headroom = 219 (with perfect previous waves). All four footprints radius 26, adjacent centres at least 60 px apart, distance to path centre ≥ 88 px (required ≥49), outside blocked and water polygons. All three attackers are within Beacon's 160 px base aura (+4% damage).

Attack parameters after these purchases, before cold synergy/slow:
- Needle: 2 shots × 8 × 1.2 × 1.04 × .9 kinetic resistance factor, interval .495 s, armorPierce 2, range 160.
- Cannon: 30 × 1.25 × 1.04 × .9, interval 1.7 s, range 170.
- Frost: 5 × 1.04 × .88, interval .9 s, range 155.
- Beacon has no base damage.

A sampled route arithmetic model steps at 1/60 s: interpolate position on actual polyline, decrement each cooldown, fire at boss centre when in range; subtract scaled initial shield before armor (5 minus penetration), floor positive HP hits at 1, cross each health threshold once, replace phase speed with 1/1.12/1.23. No replacement shields for Carapace. Easy HP/shield scaling .85 times explicit group hpMul. Model deliberately ignores projectile travel, target switching, escort damage and interference, slow and cold synergy. It assumes both needle shots can hit the boss. Results are **estimates**, not replay wins:

| Group hpMul | Initial HP | HP removed | Remaining HP | Time to exit or estimated kill |
|---:|---:|---:|---:|---:|
| 1.00 | 5100 | 1241.44 | 3858.56 | 180.47 s |
| 0.30 | 1530 | 1325.41 | 204.59 | 175.33 s |
| 0.20 | 1020 | 1020 | 0 | 131.25 s |
| 0.15 | 765 | 765 | 0 | 124.00 s |
| 0.10 | 510 | 510 | 0 | 109.05 s |

Without upgrades, the same layout removes approximately 481.45 HP at full group scale. The .15 candidate leaves route reserve (~975 px) in the model; .20 has less reserve. Actual wave 10 also spawns eight scarlet, four jade and up to six iron escorts; iron armor 8 and unscaled group-specific summon HP matter. No winning claim is made until tested with all those enemies, actual projectiles, previous-wave purchases and legal replay. Recommend testing **explicit .15** first, not changing global base HP. Preserve the other groups and original boss spawn time:

```ts
// Map owner: derive the groups from the canonical wave, modify only Carapace.
10: {groups:[
  {enemy:'boss-carapace',count:1,at:12,every:0,lane:0,hpMul:0.15},
  {enemy:'scarlet',count:8,at:1,every:1.5,lane:0},
  {enemy:'jade',count:4,at:38,every:3,lane:0},
]}
```

This is a suggested integration candidate, not an applied map change. The same override applies across difficulties and must be validated on each difficulty/mode that uses it. Full first-map clear (including bosses 20 and 40) is a separate replay acceptance condition.

## Dependency revision

Inspected actual implementations in the existing parallel branches, without merging them:
- Combat 02: `checkPhases` persists `combat:phase:i`, scales phase shields, sets `combat:phaseSpeed`, schedules bounded summons with saved `combat:phasePending:i` / `combat:phaseNext:i`, emits `bossPhase` with stage in `amount`, and tracks paid layers. It currently does not send explicit `fromVisual` / `toVisual`; stage number is enough for the optional resolver. Engine 01 consumes phase speed and preserves the spawn multiplier.
- Waves 35: all six canonical IDs appear with previews on 9, 19, 39, 59, 79, 99. HUD 63 reads upcoming boss and displays HP/shield/phase. It shows the phase number rather than individual threshold marks.
- Motion 85: consumes `bossPhase` and animates a phase pulse. Art 67 resolves the initial boss asset. Actual phase image replacement in the in-game renderer remains to be verified; this module's offline rehearsal shows every transition and offers an explicit asset resolver.
- Enemies 33: all ten distinct summon IDs in the boss catalog are present. The specification's complete 24-ID roster is reflected in the test fixture.
- No neighbor files were edited. The new preview is an art QA tool and not a substitute for engine integration.

## Verification boundary

Run `npm run typecheck`, `npx vitest run tests/content/bosses.test.ts` and `npm run check`. Unit tests assert boss ID/number integrity, strict phase ordering, finite summons/known IDs, finite layer-credit ledgers, ability to scale an enemy with the actual frozen runtime, clone isolation and valid asset inventory/structural differences. They do **not** claim that the pinned base combat stub executes phase transitions, that the parallel combat branch has passed these tests together with this branch, or that the real first map was beaten. Final integration must add actual engine tests for multi-threshold burst, save/load, phase timers, sprite transition events, 1×/3× tick invariance, early-map win and shield/layer payouts.
