import type {AttackDef, StatDelta, StatusSpec, TowerDef, UpgradeDef, VisualState} from '../../contracts';

const wet = (power: number, duration: number): StatusSpec => ({kind: 'wet', power, duration});
const slow = (power: number, duration: number): StatusSpec => ({kind: 'slow', power, duration});
const freeze = (duration: number): StatusSpec => ({kind: 'freeze', power: 1, duration});

const baseAttack: AttackDef = {
  mode: 'shot', element: 'frost', damage: 14, interval: 1.3, range: 170,
  pierce: 1, count: 1, splash: 0, chains: 0, chainRadius: 0,
  detects: false, armorPierce: 0, shieldMultiplier: 1, bossMultiplier: 1,
  executeBelow: 0, push: 0, statuses: [wet(0.12, 1.6)],
  projectileSpeed: 290, projectileRadius: 7, homing: false, windup: 0.13, arc: 0,
};

const wave = (overrides: Partial<AttackDef>): AttackDef => ({
  ...baseAttack, ...overrides, statuses: overrides.statuses ?? baseAttack.statuses,
});

const asset = (name: string): string => `/art/towers/tide/${name}.svg`;

function visual(name: string, accent: string, projectile: string, impact: string,
  motion: VisualState['motion'], glow: number): VisualState {
  return {asset: asset(name), accent, muzzle: 'tide-jet', projectile, impact, scale: 1, glow, motion};
}

type UpgradeSpec = {
  name: string; description: string; delta?: StatDelta;
  replaceAttack?: AttackDef; addStatuses?: StatusSpec[];
  nova?: {id: string; name: string; power: number; radius: number; cooldown: number};
};

const paths = [
  {id: 'a', name: 'Цунами', description: 'Широкие фронты воды с отталкиванием.', color: '#5dece7', projectile: 'tide-wall', impact: 'tidal-crash', motion: 'pulse' as const},
  {id: 'b', name: 'Глубинный холод', description: 'Намокание, лёд и кольца мороза.', color: '#b8f6ff', projectile: 'ice-shard', impact: 'ice-halo', motion: 'breathe' as const},
  {id: 'c', name: 'Водоворот', description: 'Турбины, локальные вихри и замедление.', color: '#42dabb', projectile: 'whirlpool', impact: 'vortex-pull', motion: 'rotate' as const},
] as const;

// Each amount is a separate upgrade purchase at normal difficulty.
const prices = [
  [425, 850, 2125, 5100, 12750],
  [450, 895, 2235, 5355, 13390],
  [405, 810, 2020, 4845, 12115],
] as const;

