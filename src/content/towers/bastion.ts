import type {
  AbilityDef, AttackDef, EffectDef, StatDelta, TowerDef, UpgradeDef, VisualState,
} from '../../contracts';

const ART = '/art/towers/bastion/';

function attack(changes: Partial<AttackDef> = {}): AttackDef {
  return {
    mode: 'shot', element: 'energy', damage: 6, interval: 1, range: 140,
    pierce: 1, count: 1, splash: 0, chains: 0, chainRadius: 0,
    detects: false, armorPierce: 0, shieldMultiplier: 1, bossMultiplier: 1,
    executeBelow: 0, push: 0, statuses: [], projectileSpeed: 330,
    projectileRadius: 4, homing: false, windup: 0, arc: 0,
    ...changes,
  };
}

function aura(id: string, stat: NonNullable<EffectDef['stat']>, power: number, radius: number): EffectDef {
  return {id, kind: 'aura', stat, power, radius, interval: 0, duration: 0, cap: 0};
}

function recovery(power: number): EffectDef {
  return {id: 'bastion-lifeline', kind: 'barrier', power, radius: 0, interval: 0, duration: 0, cap: 0};
}

function shield(power: number, cooldown: number): AbilityDef {
  return {
    id: 'bastion-shield', name: 'Купол единства',
    description: `Восстанавливает до ${power} жизней маяка мгновенно, не выше начального максимума; перезарядка ${cooldown} с. Недоступно при лимите одной жизни.`,
    kind: 'barrier', power, duration: 0, radius: 0, cooldown, element: 'energy',
  };
}

function visual(asset: string, accent: string, motion: VisualState['motion'],
  projectile: string, impact: string, scale = 1, glow = 0.35): VisualState {
  return {
    asset: `${ART}${asset}.svg`, accent, muzzle: 'bastion-lens', projectile,
    impact, scale, glow, motion,
  };
}

type Tier = UpgradeDef['tier'];
function upgrade(path: 'a'|'b'|'c', tier: Tier, name: string, description: string,
  cost: number, delta: StatDelta, options: {
    replaceAttack?: AttackDef; effects?: EffectDef[]; abilities?: AbilityDef[];
    addStatuses?: AttackDef['statuses'];
    accent: string; motion: VisualState['motion']; projectile: string; impact: string;
    scale?: number; glow?: number;
  }): UpgradeDef {
  const {accent, motion, projectile, impact, scale, glow, ...extras} = options;
  return {
    id: `bastion-${path}${tier}`, name, description, tier, cost, delta,
    ...extras,
    visual: visual(`${path}${tier}`, accent, motion, projectile, impact, scale, glow),
  };
}

