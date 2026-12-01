import type {AbilityDef, AttackDef, EffectDef, TowerDef, UpgradeDef, VisualState} from '../../contracts';

const income = (id: string, power: number): EffectDef => ({id, kind:'income', power, radius:0, interval:0, duration:0, cap:0});
const interest = (power: number, cap: number): EffectDef => ({id:'bank-interest', kind:'interest', power, cap, radius:0, interval:0, duration:0});
const barrier = (power: number): EffectDef => ({id:'bank-policy', kind:'barrier', power, radius:0, interval:0, duration:0, cap:0});
const discount = (id: string, power: number, radius: number): EffectDef => ({id, kind:'aura', stat:'discount', power, radius, interval:0, duration:0, cap:0});
const speed = (power: number, radius: number): EffectDef => ({id:'bank-trading-floor', kind:'aura', stat:'attackSpeed', power, radius, interval:0, duration:0, cap:0});
const bond = (power: number, cooldown: number): AbilityDef => ({
 id:'bank-redeem', name:'Погасить облигацию', description:`Получить ${power} кредитов, восстановление ${cooldown} с игрового времени.`,
 kind:'mint', power, cooldown, duration:0, radius:0, element:'energy',
});
const visual = (file: string, accent: string, motion: VisualState['motion'], glow: number, scale = 1): VisualState => ({
 asset:`/art/towers/bank/${file}.svg`, accent, muzzle:'bank-spark', projectile:'bank-gem', impact:'bank-halo', scale, glow, motion,
});
const upgrade = (id:string, name:string, description:string, cost:number, tier:UpgradeDef['tier'],
 visualState:VisualState, effects:EffectDef[]=[], abilities:AbilityDef[]=[]):UpgradeDef =>
 ({id, name, description, cost, tier, delta:{}, effects, abilities, visual:visualState});

const attack:AttackDef = {
 mode:'shot', element:'energy', damage:0, interval:1, range:0, pierce:1, count:1,
 splash:0, chains:0, chainRadius:0, detects:false, armorPierce:0, shieldMultiplier:1,
 bossMultiplier:1, executeBelow:0, push:0, statuses:[], projectileSpeed:0,
 projectileRadius:0, homing:false, windup:0, arc:0,
};

/** Returns a separate mutable snapshot for every caller. All economy effects use the shared income pipeline. */
export function getTower():TowerDef {
 const definition:TowerDef = {
  id:'bank', name:'Кристальный банк', category:'economy', cost:1250, footprint:26, placement:'land',
  description:'Кристальное хранилище. Приносит 70 кредитов за завершённую волну. Проценты, страхование и облигации.',
  attack, effects:[income('bank-vault-yield',70)], abilities:[], visual:visual('base','#79d7ed','breathe',0.2),
  paths:[
   {id:'bank-compound', name:'Сложный процент',
    description:'Процент с ограничением дохода за волну и локальные скидки на строительство.', upgrades:[
    upgrade('bank-a1','Накопительный счёт','В конце волны 1,2% от текущих кредитов, максимум 90 сверх базового дохода.',660,1,visual('a1','#6de9ff','pulse',0.27),[interest(0.012,90)]),
    upgrade('bank-a2','Льготный кассовый круг','Скидка 3,5% на покупки соседних построек в радиусе 145; собственные покупки не снижает.',1315,2,visual('a2','#72eaff','rotate',0.33),[discount('bank-rate-desk',0.035,145)]),
    upgrade('bank-a3','Хрустальный депозитарий','Процент 3,2% текущих кредитов, максимум 400 за волну; заменяет предыдущую ставку.',3285,3,visual('a3','#77e5ff','orbit',0.43),[interest(0.032,400)]),
    upgrade('bank-a4','Палата сложного капитала','Процент 5,5%, максимум 1050 за волну; скидка 7,5% в радиусе 165.',7875,4,visual('a4','#88edff','orbit',0.6),[interest(0.055,1050),discount('bank-rate-desk',0.075,165)]),
    upgrade('bank-a5','Спираль вечного резерва','Процент 8,5%, максимум 2250 за волну, +475 независимых кредитов; скидка 12% в радиусе 185.',19690,5,visual('a5','#b2ffff','orbit',1,1.07),[interest(0.085,2250),income('bank-maturity',475),discount('bank-rate-desk',0.12,185)]),
   ]},
   {id:'bank-insurance',name:'Страхование',
    description:'Регулярный страховой резерв и возмещение ограниченного числа потерянных жизней.',upgrades:[
    upgrade('bank-b1','Страховой полис','До 1 восстановленной жизни за волну, не выше максимума; не действует при лимите 1 жизнь.',625,1,visual('b1','#83e8a5','pulse',0.3),[barrier(1)]),
    upgrade('bank-b2','Премиальный резерв','Дополнительный гарантированный доход 110 кредитов в конце волны.',1250,2,visual('b2','#8deb9e','breathe',0.35),[income('bank-policy-premium',110)]),
    upgrade('bank-b3','Зелёная печать','Восстановление до 3 жизней за волну; страховой доход 340 кредитов за волну.',3125,3,visual('b3','#b0f9b1','pulse',0.5),[barrier(3),income('bank-policy-premium',340)]),
    upgrade('bank-b4','Несгораемые гарантии','Восстановление до 6 жизней за волну; страховой доход 720 кредитов за волну.',7500,4,visual('b4','#a5eeb2','pulse',0.69),[barrier(6),income('bank-policy-premium',720)]),
    upgrade('bank-b5','Четырёхстворчатый ковчег','Восстановление до 12 жизней за волну; доход 1400 за волну; скидка 9% в радиусе 190.',18750,5,visual('b5','#c3ffbb','pulse',1,1.07),[barrier(12),income('bank-policy-premium',1400),discount('bank-policy-desk',0.09,190)]),
   ]},
   {id:'bank-bonds',name:'Облигации',
    description:'Купонный доход и вручную активируемые выплаты с перезарядкой в игровом времени.',upgrades:[
    upgrade('bank-c1','Купонная книжка','Дополнительные 45 кредитов в конце каждой завершённой волны.',595,1,visual('c1','#ffd18d','pulse',0.26),[income('bank-coupon',45)]),
    upgrade('bank-c2','Окно погашения','Активная выплата 160 кредитов; перезарядка 200 секунд.',1190,2,visual('c2','#ffce88','rotate',0.36),[],[bond(160,200)]),
    upgrade('bank-c3','Зал ценных бумаг','Активная выплата 740 кредитов каждые 200 секунд вместо предыдущей.',2970,3,visual('c3','#fbc778','orbit',0.5),[],[bond(740,200)]),
    upgrade('bank-c4','Биржевой механизм','Активная выплата 1900 кредитов каждые 240 секунд; купоны 160 за волну.',7125,4,visual('c4','#ffd38b','rotate',0.7),[income('bank-coupon',160)],[bond(1900,240)]),
    upgrade('bank-c5','Кристаллическая биржа','Активная выплата 5500 кредитов каждые 270 секунд, купоны 400 за волну; аура темпа 8% в радиусе 160.',17815,5,visual('c5','#ffe9b0','rotate',1,1.07),[income('bank-coupon',400),speed(0.08,160)],[bond(5500,270)]),
   ]},
  ],
 };
 return structuredClone(definition);
}