const specs: [UpgradeSpec[], UpgradeSpec[], UpgradeSpec[]] = [
  [
    {name: 'Напорная заслонка', description: 'Струя пробивает ещё 1 цель; отталкивание +4 пикселя.', delta: {pierceAdd: 1, pushAdd: 4}},
    {name: 'Пена прибоя', description: 'Дальность ×1,10, отталкивание +4 пикселя; охват водной волны увеличен.', delta: {rangeMul: 1.1, pushAdd: 4}},
    {name: 'Гребень девятого вала', description: 'Волна по всей области: базовые 34 урона / 1,15 с, радиус 194, отталкивание 12, намокание 2,4 с.',
      replaceAttack: wave({mode: 'tide', damage: 34, interval: 1.15, range: 194,
        push: 12, statuses: [wet(0.24, 2.4)], projectileSpeed: 330, projectileRadius: 14, windup: 0.18})},
    {name: 'Разрушитель волноломов', description: 'Урон ×1,45, радиус волны ×1,07, отталкивание +6 пикселей.',
      delta: {damageMul: 1.45, rangeMul: 1.07, pushAdd: 6}},
    {name: 'Раковина Великого цунами', description: 'Две волны по области: базовые 95 урона / 1,05 с каждая, радиус 235, отталкивание 22; нова 160 урона в радиусе 260.',
      replaceAttack: wave({mode: 'tide', damage: 95, interval: 1.05, range: 235, count: 2,
        push: 22, statuses: [wet(0.42, 3.5), slow(0.24, 2.2)],
        projectileSpeed: 400, projectileRadius: 22, windup: 0.22}),
      nova: {id: 'tide-tsunami', name: 'Великий вал', power: 160, radius: 260, cooldown: 75}},
  ],
  [
    {name: 'Соляной конденсатор', description: 'Намокание силой 0,25 на 3 с; дальность ×1,06.',
      delta: {rangeMul: 1.06}, addStatuses: [wet(0.25, 3)]},
    {name: 'Иней в клапанах', description: 'Замедление 24% на 2 с, пробитие брони +2; интервал ×0,92.',
      delta: {armorPierceAdd: 2, intervalMul: 0.92}, addStatuses: [slow(0.24, 2)]},
    {name: 'Осколки термоклина', description: 'Ледяной взрыв: базовые 38 урона / 1,10 с, радиус взрыва 50, заморозка 0,30 с.',
      replaceAttack: wave({mode: 'splash', damage: 38, interval: 1.1, range: 205, splash: 50,
        armorPierce: 3, statuses: [wet(0.32, 3.2), slow(0.32, 2.5), freeze(0.3)],
        projectileSpeed: 310, projectileRadius: 12, windup: 0.16})},
    {name: 'Прозрачный ледопровод', description: 'Урон ×1,60, дальность ×1,15, урон щитам ×1,15, заморозка 0,45 с.',
      delta: {damageMul: 1.6, rangeMul: 1.15, shieldMultiplierMul: 1.15}, addStatuses: [freeze(0.45)]},
    {name: 'Корона Абиссального льда', description: 'Кольцо холода: базовые 82 урона / 1 с по области, радиус 160, заморозка 0,5 с; нова 175 урона.',
      replaceAttack: wave({mode: 'ring', damage: 82, interval: 1, range: 160, splash: 250,
        armorPierce: 5, shieldMultiplier: 1.2, statuses: [wet(0.42, 4), slow(0.44, 3.4), freeze(0.5)],
        projectileRadius: 18, windup: 0.26}),
      nova: {id: 'tide-abyssal', name: 'Кристальная отмель', power: 175, radius: 240, cooldown: 80}},
  ],
  [
    {name: 'Быстроходная крыльчатка', description: 'Интервал ×0,90, замедление 12% на 1,6 с.',
      delta: {intervalMul: 0.9}, addStatuses: [slow(0.12, 1.6)]},
    {name: 'Завихряющий коллектор', description: 'Дальность ×1,12, урон ×1,10; радиус ледяного взрыва +18.',
      delta: {rangeMul: 1.12, splashAdd: 18, damageMul: 1.1}},
    {name: 'Колодец противотока', description: 'Вихревое кольцо: базовые 28 урона / 0,85 с по области, радиус 135, замедление 30% на 2,6 с.',
      replaceAttack: wave({mode: 'ring', damage: 28, interval: 0.85, range: 135, splash: 200,
        push: 0, statuses: [wet(0.28, 3), slow(0.3, 2.6)], projectileRadius: 16, windup: 0.1})},
    {name: 'Тройная турбина', description: 'Урон ×1,70, интервал ×0,78, радиус кольца ×1,06, бронепробитие +3.',
      delta: {damageMul: 1.7, intervalMul: 0.78, rangeMul: 1.06, armorPierceAdd: 3}},
    {name: 'Сердце Бездонного вихря', description: 'Два кольца: по 40 базового урона / 0,60 с по области, радиус 170, замедление 50%; нова 190 урона.',
      replaceAttack: wave({mode: 'ring', damage: 40, interval: 0.6, range: 170, count: 2,
        splash: 250, armorPierce: 4, push: 0, statuses: [wet(0.45, 4), slow(0.5, 3.6)],
        projectileRadius: 20, windup: 0.08}),
      nova: {id: 'tide-maelstrom', name: 'Срыв течений', power: 190, radius: 225, cooldown: 85}},
  ],
];

function upgrade(pathIndex: 0 | 1 | 2, index: number): UpgradeDef {
  const path = paths[pathIndex];
  const spec = specs[pathIndex][index];
  const tier = (index + 1) as 1 | 2 | 3 | 4 | 5;
  return {
    id: `tide-${path.id}${tier}`, name: spec.name, description: spec.description,
    tier, cost: prices[pathIndex][index], delta: {...spec.delta},
    ...(spec.replaceAttack ? {replaceAttack: structuredClone(spec.replaceAttack)} : {}),
    ...(spec.addStatuses ? {addStatuses: structuredClone(spec.addStatuses)} : {}),
    ...(spec.nova ? {abilities: [{
      id: spec.nova.id, name: spec.nova.name,
      description: `Нова: ${spec.nova.power} морозного урона в радиусе ${spec.nova.radius}.`,
      cooldown: spec.nova.cooldown, kind: 'nova' as const,
      power: spec.nova.power, duration: 0.4, radius: spec.nova.radius, element: 'frost' as const,
    }]} : {}),
    visual: visual(`${path.id}${tier}`, path.color, path.projectile,
      path.impact, path.motion, 0.2 + tier * 0.12),
  };
}

/** Each call returns independent nested objects for safe resolver composition. */
export function getTower(): TowerDef {
  return {
    id: 'tide', name: 'Приливный насос',
    description: 'Медный гидронасос на воде. Мочит врагов, подготавливая их к электрическим атакам.',
    category: 'water', cost: 850, footprint: 26, placement: 'water',
    attack: structuredClone(baseAttack), effects: [], abilities: [],
    visual: visual('base', '#57d8df', 'water-jet', 'water-splash', 'pulse', 0.22),
    paths: [0, 1, 2].map((i) => {
      const index = i as 0 | 1 | 2;
      const path = paths[index];
      return {
        id: `tide-${path.id}`, name: path.name, description: path.description,
        upgrades: [0, 1, 2, 3, 4].map((tier) => upgrade(index, tier)),
      };
    }) as TowerDef['paths'],
  };
}