/** Self-contained content. Every invocation yields a fresh tower tree. */
export function getTower(): TowerDef {
  return {
    id: 'bastion', name: 'Щитовой бастион', category: 'support', placement: 'land',
    cost: 900, footprint: 26,
    description: 'Укреплённая огневая точка с энергетическим болтом и поддержкой урона соседних построек (+6%).',
    attack: attack(),
    effects: [aura('bastion-rally', 'damage', 0.06, 135)],
    abilities: [],
    visual: visual('base', '#78dcfa', 'breathe', 'bastion-bolt', 'bastion-flare'),
    paths: [
      {
        id: 'bastion-last-line', name: 'Последняя черта',
        description: 'Разведка, дальность союзников и ограниченное восстановление маяка.',
        upgrades: [
          upgrade('a', 1, 'Сторожевые факелы',
            'Обнаружение скрытых для союзных построек в радиусе 145; собственная дальность +10%.',
            450, {rangeMul: 1.1}, {
              effects: [aura('bastion-watch', 'detect', 1, 145)], accent: '#a6eafa',
              motion: 'pulse', projectile: 'bastion-lantern-bolt', impact: 'bastion-spark',
            }),
          upgrade('a', 2, 'Линия прикрытия',
            'Аура дальности союзников +10% в радиусе 155; скорость собственных снарядов +20%.',
            900, {projectileSpeedMul: 1.2}, {
              effects: [aura('bastion-cover', 'range', 0.1, 155)], accent: '#97f7ff',
              motion: 'pulse', projectile: 'bastion-lantern-bolt', impact: 'bastion-ripple',
            }),
          upgrade('a', 3, 'Сердце цитадели',
            'Восстанавливает 1 жизнь маяка после каждой волны, не выше начального максимума; круговая защита с замедлением 20% на 1,5 с.',
            2250, {}, {
              replaceAttack: attack({mode: 'ring', damage: 12, interval: 1.4, range: 145,
                statuses: [{kind: 'slow', power: 0.2, duration: 1.5}]}),
              effects: [recovery(1)], accent: '#9cfcff', motion: 'pulse',
              projectile: 'bastion-circular-wave', impact: 'bastion-slow-ring', glow: 0.48,
            }),
          upgrade('a', 4, 'Нерушимая оболочка',
            'Восстанавливает 3 жизни за волну; круговая атака +35% урона и +20% радиуса.',
            5400, {damageMul: 1.35, rangeMul: 1.2}, {
              effects: [recovery(3)], accent: '#c6ffff', motion: 'breathe',
              projectile: 'bastion-circular-wave', impact: 'bastion-crystal-guard', glow: 0.65,
            }),
          upgrade('a', 5, 'Шесть обелисков рассвета',
            'Восстанавливает до 7 жизней за волну; большой круговой выброс 30 урона каждые 0,9 с, отталкивает на 8 пикселей и замедляет на 30% на 2 с.',
            13500, {}, {
              replaceAttack: attack({mode: 'ring', damage: 30, interval: 0.9, range: 190,
                push: 8, statuses: [{kind: 'slow', power: 0.3, duration: 2}]}),
              effects: [recovery(7)], accent: '#f2ffff', motion: 'pulse',
              projectile: 'bastion-sixfold-wave', impact: 'bastion-obelisk-burst', scale: 1.08, glow: 0.95,
            }),
        ],
      },
      {
        id: 'bastion-assault', name: 'Штурмовой бастион',
        description: 'Кинетическая перестройка в ближнюю крепость с четырьмя тяжёлыми пушками.',
        upgrades: [
          upgrade('b', 1, 'Закалённый затвор',
            'Урон собственных атак ×1,35; дальность не уменьшается.',
            475, {damageMul: 1.35}, {
              accent: '#ffba6d', motion: 'breathe', projectile: 'bastion-heavy-bolt', impact: 'bastion-metal-hit',
            }),
          upgrade('b', 2, 'Бронебойные казённики',
            'Пробитие брони +2; интервал атаки ×0,90 (на 11,1% больше выстрелов).',
            945, {armorPierceAdd: 2, intervalMul: 0.9}, {
              accent: '#ffd077', motion: 'rotate', projectile: 'bastion-penetrator', impact: 'bastion-armor-shatter',
            }),
          upgrade('b', 3, 'Выдвижной таран',
            'Ближний сектор 125° на 100 пикселей: 36 урона раз в 0,9 с, отбрасывание на 5 пикселей и бронепробитие 4 до модификаторов.',
            2365, {}, {
              replaceAttack: attack({mode: 'melee', element: 'kinetic', damage: 36,
                interval: 0.9, range: 100, armorPierce: 4, push: 5, windup: 0.15, arc: 125,
                projectileSpeed: 0, projectileRadius: 0}),
              accent: '#ff9c65', motion: 'pulse', projectile: 'bastion-ram-arc', impact: 'bastion-ram-hit', glow: 0.45,
            }),
          upgrade('b', 4, 'Раскрытые амбразуры',
            'Ближние удары +30% урона, два независимых удара за цикл, дуга +35° и интервал ×0,90.',
            5670, {damageMul: 1.3, countAdd: 1, arcAdd: 35, intervalMul: 0.9}, {
              accent: '#ffc06a', motion: 'rotate', projectile: 'bastion-dual-ram', impact: 'bastion-shock-front', glow: 0.65,
            }),
          upgrade('b', 5, 'Крепость четырёх громов',
            'Четыре независимые пушки: по 72 урона, радиус взрыва 22, дальность 140, интервал 0,75 с до модификаторов; бронепробитие 5 и отбрасывание 9.',
            14175, {}, {
              replaceAttack: attack({mode: 'shot', element: 'kinetic', damage: 72,
                interval: 0.75, range: 140, count: 3, splash: 22,
                armorPierce: 5, push: 9, projectileSpeed: 480, projectileRadius: 6}),
              accent: '#ffef9e', motion: 'pulse', projectile: 'bastion-quad-shell',
              impact: 'bastion-cannon-bloom', scale: 1.1, glow: 0.95,
            }),
        ],
      },
      {
        id: 'bastion-network', name: 'Крепостная сеть',
        description: 'Усиливает соседей и по команде восстанавливает защитный резерв маяка.',
        upgrades: [
          upgrade('c', 1, 'Узел согласования',
            'Общая аура урона возрастает с +6% до +11% в радиусе 145; собственная дальность +5%.',
            430, {rangeMul: 1.05}, {
              effects: [aura('bastion-rally', 'damage', 0.11, 145)],
              accent: '#ac9cff', motion: 'pulse', projectile: 'bastion-node-bolt', impact: 'bastion-grid-spark',
            }),
          upgrade('c', 2, 'Синхронные контуры',
            'Аура темпа союзников +10% в радиусе 155; собственный интервал атаки ×0,92.',
            855, {intervalMul: 0.92}, {
              effects: [aura('bastion-tempo', 'attackSpeed', 0.1, 155)],
              accent: '#bdb0ff', motion: 'rotate', projectile: 'bastion-node-bolt', impact: 'bastion-grid-wave',
            }),
          upgrade('c', 3, 'Четыре связующих ядра',
            'Аура урона +20% в радиусе 170; активное восстановление до 3 жизней (перезарядка 60 с). Пульс 16 урона и метка +10% на 2 с.',
            2140, {}, {
              replaceAttack: attack({mode: 'pulse', damage: 16, interval: 1.3,
                range: 170, statuses: [{kind: 'mark', power: 0.1, duration: 2}]}),
              effects: [aura('bastion-rally', 'damage', 0.2, 170)],
              abilities: [shield(3, 60)],
              accent: '#c39cff', motion: 'pulse', projectile: 'bastion-grid-pulse', impact: 'bastion-mark-field', glow: 0.55,
            }),
          upgrade('c', 4, 'Единый периметр',
            'Аура урона +30% в радиусе 190; активное восстановление до 6 жизней, перезарядка 48 с; импульс ×1,25 урона.',
            5130, {damageMul: 1.25}, {
              effects: [aura('bastion-rally', 'damage', 0.3, 190)],
              abilities: [shield(6, 48)],
              accent: '#d4a8ff', motion: 'orbit', projectile: 'bastion-grid-pulse', impact: 'bastion-prism-field', glow: 0.7,
            }),
          upgrade('c', 5, 'Нексус неприступности',
            'Четыре соединённых генератора: аура урона +40% в радиусе 220; активное восстановление до 12 жизней (перезарядка 35 с); кольцо 40 урона каждые 0,85 с с меткой на 3 с.',
            12825, {}, {
              replaceAttack: attack({mode: 'ring', damage: 40, interval: 0.85,
                range: 220, statuses: [{kind: 'mark', power: 0.1, duration: 3}]}),
              effects: [aura('bastion-rally', 'damage', 0.4, 220)],
              abilities: [shield(12, 35)],
              accent: '#efe0ff', motion: 'orbit', projectile: 'bastion-nexus-ring',
              impact: 'bastion-nexus-flare', scale: 1.1, glow: 1,
            }),
        ],
      },
    ],
  };
}
