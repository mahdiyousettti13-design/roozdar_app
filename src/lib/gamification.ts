import {
  AppIconName,
  BOSS_CATALOG,
  BossDef,
  BossFightState,
  BossMechanicId,
  CharacterClassId,
  CoinTransaction,
  CoinTransactionCategory,
  CoinTransactionStatus,
  DayRecord,
  GamificationState,
  InstantHabit,
  MentalResistance,
  MoodLevel,
  PendingAchievementReward,
  RewardConfig,
  RoutineItem,
  SingleBossProgress,
  StreakFreezeState,
  TaskDifficulty,
  TaskItem,
  createDefaultBossProgressMap,
  createDefaultBossState,
} from '../types';
import {
  dateKeyToJalaliKey,
  diffDateKeysInDays,
  formatMiniPersianDate,
  getJalaliMonthKey,
  getPersianWeekKey,
  getPersianWeekdayIndex,
  getTodayDateKey,
  shiftDateKey,
} from './jalali';
import {computeDayProgress, hasReflectionContent} from './stats';

// --- 50-Level Cumulative XP Progression & Auto-Unlocked Titles (5 Stages) ---

export interface LevelStageDef {
  id: 1 | 2 | 3 | 4 | 5;
  name: string;
  label: string;
  minLevel: number;
  maxLevel: number;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

export const LEVEL_STAGES: LevelStageDef[] = [
  {
    id: 1,
    name: 'ورود به میدان',
    label: 'مرحله اول: ورود به میدان',
    minLevel: 1,
    maxLevel: 10,
    rarity: 'common',
  },
  {
    id: 2,
    name: 'مجاهدان',
    label: 'مرحله دوم: مجاهدان',
    minLevel: 11,
    maxLevel: 20,
    rarity: 'rare',
  },
  {
    id: 3,
    name: 'فرماندهان میدانی',
    label: 'مرحله سوم: فرماندهان میدانی',
    minLevel: 21,
    maxLevel: 30,
    rarity: 'epic',
  },
  {
    id: 4,
    name: 'فرماندهان ارشد',
    label: 'مرحله چهارم: فرماندهان ارشد',
    minLevel: 31,
    maxLevel: 40,
    rarity: 'legendary',
  },
  {
    id: 5,
    name: 'اسطوره‌ها',
    label: 'مرحله پنجم: اسطوره‌ها',
    minLevel: 41,
    maxLevel: 50,
    rarity: 'legendary',
  },
];

export interface LevelDef {
  level: number;
  titleId: string;
  title: string;
  minXp: number;
  stageId: 1 | 2 | 3 | 4 | 5;
  stageName: string;
}

const RAW_LEVEL_50_DATA: Array<[number, string, number, 1 | 2 | 3 | 4 | 5]> = [
  // مرحله اول: ورود به میدان (شروع از ۲۰۰ XP با فاصله‌های متعادل)
  [1, 'تازه‌وارد', 0, 1],
  [2, 'رفیق', 200, 1],
  [3, 'برادر', 500, 1],
  [4, 'هم‌سنگر', 900, 1],
  [5, 'سرباز وطن', 1400, 1],
  [6, 'دیده‌بان', 2050, 1],
  [7, 'سنگرساز', 2850, 1],
  [8, 'بسیجی', 3800, 1],
  [9, 'رزم‌آموز', 4950, 1],
  [10, 'رزمنده', 6300, 1],
  // مرحله دوم: مجاهدان (فاصله رشد پلکانی)
  [11, 'مجاهد', 7900, 2],
  [12, 'مرزبان', 9800, 2],
  [13, 'پاسدار', 12000, 2],
  [14, 'فدایی', 14600, 2],
  [15, 'حاجی', 17600, 2],
  [16, 'مشتی', 21100, 2],
  [17, 'یار مقاومت', 25200, 2],
  [18, 'دیده‌بان ارشد', 29900, 2],
  [19, 'نگهبان حرم', 35300, 2],
  [20, 'خط‌شکن', 41500, 2],
  // مرحله سوم: فرماندهان میدانی (شروع تصاعدی سنگین)
  [21, 'علمدار', 48600, 3],
  [22, 'مرد میدان', 56700, 3],
  [23, 'تکاور', 66000, 3],
  [24, 'فرمانده دسته', 76600, 3],
  [25, 'مالک', 88700, 3],
  [26, 'عمار', 102500, 3],
  [27, 'ذوالفقار', 118200, 3],
  [28, 'فرمانده گروهان', 136000, 3],
  [29, 'فرمانده گردان', 156200, 3],
  [30, 'سردار', 179000, 3],
  // مرحله چهارم: فرماندهان ارشد (رشد تصاعدی)
  [31, 'سردار میدان', 204800, 4],
  [32, 'فرمانده عملیات', 234000, 4],
  [33, 'استراتژیست', 267000, 4],
  [34, 'فرمانده ارشد', 304300, 4],
  [35, 'علمدار مقاومت', 346400, 4],
  [36, 'پیشکسوت مقاومت', 394000, 4],
  [37, 'سردار حماسه', 447800, 4],
  [38, 'فرمانده کل', 508600, 4],
  [39, 'اسطوره میدان', 577300, 4],
  [40, 'امیر مقاومت', 655000, 4],
  // مرحله پنجم: اسطوره‌ها (قله‌های بلندمدت)
  [41, 'رهرو حاج‌قاسم', 742800, 5],
  [42, 'هم‌پیمان ابومهدی', 842000, 5],
  [43, 'وارث حماسه', 954000, 5],
  [44, 'نگهبان پرچم', 1080000, 5],
  [45, 'مرد روزهای سخت', 1222000, 5],
  [46, 'فاتح‌الفتوح', 1382000, 5],
  [47, 'اسطوره مقاومت', 1562000, 5],
  [48, 'فرمانده افسانه‌ای', 1765000, 5],
  [49, 'علمدار جاودان', 1995000, 5],
  [50, 'افسانه جاودان', 2255000, 5],
];

export const LEVEL_50_CATALOG: LevelDef[] = RAW_LEVEL_50_DATA.map(
  ([level, title, minXp, stageId]) => ({
    level,
    titleId: `lvl_title_${level}`,
    title,
    minXp,
    stageId,
    stageName: LEVEL_STAGES[stageId - 1].name,
  })
);

export function xpNeededForSkillLevel(level: number): number {
  const safeLevel = Number.isFinite(level) ? Math.max(0, Math.floor(level)) : 0;
  return Math.max(1, Math.round(60 * Math.pow(safeLevel + 1, 1.16)));
}

export interface LevelProgressInfo {
  level: number;
  title: string;
  titleId: string;
  minXpForCurrentLevel: number;
  nextLevel: number | null;
  nextLevelTitle: string | null;
  nextLevelTotalXp: number | null;
  xpToNextLevel: number;
  currentXpInLevel: number;
  xpNeededForNext: number;
  percent: number;
  totalXp: number;
  isMaxLevel: boolean;
  stage: LevelStageDef;
  stageIndex: number;
  totalStages: number;
}

const LEVEL_50_MIN_XP = LEVEL_50_CATALOG[LEVEL_50_CATALOG.length - 1].minXp;

function xpStepAfterLevel(level: number): number {
  const extra = Math.max(0, level - 50);
  return 285000 + extra * 25000;
}

function getEndlessTitleForLevel(level: number): string {
  if (level <= 50) return LEVEL_50_CATALOG[Math.max(0, level - 1)]?.title ?? 'افسانه جاودان';
  if (level <= 60) return 'فاتح بی‌نهایت';
  if (level <= 75) return 'سردار جاودانه';
  if (level <= 100) return 'اسطوره فرامرزی';
  return 'قله بی‌انتها';
}

export function getOverallLevelInfo(rawXp: number): LevelProgressInfo {
  const totalXp = Number.isFinite(rawXp) ? Math.max(0, Math.round(rawXp)) : 0;

  if (totalXp >= LEVEL_50_MIN_XP) {
    let lv = 50;
    let lvStartXp = LEVEL_50_MIN_XP;
    let step = xpStepAfterLevel(lv);

    while (totalXp >= lvStartXp + step) {
      lvStartXp += step;
      lv += 1;
      step = xpStepAfterLevel(lv);
    }

    const nextLevel = lv + 1;
    const nextLevelTotalXp = lvStartXp + step;
    const gainedInLevel = Math.max(0, totalXp - lvStartXp);
    const xpToNextLevel = Math.max(0, nextLevelTotalXp - totalXp);
    const stage = LEVEL_STAGES[LEVEL_STAGES.length - 1];

    return {
      level: lv,
      title: getEndlessTitleForLevel(lv),
      titleId: 'lvl_title_50',
      minXpForCurrentLevel: lvStartXp,
      nextLevel,
      nextLevelTitle: getEndlessTitleForLevel(nextLevel),
      nextLevelTotalXp,
      xpToNextLevel,
      currentXpInLevel: gainedInLevel,
      xpNeededForNext: step,
      percent: Math.min(100, Math.max(0, Math.round((gainedInLevel / step) * 100))),
      totalXp,
      isMaxLevel: false,
      stage,
      stageIndex: stage.id,
      totalStages: LEVEL_STAGES.length,
    };
  }

  let currentIdx = 0;
  for (let i = 0; i < LEVEL_50_CATALOG.length; i++) {
    if (totalXp >= LEVEL_50_CATALOG[i].minXp) {
      currentIdx = i;
    } else {
      break;
    }
  }

  const current = LEVEL_50_CATALOG[currentIdx];
  const next =
    currentIdx + 1 < LEVEL_50_CATALOG.length ? LEVEL_50_CATALOG[currentIdx + 1] : null;
  const stage = LEVEL_STAGES[current.stageId - 1];

  const targetNextLevel = next ? next.level : 51;
  const targetNextTitle = next ? next.title : getEndlessTitleForLevel(51);
  const targetNextMinXp = next ? next.minXp : LEVEL_50_MIN_XP + xpStepAfterLevel(50);

  const span = Math.max(1, targetNextMinXp - current.minXp);
  const gainedInLevel = Math.max(0, totalXp - current.minXp);
  const xpToNextLevel = Math.max(0, targetNextMinXp - totalXp);

  return {
    level: current.level,
    title: current.title,
    titleId: current.titleId,
    minXpForCurrentLevel: current.minXp,
    nextLevel: targetNextLevel,
    nextLevelTitle: targetNextTitle,
    nextLevelTotalXp: targetNextMinXp,
    xpToNextLevel,
    currentXpInLevel: gainedInLevel,
    xpNeededForNext: span,
    percent: Math.min(100, Math.max(0, Math.round((gainedInLevel / span) * 100))),
    totalXp,
    isMaxLevel: false,
    stage,
    stageIndex: stage.id,
    totalStages: LEVEL_STAGES.length,
  };
}

export function getUnlockedLevelTitles(rawXp: number): LevelDef[] {
  const totalXp = Number.isFinite(rawXp) ? Math.max(0, Math.round(rawXp)) : 0;
  return LEVEL_50_CATALOG.filter((l) => totalXp >= l.minXp);
}

export function resolveEquippedLevelDef(equippedTitleId: unknown, rawXp: number): LevelDef {
  const info = getOverallLevelInfo(rawXp);
  if (typeof equippedTitleId === 'string') {
    const found = LEVEL_50_CATALOG.find((l) => l.titleId === equippedTitleId);
    if (found && info.totalXp >= found.minXp) {
      return found;
    }
  }
  return LEVEL_50_CATALOG[Math.min(info.level - 1, LEVEL_50_CATALOG.length - 1)] ?? LEVEL_50_CATALOG[0];
}

export function getSkillLevelInfo(rawXp: number): {
  level: number;
  currentXpInLevel: number;
  xpNeededForNext: number;
  percent: number;
} {
  const totalXp = Number.isFinite(rawXp) ? Math.max(0, Math.round(rawXp)) : 0;
  let level = 0;
  let remaining = totalXp;

  while (true) {
    const needed = xpNeededForSkillLevel(level);
    if (remaining < needed) {
      return {
        level,
        currentXpInLevel: remaining,
        xpNeededForNext: needed,
        percent: needed > 0 ? Math.min(100, Math.round((remaining / needed) * 100)) : 0,
      };
    }
    remaining -= needed;
    level += 1;
    if (level > 10000) break;
  }

  return {level, currentXpInLevel: 0, xpNeededForNext: xpNeededForSkillLevel(level), percent: 100};
}

// --- Fixed Balanced Anti-Cheat Economy ---

export const FIXED_ECONOMY = {
  easyXp: 10,
  easyCoins: 5,
  mediumXp: 20,
  mediumCoins: 12,
  hardXp: 35,
  hardCoins: 25,
  resistanceMediumMultiplier: 1.3,
  resistanceHighMultiplier: 1.6,
  routineXp: 10,
  routineCoins: 6,
  reflectionXp: 25,
  reflectionCoins: 15,
  focusTomatoXp: 20,
  focusTomatoCoins: 15,
  perfectDayMinTasks: 3,
  perfectDayBonusXp: 30,
  perfectDayBonusCoins: 25,
  perfectDayBossDamage: 120,
  reflectionPerItemBossDamage: 10,
  focusBossDamagePerMinute: 2,
} as const;

export function calculateFocusDirectCoins(durationMinutes: number): number {
  const safeMins = Number.isFinite(durationMinutes) ? Math.max(1, Math.round(durationMinutes)) : 1;
  return safeMins;
}

export function calculateFocusBossDamage(durationMinutes: number): number {
  const safeMins = Number.isFinite(durationMinutes) ? Math.max(1, Math.round(durationMinutes)) : 1;
  return Math.max(4, Math.round(safeMins * FIXED_ECONOMY.focusBossDamagePerMinute));
}

export function calculateTaskReward(
  difficulty: TaskDifficulty = 'medium',
  resistance: MentalResistance = 'none',
  _config?: RewardConfig
): {xp: number; coins: number; baseXp: number; baseCoins: number; bonusMultiplier: number} {
  let baseXp: number = FIXED_ECONOMY.mediumXp;
  let baseCoins: number = FIXED_ECONOMY.mediumCoins;

  if (difficulty === 'easy') {
    baseXp = FIXED_ECONOMY.easyXp;
    baseCoins = FIXED_ECONOMY.easyCoins;
  } else if (difficulty === 'hard') {
    baseXp = FIXED_ECONOMY.hardXp;
    baseCoins = FIXED_ECONOMY.hardCoins;
  }

  let bonusMultiplier = 1;
  if (resistance === 'medium') {
    bonusMultiplier = FIXED_ECONOMY.resistanceMediumMultiplier;
  } else if (resistance === 'high') {
    bonusMultiplier = FIXED_ECONOMY.resistanceHighMultiplier;
  }

  return {
    xp: Math.round(baseXp * bonusMultiplier),
    coins: Math.round(baseCoins * bonusMultiplier),
    baseXp,
    baseCoins,
    bonusMultiplier,
  };
}

export function calculateRoutineReward(
  resistance: MentalResistance = 'none'
): {xp: number; coins: number} {
  const mult =
    resistance === 'high'
      ? FIXED_ECONOMY.resistanceHighMultiplier
      : resistance === 'medium'
      ? FIXED_ECONOMY.resistanceMediumMultiplier
      : 1;
  return {
    xp: Math.round(FIXED_ECONOMY.routineXp * mult),
    coins: Math.round(FIXED_ECONOMY.routineCoins * mult),
  };
}

// --- V4 Advanced RPG Mechanics: Task Temperature / Mental Monster / Anti-Abuse, Routine XP Decay, Crit, Perfect Day Buff, Boss Damage, Habits & Protected Streaks ---

export type TaskDelayStage = 'normal' | 'warm' | 'monster' | 'stale';

export interface TaskDelayInfo {
  delayDays: number;
  stage: TaskDelayStage;
  multiplier: number;
  label: string;
  shortLabel: string;
  color: string;
  bg: string;
}

export function getTaskDelayInfo(task: TaskItem, todayKey: string): TaskDelayInfo {
  const originDiff =
    task.originDateKey && /^\d{4}-\d{2}-\d{2}$/.test(task.originDateKey)
      ? Math.max(0, diffDateKeysInDays(task.originDateKey, todayKey))
      : 0;
  const postpone = typeof task.postponeCount === 'number' && task.postponeCount > 0 ? task.postponeCount : 0;
  const delayDays = Math.max(originDiff, postpone, task.carriedOverFrom ? 1 : 0);

  if (delayDays >= 7) {
    return {
      delayDays,
      stage: 'stale',
      multiplier: 0.5,
      label: `فرسوده (${delayDays} روز تاخیر · ۰.۵×)`,
      shortLabel: 'فرسوده ۰.۵×',
      color: '#e11d48',
      bg: 'rgba(225, 29, 72, 0.14)',
    };
  }
  if (delayDays >= 4) {
    return {
      delayDays,
      stage: 'monster',
      multiplier: 1.5,
      label: `هیولای ذهنی (${delayDays} روز · ۱.۵×)`,
      shortLabel: 'هیولای ذهنی ۱.۵×',
      color: '#ef4444',
      bg: 'rgba(239, 68, 68, 0.16)',
    };
  }
  if (delayDays >= 1) {
    return {
      delayDays,
      stage: 'warm',
      multiplier: 1.25,
      label: `تاخیر ${delayDays} روزه (۱.۲۵×)`,
      shortLabel: `${delayDays} روز تاخیر`,
      color: '#f97316',
      bg: 'rgba(249, 115, 22, 0.15)',
    };
  }
  return {
    delayDays: 0,
    stage: 'normal',
    multiplier: 1,
    label: '',
    shortLabel: '',
    color: '#eab308',
    bg: 'rgba(234, 179, 8, 0.12)',
  };
}

export function normalizeStreakFreezeState(
  raw: StreakFreezeState | undefined,
  todayKey: string
): StreakFreezeState {
  const currentMonthKey = getJalaliMonthKey(todayKey);
  if (!raw || raw.monthKey !== currentMonthKey) {
    return {
      enabled: false,
      monthKey: currentMonthKey,
      usedDates: [],
      monthlyQuota: 3,
    };
  }
  return {
    enabled: Boolean(raw.enabled),
    monthKey: currentMonthKey,
    usedDates: Array.isArray(raw.usedDates) ? Array.from(new Set(raw.usedDates)) : [],
    monthlyQuota: 3,
  };
}

export function getDayProtectionStatus(
  dateKey: string,
  weeklyOffDays: number[] = [],
  freeze?: StreakFreezeState
): {isProtected: boolean; reason: 'off_day' | 'freeze' | null} {
  const weekday = getPersianWeekdayIndex(dateKey);
  if (weeklyOffDays.includes(weekday)) {
    return {isProtected: true, reason: 'off_day'};
  }
  if (freeze && freeze.usedDates.includes(dateKey)) {
    return {isProtected: true, reason: 'freeze'};
  }
  return {isProtected: false, reason: null};
}

export function rollCriticalHit(_characterClass: CharacterClassId = 'warrior'): boolean {
  return Math.random() < 0.1;
}

export function calculateEnhancedTaskReward(
  task: TaskItem,
  todayKey: string,
  options: {
    characterClass?: CharacterClassId;
    isPerfectDayBuff: boolean;
    allowCrit?: boolean;
  }
): {
  xp: number;
  coins: number;
  isCrit: boolean;
  delayInfo: TaskDelayInfo;
  guardianMonsterBonus: boolean;
} {
  const base = calculateTaskReward(task.difficulty ?? 'medium', task.resistance ?? 'none');
  const delayInfo = getTaskDelayInfo(task, todayKey);
  const guardianMonsterBonus = false;

  const stageMult = Number.isFinite(delayInfo.multiplier) ? delayInfo.multiplier : 1;
  let xpMult = stageMult;
  let coinMult = stageMult;

  if (options.isPerfectDayBuff) {
    xpMult *= 1.2;
    coinMult *= 1.2;
  }

  const isCrit = options.allowCrit ? rollCriticalHit(options.characterClass) : false;
  if (isCrit) {
    xpMult *= 2;
    coinMult *= 2;
  }

  const rawXp = Math.round(base.xp * xpMult);
  const rawCoins = Math.round(base.coins * coinMult);

  return {
    xp: Number.isFinite(rawXp) ? Math.max(1, rawXp) : base.xp,
    coins: Number.isFinite(rawCoins) ? Math.max(1, rawCoins) : base.coins,
    isCrit,
    delayInfo,
    guardianMonsterBonus,
  };
}

export function computeRoutineStreak(
  routine: RoutineItem,
  days: Record<string, DayRecord>,
  todayKey: string,
  weeklyOffDays: number[] = [],
  freezeDates: string[] = []
): number {
  const freezeSet = new Set(freezeDates);
  const isScheduledOn = (dk: string): boolean => {
    if (routine.frequency === 'daily') return true;
    return routine.daysOfWeek.includes(getPersianWeekdayIndex(dk));
  };
  const isDoneOn = (dk: string): boolean => Boolean(days[dk]?.routineCompletions?.[routine.id]);

  let streak = 0;
  let cursor = isDoneOn(todayKey) ? todayKey : shiftDateKey(todayKey, -1);

  for (let i = 0; i < 365; i++) {
    if (!isScheduledOn(cursor)) {
      cursor = shiftDateKey(cursor, -1);
      continue;
    }
    if (isDoneOn(cursor)) {
      streak += 1;
      cursor = shiftDateKey(cursor, -1);
      continue;
    }
    const weekday = getPersianWeekdayIndex(cursor);
    if (weeklyOffDays.includes(weekday) || freezeSet.has(cursor)) {
      // Protected day preserves streak without adding to count
      cursor = shiftDateKey(cursor, -1);
      continue;
    }
    break;
  }
  return streak;
}

export interface RoutineDecayInfo {
  xp: number;
  coins: number;
  streak: number;
  decayPercent: number; // 100 down to 40 floor
  coinBonusPercent: number; // 0 up to 25
  tierColor: string;
  tierLabel: string;
}

export function calculateRoutineRewardWithDecay(
  routine: RoutineItem,
  streak: number,
  options: {
    characterClass: CharacterClassId;
    isPerfectDayBuff: boolean;
  }
): RoutineDecayInfo {
  const base = calculateRoutineReward(routine.resistance ?? 'none');

  let decayFactor = 1;
  let tierColor = 'var(--accent)';
  let tierLabel = 'در حال شکل‌گیری';
  if (streak >= 30) {
    decayFactor = 0.4;
    tierColor = '#0284c7'; // solid sky/blue consolidated habit
    tierLabel = 'تثبیت‌شده';
  } else if (streak >= 21) {
    decayFactor = 0.55;
    tierColor = '#0ea5e9';
    tierLabel = 'ریشه‌دار';
  } else if (streak >= 12) {
    decayFactor = 0.7;
    tierColor = '#10b981';
    tierLabel = 'پایدار';
  } else if (streak >= 5) {
    decayFactor = 0.85;
    tierColor = '#22c55e';
    tierLabel = 'رو به تثبیت';
  }

  const coinBonusFactor = 1 + Math.min(0.25, Math.floor(streak / 2) * 0.02);
  let xpMult = decayFactor;
  let coinMult = coinBonusFactor;

  if (options.isPerfectDayBuff) {
    xpMult *= 1.2;
    coinMult *= 1.2;
  }

  const rawXp = Math.round(base.xp * xpMult);
  const rawCoins = Math.round(base.coins * coinMult);

  return {
    xp: Number.isFinite(rawXp) ? Math.max(4, rawXp) : 4,
    coins: Number.isFinite(rawCoins) ? Math.max(3, rawCoins) : 3,
    streak,
    decayPercent: Math.round(decayFactor * 100),
    coinBonusPercent: Math.round((coinBonusFactor - 1) * 100),
    tierColor,
    tierLabel,
  };
}

export function calculateHabitActionReward(
  habit: InstantHabit,
  direction: 'pos' | 'neg',
  options: {
    characterClass?: CharacterClassId;
    isPerfectDayBuff: boolean;
  }
): {
  xp: number;
  coins: number;
  isCrit: boolean;
  bossDamage: number;
  bossHeal: number;
  shieldPenalty: number;
} {
  if (direction === 'neg') {
    const bossHeal = habit.difficulty === 'hard' ? 40 : habit.difficulty === 'medium' ? 25 : 15;
    return {
      xp: 0,
      coins: 0,
      isCrit: false,
      bossDamage: 0,
      bossHeal,
      shieldPenalty: bossHeal,
    };
  }

  const baseXp = habit.difficulty === 'hard' ? 16 : habit.difficulty === 'medium' ? 10 : 6;
  const baseCoins = habit.difficulty === 'hard' ? 3 : habit.difficulty === 'medium' ? 2 : 1;

  let xpMult = 1;
  let coinMult = 1;
  if (options.isPerfectDayBuff) {
    xpMult *= 1.2;
    coinMult *= 1.2;
  }

  const isCrit = rollCriticalHit(options.characterClass);
  if (isCrit) {
    xpMult *= 2;
    coinMult *= 2;
  }

  const bossDamage = calculateBossDamage(habit.difficulty, isCrit, options.characterClass, 'habit');
  const rawXp = Math.round(baseXp * xpMult);
  const rawCoins = Math.round(baseCoins * coinMult);

  return {
    xp: Number.isFinite(rawXp) ? Math.max(1, rawXp) : baseXp,
    coins: Number.isFinite(rawCoins) ? Math.max(1, rawCoins) : baseCoins,
    isCrit,
    bossDamage,
    bossHeal: 0,
    shieldPenalty: 0,
  };
}

export function calculateBossDamage(
  difficulty: TaskDifficulty = 'medium',
  isCrit = false,
  _characterClass: CharacterClassId = 'warrior',
  source: 'task' | 'routine' | 'habit' | 'focus' = 'task'
): number {
  let base = 20;
  if (source === 'task') {
    base = difficulty === 'hard' ? 55 : difficulty === 'medium' ? 35 : 20;
  } else if (source === 'routine') {
    base = 18;
  } else if (source === 'habit') {
    base = difficulty === 'hard' ? 40 : difficulty === 'medium' ? 25 : 15;
  } else if (source === 'focus') {
    base = 30;
  }
  if (isCrit) {
    base *= 2;
  }
  return base;
}

export function getBossForMechanic(mechanicId: BossMechanicId): BossDef {
  return BOSS_CATALOG.find((b) => b.mechanicId === mechanicId) ?? BOSS_CATALOG[0];
}

export function getScaledBossStats(
  bossDef: BossDef,
  level: number
): {maxHp: number; xpReward: number; coinReward: number} {
  const safeLevel = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  return {
    maxHp: Math.round(bossDef.maxHp * Math.pow(1.35, safeLevel - 1)),
    xpReward: Math.round(bossDef.xpReward * Math.pow(1.25, safeLevel - 1)),
    coinReward: Math.round(bossDef.coinReward * Math.pow(1.25, safeLevel - 1)),
  };
}

export function normalizeBossProgress(
  bossState?: Partial<BossFightState>
): Record<string, SingleBossProgress> {
  const defaults = createDefaultBossProgressMap();
  if (!bossState || typeof bossState !== 'object') {
    return defaults;
  }

  const rawProgress =
    bossState.bossProgress && typeof bossState.bossProgress === 'object'
      ? bossState.bossProgress
      : null;

  const historyCounts: Record<string, number> = {};
  if (Array.isArray(bossState.defeatedHistory)) {
    for (const h of bossState.defeatedHistory) {
      if (h && typeof h.bossId === 'string') {
        historyCounts[h.bossId] = (historyCounts[h.bossId] ?? 0) + 1;
      }
    }
  }
  const defeatedSet = new Set(
    Array.isArray(bossState.defeatedBossIds) ? bossState.defeatedBossIds : []
  );

  const out: Record<string, SingleBossProgress> = {};

  for (const bossDef of BOSS_CATALOG) {
    const existing = rawProgress?.[bossDef.id];
    if (existing && typeof existing === 'object') {
      const level =
        typeof existing.level === 'number' && Number.isFinite(existing.level)
          ? Math.max(1, Math.floor(existing.level))
          : 1;
      const stats = getScaledBossStats(bossDef, level);
      const maxHp =
        typeof existing.maxHp === 'number' && Number.isFinite(existing.maxHp) && existing.maxHp > 0
          ? Math.round(existing.maxHp)
          : stats.maxHp;
      const currentHp =
        typeof existing.currentHp === 'number' && Number.isFinite(existing.currentHp)
          ? Math.max(1, Math.min(maxHp, Math.round(existing.currentHp)))
          : maxHp;
      const defeatedCount =
        typeof existing.defeatedCount === 'number' && Number.isFinite(existing.defeatedCount)
          ? Math.max(0, Math.floor(existing.defeatedCount))
          : Math.max(historyCounts[bossDef.id] ?? 0, level - 1);
      const totalDamageDealt =
        typeof existing.totalDamageDealt === 'number' && Number.isFinite(existing.totalDamageDealt)
          ? Math.max(0, Math.round(existing.totalDamageDealt))
          : 0;
      out[bossDef.id] = {
        level,
        currentHp,
        maxHp,
        defeatedCount,
        totalDamageDealt,
      };
    } else {
      // Legacy migration: preserve prior defeats & partial HP damage on this boss
      const priorDefeats = Math.max(
        historyCounts[bossDef.id] ?? 0,
        defeatedSet.has(bossDef.id) ? 1 : 0
      );
      const level = 1 + priorDefeats;
      const stats = getScaledBossStats(bossDef, level);
      let legacyDamage = 0;
      if (bossState.activeBossId === bossDef.id && typeof bossState.currentHp === 'number') {
        const refMax =
          typeof bossState.maxHp === 'number' && bossState.maxHp > 0
            ? bossState.maxHp
            : bossDef.maxHp;
        legacyDamage = Math.max(0, Math.round(refMax - bossState.currentHp));
      } else if (
        bossState.savedBossHp &&
        typeof bossState.savedBossHp[bossDef.id] === 'number' &&
        bossState.savedBossHp[bossDef.id] > 0
      ) {
        legacyDamage = Math.max(0, Math.round(bossDef.maxHp - bossState.savedBossHp[bossDef.id]));
      }
      out[bossDef.id] = {
        level,
        currentHp: Math.max(1, Math.min(stats.maxHp, stats.maxHp - legacyDamage)),
        maxHp: stats.maxHp,
        defeatedCount: priorDefeats,
        totalDamageDealt: legacyDamage,
      };
    }
  }

  return out;
}

export interface BossDefeatEvent {
  bossDef: BossDef;
  defeatedLevel: number;
  xpReward: number;
  coinReward: number;
  newLevel: number;
}

export function applyDamageToBossByMechanic(
  bossState: BossFightState | undefined,
  mechanicId: BossMechanicId,
  rawDamage: number,
  todayKey: string
): {
  nextBossState: BossFightState;
  bossDef: BossDef;
  damageApplied: number;
  defeats: BossDefeatEvent[];
} {
  const safe = bossState ?? createDefaultBossState();
  const bossDef = getBossForMechanic(mechanicId);
  const progressMap = normalizeBossProgress(safe);
  const dmg = Number.isFinite(rawDamage) ? Math.max(0, Math.round(rawDamage)) : 0;

  if (dmg <= 0) {
    return {
      nextBossState: {...safe, bossProgress: progressMap},
      bossDef,
      damageApplied: 0,
      defeats: [],
    };
  }

  const prevProg = progressMap[bossDef.id];
  let level = prevProg.level;
  let maxHp = prevProg.maxHp;
  let currentHp = prevProg.currentHp;
  let defeatedCount = prevProg.defeatedCount;
  const totalDamageDealt = prevProg.totalDamageDealt + dmg;

  let remainingDamage = dmg;
  const defeats: BossDefeatEvent[] = [];
  const nextHistory = [...(safe.defeatedHistory ?? [])];
  const nextDefeatedIds = new Set(safe.defeatedBossIds ?? []);

  while (remainingDamage > 0) {
    if (remainingDamage < currentHp) {
      currentHp -= remainingDamage;
      remainingDamage = 0;
    } else {
      remainingDamage -= currentHp;
      const stats = getScaledBossStats(bossDef, level);
      const nextLevel = level + 1;
      defeatedCount += 1;
      defeats.push({
        bossDef,
        defeatedLevel: level,
        xpReward: stats.xpReward,
        coinReward: stats.coinReward,
        newLevel: nextLevel,
      });
      nextDefeatedIds.add(bossDef.id);
      nextHistory.unshift({
        id: `def_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        bossId: bossDef.id,
        title: bossDef.title,
        badgeTitle: bossDef.badgeTitle,
        level,
        defeatedAt: Date.now(),
        jalaliDate: dateKeyToJalaliKey(todayKey),
      });

      level = nextLevel;
      const nextStats = getScaledBossStats(bossDef, nextLevel);
      maxHp = nextStats.maxHp;
      currentHp = nextStats.maxHp;
    }
  }

  const nextProgressMap: Record<string, SingleBossProgress> = {
    ...progressMap,
    [bossDef.id]: {
      level,
      currentHp,
      maxHp,
      defeatedCount,
      totalDamageDealt,
    },
  };

  return {
    nextBossState: {
      ...safe,
      defeatedBossIds: Array.from(nextDefeatedIds),
      defeatedHistory: nextHistory.slice(0, 80),
      totalDamageDealt: (safe.totalDamageDealt ?? 0) + dmg,
      bossProgress: nextProgressMap,
      lockedDefeatedCounts: safe.lockedDefeatedCounts ?? {},
    },
    bossDef,
    damageApplied: dmg,
    defeats,
  };
}

export interface RevertedBossDefeatEvent {
  bossDef: BossDef;
  defeatedLevel: number;
  xpReward: number;
  coinReward: number;
  historyId?: string;
}

export function advanceBossLockedFloor(
  bossState: BossFightState | undefined,
  mechanicIds?: BossMechanicId[]
): BossFightState {
  const safe = bossState ?? createDefaultBossState();
  const progressMap = normalizeBossProgress(safe);
  const nextFloor: Record<string, number> = {...(safe.lockedDefeatedCounts ?? {})};
  for (const b of BOSS_CATALOG) {
    if (mechanicIds && !mechanicIds.includes(b.mechanicId)) continue;
    const prog = progressMap[b.id];
    const currentDefeats = prog ? prog.defeatedCount : 0;
    nextFloor[b.id] = Math.max(nextFloor[b.id] ?? 0, currentDefeats);
  }
  return {
    ...safe,
    bossProgress: progressMap,
    lockedDefeatedCounts: nextFloor,
  };
}

export function restoreHpToBossByMechanic(
  bossState: BossFightState | undefined,
  mechanicId: BossMechanicId,
  rawRestore: number,
  overrideFloorDefeats?: number
): {
  nextBossState: BossFightState;
  bossDef: BossDef;
  restoredAmount: number;
  revertedDefeats: RevertedBossDefeatEvent[];
} {
  const safe = bossState ?? createDefaultBossState();
  const bossDef = getBossForMechanic(mechanicId);
  const progressMap = normalizeBossProgress(safe);
  const restore = Number.isFinite(rawRestore) ? Math.max(0, Math.round(rawRestore)) : 0;

  if (restore <= 0) {
    return {
      nextBossState: {...safe, bossProgress: progressMap},
      bossDef,
      restoredAmount: 0,
      revertedDefeats: [],
    };
  }

  const prevProg = progressMap[bossDef.id];
  const lockedFloor = Math.max(
    0,
    Math.floor(overrideFloorDefeats ?? safe.lockedDefeatedCounts?.[bossDef.id] ?? 0)
  );

  let level = prevProg.level;
  let currentHp = prevProg.currentHp;
  let maxHp = prevProg.maxHp;
  let defeatedCount = prevProg.defeatedCount;
  let remainingRestore = restore;
  let actualRestored = 0;
  const revertedDefeats: RevertedBossDefeatEvent[] = [];
  const nextHistory = [...(safe.defeatedHistory ?? [])];

  while (remainingRestore > 0) {
    const room = Math.max(0, maxHp - currentHp);
    if (remainingRestore <= room) {
      currentHp += remainingRestore;
      actualRestored += remainingRestore;
      remainingRestore = 0;
      break;
    }

    if (defeatedCount <= lockedFloor) {
      currentHp = maxHp;
      actualRestored += room;
      remainingRestore = 0;
      break;
    }

    // Consume room inside current level and step down across defeat boundary
    actualRestored += room;
    remainingRestore -= room;

    const prevLevel = Math.max(1, level - 1);
    const prevStats = getScaledBossStats(bossDef, prevLevel);
    defeatedCount -= 1;

    const histIdx = nextHistory.findIndex(
      (h) =>
        h.bossId === bossDef.id &&
        (h.level === undefined || h.level === prevLevel)
    );
    const fallbackIdx =
      histIdx >= 0 ? histIdx : nextHistory.findIndex((h) => h.bossId === bossDef.id);
    let poppedHistoryId: string | undefined;
    if (fallbackIdx >= 0) {
      poppedHistoryId = nextHistory[fallbackIdx]?.id;
      nextHistory.splice(fallbackIdx, 1);
    }

    revertedDefeats.push({
      bossDef,
      defeatedLevel: prevLevel,
      xpReward: prevStats.xpReward,
      coinReward: prevStats.coinReward,
      historyId: poppedHistoryId,
    });

    level = prevLevel;
    maxHp = prevStats.maxHp;
    // At the exact moment of defeat, HP was 0; remainingRestore restores HP into prevLevel
    currentHp = 0;
  }

  const nextDefeatedIds = new Set(safe.defeatedBossIds ?? []);
  if (defeatedCount <= 0) {
    nextDefeatedIds.delete(bossDef.id);
  }

  const nextProgressMap: Record<string, SingleBossProgress> = {
    ...progressMap,
    [bossDef.id]: {
      level,
      currentHp,
      maxHp,
      defeatedCount,
      totalDamageDealt: Math.max(0, prevProg.totalDamageDealt - actualRestored),
    },
  };

  return {
    nextBossState: {
      ...safe,
      defeatedBossIds: Array.from(nextDefeatedIds),
      defeatedHistory: nextHistory,
      totalDamageDealt: Math.max(0, (safe.totalDamageDealt ?? 0) - actualRestored),
      bossProgress: nextProgressMap,
    },
    bossDef,
    restoredAmount: actualRestored,
    revertedDefeats,
  };
}

export function healBossByMechanic(
  bossState: BossFightState | undefined,
  mechanicId: BossMechanicId,
  rawHeal: number
): {
  nextBossState: BossFightState;
  bossDef: BossDef;
  healedAmount: number;
} {
  const safe = bossState ?? createDefaultBossState();
  const bossDef = getBossForMechanic(mechanicId);
  const progressMap = normalizeBossProgress(safe);
  const heal = Number.isFinite(rawHeal) ? Math.max(0, Math.round(rawHeal)) : 0;

  if (heal <= 0) {
    return {
      nextBossState: {...safe, bossProgress: progressMap},
      bossDef,
      healedAmount: 0,
    };
  }

  const prevProg = progressMap[bossDef.id];
  const nextHp = Math.min(prevProg.maxHp, prevProg.currentHp + heal);
  const actualHealed = Math.max(0, nextHp - prevProg.currentHp);

  const nextProgressMap: Record<string, SingleBossProgress> = {
    ...progressMap,
    [bossDef.id]: {
      ...prevProg,
      currentHp: nextHp,
    },
  };

  return {
    nextBossState: {
      ...safe,
      bossProgress: nextProgressMap,
    },
    bossDef,
    healedAmount: actualHealed,
  };
}

export function undoHealBossByMechanic(
  bossState: BossFightState | undefined,
  mechanicId: BossMechanicId,
  rawAmount: number
): {
  nextBossState: BossFightState;
  bossDef: BossDef;
  removedHeal: number;
} {
  const safe = bossState ?? createDefaultBossState();
  const bossDef = getBossForMechanic(mechanicId);
  const progressMap = normalizeBossProgress(safe);
  const amount = Number.isFinite(rawAmount) ? Math.max(0, Math.round(rawAmount)) : 0;

  if (amount <= 0) {
    return {
      nextBossState: {...safe, bossProgress: progressMap},
      bossDef,
      removedHeal: 0,
    };
  }

  const prevProg = progressMap[bossDef.id];
  const nextHp = Math.max(1, prevProg.currentHp - amount);
  const removedHeal = Math.max(0, prevProg.currentHp - nextHp);

  const nextProgressMap: Record<string, SingleBossProgress> = {
    ...progressMap,
    [bossDef.id]: {
      ...prevProg,
      currentHp: nextHp,
    },
  };

  return {
    nextBossState: {
      ...safe,
      bossProgress: nextProgressMap,
    },
    bossDef,
    removedHeal,
  };
}

export function applyBossDamageToState(
  bossState: BossFightState | undefined,
  damage: number,
  todayKey: string
): {
  nextBossState: BossFightState;
  defeatedBoss: BossDef | null;
} {
  const res = applyDamageToBossByMechanic(bossState, 'tasks', damage, todayKey);
  return {
    nextBossState: res.nextBossState,
    defeatedBoss: res.defeats[0]?.bossDef ?? null,
  };
}

export function applyBossShieldDamage(
  bossState: BossFightState | undefined,
  healAmount: number
): {nextBossState: BossFightState; shieldBroke: boolean} {
  const res = healBossByMechanic(bossState, 'habits', healAmount);
  return {
    nextBossState: res.nextBossState,
    shieldBroke: res.healedAmount > 0,
  };
}

// --- Streaks & Aggregate Analytics ---

export interface StreakSummary {
  taskStreak: number;
  bestTaskStreak: number;
  reflectionStreak: number;
  totalFocusMinutes: number;
  totalCompletedTasks: number;
  perfectDaysCount: number;
  focusSessionsCount: number;
}

export function computeStreaksAndSummary(
  days: Record<string, DayRecord>,
  routines: RoutineItem[],
  includeRoutines: boolean,
  gamification: GamificationState,
  todayKey = getTodayDateKey(),
  options?: {
    weeklyOffDays?: number[];
  }
): StreakSummary {
  const weeklyOffDays = options?.weeklyOffDays ?? [];
  const freezeDates = new Set(gamification.streakFreeze?.usedDates ?? []);

  const dayHasDoneTask = (dk: string): boolean => {
    const rec = days[dk];
    if (!rec) return false;
    const p = computeDayProgress(rec, routines, includeRoutines, dk);
    return p.completedWeight > 0;
  };

  const isDayProtectedForStreak = (dk: string): boolean => {
    const weekday = getPersianWeekdayIndex(dk);
    return weeklyOffDays.includes(weekday) || freezeDates.has(dk);
  };

  let taskStreak = 0;
  let cursor = dayHasDoneTask(todayKey) ? todayKey : shiftDateKey(todayKey, -1);
  let consecutiveProtectedSkip = 0;
  for (let i = 0; i < 3650; i++) {
    if (dayHasDoneTask(cursor)) {
      taskStreak += 1;
      consecutiveProtectedSkip = 0;
      cursor = shiftDateKey(cursor, -1);
    } else if (consecutiveProtectedSkip < 14 && isDayProtectedForStreak(cursor)) {
      consecutiveProtectedSkip += 1;
      cursor = shiftDateKey(cursor, -1);
    } else {
      break;
    }
  }

  // Compute all-time best consecutive task streak (bridging off-days & freeze dates)
  const activeDates = Object.keys(days)
    .filter((dk) => dayHasDoneTask(dk))
    .sort();
  let bestTaskStreak = taskStreak;
  let run = 0;
  let prevDate = '';
  for (const dk of activeDates) {
    if (!prevDate) {
      run = 1;
    } else {
      const gap = diffDateKeysInDays(prevDate, dk);
      if (gap === 1) {
        run += 1;
      } else if (gap > 1 && gap <= 8) {
        // Check if every missed day between prevDate and dk was an off-day or freeze day
        let allBridged = true;
        for (let step = 1; step < gap; step++) {
          const mid = shiftDateKey(prevDate, step);
          if (!weeklyOffDays.includes(getPersianWeekdayIndex(mid)) && !freezeDates.has(mid)) {
            allBridged = false;
            break;
          }
        }
        run = allBridged ? run + 1 : 1;
      } else {
        run = 1;
      }
    }
    if (run > bestTaskStreak) bestTaskStreak = run;
    prevDate = dk;
  }

  // Reflection streak
  const dayHasReflection = (dk: string): boolean => hasReflectionContent(days[dk]);
  let reflectionStreak = 0;
  let rCursor = dayHasReflection(todayKey) ? todayKey : shiftDateKey(todayKey, -1);
  let rSkip = 0;
  for (let i = 0; i < 3650; i++) {
    if (dayHasReflection(rCursor)) {
      reflectionStreak += 1;
      rSkip = 0;
      rCursor = shiftDateKey(rCursor, -1);
    } else if (
      rSkip < 14 &&
      (weeklyOffDays.includes(getPersianWeekdayIndex(rCursor)) || freezeDates.has(rCursor))
    ) {
      rSkip += 1;
      rCursor = shiftDateKey(rCursor, -1);
    } else {
      break;
    }
  }

  // Totals across all recorded days
  let totalCompletedTasks = 0;
  let perfectDaysCount = 0;
  let daysFocusMinutes = 0;

  for (const rec of Object.values(days)) {
    const p = computeDayProgress(rec, routines, includeRoutines, rec.dateKey);
    totalCompletedTasks += p.completed;
    if (p.total > 0 && p.percent === 100) {
      perfectDaysCount += 1;
    }
    daysFocusMinutes += rec.focusMinutes ?? 0;
  }

  const sessionsMinutes = gamification.focusSessions.reduce(
    (sum, s) => sum + (s.durationMinutes || 0),
    0
  );
  const totalFocusMinutes = Math.max(daysFocusMinutes, sessionsMinutes);

  return {
    taskStreak,
    bestTaskStreak,
    reflectionStreak,
    totalFocusMinutes,
    totalCompletedTasks,
    perfectDaysCount,
    focusSessionsCount: gamification.focusSessions.length,
  };
}

// --- Auto Achievements (100 Milestones Across 9 Categories) ---

export type AchievementCategory =
  | 'tasks'
  | 'perfect'
  | 'streaks'
  | 'focus'
  | 'habits'
  | 'reflection'
  | 'goals'
  | 'boss'
  | 'progression';

export const ACHIEVEMENT_CATEGORY_META: Array<{
  id: AchievementCategory;
  label: string;
}> = [
  {id: 'tasks', label: 'کارها و اجرا'},
  {id: 'perfect', label: 'روزهای ۱۰۰٪'},
  {id: 'streaks', label: 'استریک و نظم'},
  {id: 'focus', label: 'تمرکز عمیق'},
  {id: 'habits', label: 'عادت و روتین'},
  {id: 'reflection', label: 'گزارش شبانه'},
  {id: 'goals', label: 'اهداف و مهارت'},
  {id: 'boss', label: 'نبرد و شجاعت'},
  {id: 'progression', label: 'سطح و کلکسیون'},
];

export interface AchievementMetricsSnapshot {
  totalCompletedTasks: number;
  totalSubtasksCompleted: number;
  perfectDaysCount: number;
  taskStreak: number;
  bestTaskStreak: number;
  reflectionStreak: number;
  totalReflections: number;
  totalGratitudeItems: number;
  totalPositiveItems: number;
  totalLessonItems: number;
  greatMoodDays: number;
  totalFocusSessions: number;
  totalFocusMinutes: number;
  tomatoSessionsCount: number;
  totalHabitsCreated: number;
  totalPositiveHabitTaps: number;
  totalRoutinesCreated: number;
  totalRoutineCompletions: number;
  totalGoalsCreated: number;
  completedGoalsCount: number;
  totalSkillsCreated: number;
  maxSkillLevel: number;
  hardTasksCompleted: number;
  highResistanceDoneCount: number;
  urgentImportantDone: number;
  bossDamageDealt: number;
  bossesDefeatedCount: number;
  uniqueBossesDefeatedCount: number;
  overallLevel: number;
  totalXp: number;
  coins: number;
  purchasesCount: number;
  collectiblesOwnedCount: number;
  activeDaysCount: number;
}

const STARTER_COSMETIC_SET = new Set([
  'av_steel_hoodie',
  'fr_none',
  'ti_starter',
  'bn_minimal',
  'ef_classic',
]);

export function buildAchievementMetrics(
  days: Record<string, DayRecord>,
  routines: RoutineItem[],
  includeRoutines: boolean,
  gamification: GamificationState,
  todayKey = getTodayDateKey(),
  weeklyOffDays: number[] = [],
  precomputedSummary?: StreakSummary
): AchievementMetricsSnapshot {
  const summary =
    precomputedSummary ??
    computeStreaksAndSummary(days, routines, includeRoutines, gamification, todayKey, {
      weeklyOffDays,
    });

  let totalSubtasksCompleted = 0;
  let totalReflections = 0;
  let totalGratitudeItems = 0;
  let totalPositiveItems = 0;
  let totalLessonItems = 0;
  let greatMoodDays = 0;
  let totalPositiveHabitTaps = 0;
  let totalRoutineCompletions = 0;
  let hardTasksCompleted = 0;
  let urgentImportantDone = 0;
  let activeDaysCount = 0;

  for (const rec of Object.values(days)) {
    let dayHasActivity = false;

    for (const t of rec.tasks ?? []) {
      if (t.completed) {
        dayHasActivity = true;
        if (t.difficulty === 'hard') hardTasksCompleted += 1;
        if (t.priority === 'urgent_important') urgentImportantDone += 1;
      }
      for (const st of t.subtasks ?? []) {
        if (st.completed) totalSubtasksCompleted += 1;
      }
    }

    for (const done of Object.values(rec.routineCompletions ?? {})) {
      if (done) {
        totalRoutineCompletions += 1;
        dayHasActivity = true;
      }
    }

    for (const hc of Object.values(rec.habitCounts ?? {})) {
      if (hc && hc.pos > 0) {
        totalPositiveHabitTaps += hc.pos;
        dayHasActivity = true;
      }
    }

    if (hasReflectionContent(rec)) {
      totalReflections += 1;
      dayHasActivity = true;
    }
    totalGratitudeItems += rec.reflection?.gratitudeItems?.length ?? 0;
    totalPositiveItems += rec.reflection?.positiveItems?.length ?? 0;
    totalLessonItems += rec.reflection?.lessonItems?.length ?? 0;
    if (rec.reflection?.mood === 5) greatMoodDays += 1;
    if ((rec.focusMinutes ?? 0) > 0) dayHasActivity = true;

    if (dayHasActivity) activeDaysCount += 1;
  }

  let tomatoSessionsCount = 0;
  for (const fs of gamification.focusSessions) {
    if (fs.earnedTomato) tomatoSessionsCount += 1;
  }

  let maxSkillLevel = 0;
  for (const sk of gamification.skills) {
    const lv = getSkillLevelInfo(sk.xp).level;
    if (lv > maxSkillLevel) maxSkillLevel = lv;
  }

  const collectiblesOwnedCount = gamification.profile.ownedIds.filter(
    (id) =>
      !STARTER_COSMETIC_SET.has(id) &&
      !id.startsWith('ti_') &&
      !id.startsWith('lvl_title_')
  ).length;

  const normalizedBossProgress = normalizeBossProgress(gamification.bossState);
  const progressDefeatSum = Object.values(normalizedBossProgress).reduce(
    (sum, p) => sum + (p.defeatedCount || 0),
    0
  );

  return {
    totalCompletedTasks: summary.totalCompletedTasks,
    totalSubtasksCompleted,
    perfectDaysCount: summary.perfectDaysCount,
    taskStreak: summary.taskStreak,
    bestTaskStreak: Math.max(summary.bestTaskStreak, summary.taskStreak),
    reflectionStreak: summary.reflectionStreak,
    totalReflections,
    totalGratitudeItems,
    totalPositiveItems,
    totalLessonItems,
    greatMoodDays,
    totalFocusSessions: summary.focusSessionsCount,
    totalFocusMinutes: summary.totalFocusMinutes,
    tomatoSessionsCount,
    totalHabitsCreated: gamification.habits.length,
    totalPositiveHabitTaps,
    totalRoutinesCreated: routines.length,
    totalRoutineCompletions,
    totalGoalsCreated: gamification.goals.length,
    completedGoalsCount: gamification.goals.filter((g) => g.status === 'completed').length,
    totalSkillsCreated: gamification.skills.length,
    maxSkillLevel,
    hardTasksCompleted,
    highResistanceDoneCount: gamification.highResistanceDoneCount,
    urgentImportantDone,
    bossDamageDealt: gamification.bossState?.totalDamageDealt ?? 0,
    bossesDefeatedCount: Math.max(
      gamification.bossState?.defeatedHistory?.length ?? 0,
      progressDefeatSum
    ),
    uniqueBossesDefeatedCount: gamification.bossState?.defeatedBossIds?.length ?? 0,
    overallLevel: getOverallLevelInfo(gamification.totalXp).level,
    totalXp: gamification.totalXp,
    coins: gamification.coins,
    purchasesCount: gamification.purchases.length,
    collectiblesOwnedCount,
    activeDaysCount,
  };
}

export interface AutoAchievementDef {
  id: string;
  category: AchievementCategory;
  title: string;
  description: string;
  icon: AppIconName;
  xpReward: number;
  coinReward: number;
  getProgress: (metrics: AchievementMetricsSnapshot) => {current: number; target: number};
}

function ach(
  id: string,
  category: AchievementCategory,
  title: string,
  description: string,
  icon: AppIconName,
  xpReward: number,
  coinReward: number,
  target: number,
  pick: (m: AchievementMetricsSnapshot) => number
): AutoAchievementDef {
  return {
    id,
    category,
    title,
    description,
    icon,
    xpReward,
    coinReward,
    getProgress: (m) => ({
      current: Math.min(target, Math.max(0, pick(m))),
      target,
    }),
  };
}

export const AUTO_ACHIEVEMENTS: AutoAchievementDef[] = [
  // === 1. Tasks & Subtasks (14) ===
  ach('ach_tasks_1', 'tasks', 'اولین قدم', 'تکمیل اولین کار یا روتین ثبت‌شده', 'target', 20, 10, 1, (m) => m.totalCompletedTasks),
  ach('ach_tasks_5', 'tasks', 'شروع جدی', 'تکمیل ۵ کار یا روتین', 'target', 35, 18, 5, (m) => m.totalCompletedTasks),
  ach('ach_tasks_10', 'tasks', 'ده گام اول', 'تکمیل ۱۰ کار یا روتین', 'target', 50, 25, 10, (m) => m.totalCompletedTasks),
  ach('ach_tasks_25', 'tasks', '۲۵ گام پیوسته', 'انجام مجموع ۲۵ کار یا روتین ثبت‌شده', 'target', 80, 40, 25, (m) => m.totalCompletedTasks),
  ach('ach_tasks_50', 'tasks', 'پنجاه اقدام موفق', 'تکمیل ۵۰ کار یا روتین', 'flame', 120, 60, 50, (m) => m.totalCompletedTasks),
  ach('ach_tasks_100', 'tasks', 'باشگاه صدتایی', 'رسیدن به ۱۰۰ کار تکمیل‌شده', 'trophy', 200, 100, 100, (m) => m.totalCompletedTasks),
  ach('ach_tasks_150', 'tasks', 'موتور روشن', 'انجام ۱۵۰ کار و روتین در روزدار', 'zap', 260, 130, 150, (m) => m.totalCompletedTasks),
  ach('ach_tasks_250', 'tasks', 'دویست و پنجاه گام', 'تکمیل ۲۵۰ کار یا روتین', 'star', 380, 190, 250, (m) => m.totalCompletedTasks),
  ach('ach_tasks_400', 'tasks', 'چهارصد قدم استوار', 'ثبت ۴۰۰ اقدام انجام‌شده', 'trophy', 540, 270, 400, (m) => m.totalCompletedTasks),
  ach('ach_tasks_600', 'tasks', 'ششصد اقدام ماندگار', 'تکمیل ۶۰۰ کار و روتین', 'trophy', 750, 380, 600, (m) => m.totalCompletedTasks),
  ach('ach_tasks_1000', 'tasks', 'افسانه‌ی هزار کار', 'عبور از مرز ۱٬۰۰۰ کار تکمیل‌شده', 'sparkles', 1200, 600, 1000, (m) => m.totalCompletedTasks),
  ach('ach_subtasks_10', 'tasks', 'ریزبین و دقیق', 'تیک زدن ۱۰ زیرکار (چک‌لیست)', 'book', 40, 20, 10, (m) => m.totalSubtasksCompleted),
  ach('ach_subtasks_50', 'tasks', 'معمار جزئیات', 'تکمیل ۵۰ زیرکار در برنامه‌ها', 'briefcase', 110, 55, 50, (m) => m.totalSubtasksCompleted),
  ach('ach_subtasks_150', 'tasks', 'استاد چک‌لیست', 'تکمیل ۱۵۰ زیرکار خرد‌شده', 'code', 240, 120, 150, (m) => m.totalSubtasksCompleted),

  // === 2. Perfect 100% Days (9) ===
  ach('ach_first_100', 'perfect', 'اولین روز ۱۰۰٪', 'تکمیل ۱۰۰٪ کارهای یک روز برنامه‌ریزی‌شده', 'trophy', 50, 25, 1, (m) => m.perfectDaysCount),
  ach('ach_perfect_3', 'perfect', 'سه‌گانه بی‌نقص', 'ثبت ۳ روز با تکمیل ۱۰۰٪ کارها', 'star', 100, 50, 3, (m) => m.perfectDaysCount),
  ach('ach_perfect_7', 'perfect', 'هفته طلایی ۱۰۰٪', 'ثبت ۷ روز با عملکرد ۱۰۰٪', 'sparkles', 180, 90, 7, (m) => m.perfectDaysCount),
  ach('ach_perfect_14', 'perfect', 'دو هفته تمام‌عیار', 'دستیابی به ۱۴ روز ۱۰۰٪', 'trophy', 300, 150, 14, (m) => m.perfectDaysCount),
  ach('ach_perfect_21', 'perfect', 'بیست و یک روز درخشان', 'ثبت ۲۱ روز بدون کار ناتمام', 'flame', 420, 210, 21, (m) => m.perfectDaysCount),
  ach('ach_perfect_30', 'perfect', 'یک ماه بی‌نقص', 'رسیدن به ۳۰ روز ۱۰۰٪ کامل', 'trophy', 600, 300, 30, (m) => m.perfectDaysCount),
  ach('ach_perfect_50', 'perfect', 'پنجاه روز کمال', 'ثبت ۵۰ روز تمام‌تکمیل', 'star', 900, 450, 50, (m) => m.perfectDaysCount),
  ach('ach_perfect_75', 'perfect', 'هفتاد و پنج روز اسطوره‌ای', 'ثبت ۷۵ روز با درصد ۱۰۰', 'sparkles', 1250, 620, 75, (m) => m.perfectDaysCount),
  ach('ach_perfect_100', 'perfect', 'صد روز صددرصدی', 'ثبت ۱۰۰ روز بی‌نقص در کارنامه', 'trophy', 1800, 900, 100, (m) => m.perfectDaysCount),

  // === 3. Streaks & Consistency (12) ===
  ach('ach_streak_2', 'streaks', 'دو روز پشت سر هم', 'حفظ استریک انجام کار برای ۲ روز پیاپی', 'flame', 30, 15, 2, (m) => m.bestTaskStreak),
  ach('ach_streak_3', 'streaks', 'زنجیره سه‌روزه', 'رسیدن به استریک ۳ روزه', 'flame', 50, 25, 3, (m) => m.bestTaskStreak),
  ach('ach_streak_5', 'streaks', 'پنج روز پیاپی', 'حفظ استریک کارها تا ۵ روز متوالی', 'flame', 80, 40, 5, (m) => m.bestTaskStreak),
  ach('ach_streak_7', 'streaks', 'یک هفته بی‌وقفه', 'ثبت رکورد استریک ۷ روزه', 'flame', 130, 65, 7, (m) => m.bestTaskStreak),
  ach('ach_streak_10', 'streaks', 'ده روز استقامت', 'ثبت ۱۰ روز استریک پیوسته', 'zap', 180, 90, 10, (m) => m.bestTaskStreak),
  ach('ach_streak_14', 'streaks', 'دو هفته زنجیره', 'رسیدن به استریک ۱۴ روزه', 'star', 250, 125, 14, (m) => m.bestTaskStreak),
  ach('ach_streak_21', 'streaks', 'تثبیت ۲۱ روزه', 'ساختن ریتم پایدار ۲۱ روز متوالی', 'trophy', 360, 180, 21, (m) => m.bestTaskStreak),
  ach('ach_streak_30', 'streaks', 'رکورد ۳۰ روزه', 'یک ماه استمرار بدون قطع زنجیره', 'trophy', 520, 260, 30, (m) => m.bestTaskStreak),
  ach('ach_streak_45', 'streaks', 'چهل و پنج روز نظم', 'ثبت ۴۵ روز استریک طلایی', 'flame', 750, 380, 45, (m) => m.bestTaskStreak),
  ach('ach_streak_60', 'streaks', 'شصت روز پولادین', 'دو ماه استریک بی‌وقفه', 'sparkles', 1000, 500, 60, (m) => m.bestTaskStreak),
  ach('ach_streak_90', 'streaks', 'نود روز قهرمانی', 'یک فصل کامل نظم روزانه (۹۰ روز)', 'trophy', 1500, 750, 90, (m) => m.bestTaskStreak),
  ach('ach_streak_120', 'streaks', 'استمرار افسانه‌ای ۱۲۰ روزه', 'ثبت استریک ۱۲۰ روزه در کارنامه', 'star', 2200, 1100, 120, (m) => m.bestTaskStreak),

  // === 4. Focus & Deep Work (12) ===
  ach('ach_focus_1', 'focus', 'اولین جلسه تمرکز', 'پایان اولین جلسه تایمر تمرکز', 'zap', 25, 15, 1, (m) => m.totalFocusSessions),
  ach('ach_focus_3', 'focus', 'سه‌گانه تمرکز', 'تکمیل ۳ جلسه تمرکز', 'zap', 50, 25, 3, (m) => m.totalFocusSessions),
  ach('ach_focus_5', 'focus', 'پنج جلسه عمیق', 'تکمیل ۵ جلسه تمرکز موفق', 'brain', 75, 40, 5, (m) => m.totalFocusSessions),
  ach('ach_focus_10', 'focus', 'استاد تمرکز عمیق', 'تکمیل ۱۰ جلسه تایمر تمرکز موفق', 'zap', 120, 60, 10, (m) => m.totalFocusSessions),
  ach('ach_focus_25', 'focus', 'بیست و پنج جلسه تمرکز', 'ثبت ۲۵ جلسه تمرکز ثبت‌شده', 'brain', 240, 120, 25, (m) => m.totalFocusSessions),
  ach('ach_focus_50', 'focus', 'پنجاه جلسه تمرکز', 'ثبت ۵۰ جلسه کار عمیق', 'flame', 420, 210, 50, (m) => m.totalFocusSessions),
  ach('ach_focus_100', 'focus', 'صد جلسه تمرکز طلایی', 'ثبت ۱۰۰ جلسه تایمر تمرکز', 'trophy', 800, 400, 100, (m) => m.totalFocusSessions),
  ach('ach_focus_min_60', 'focus', 'یک ساعت تمرکز خالص', 'مجموع ۶۰ دقیقه تمرکز عمیق', 'zap', 45, 22, 60, (m) => m.totalFocusMinutes),
  ach('ach_focus_min_300', 'focus', 'پنج ساعت تمرکز', 'مجموع ۳۰۰ دقیقه تمرکز ثبت‌شده', 'brain', 140, 70, 300, (m) => m.totalFocusMinutes),
  ach('ach_focus_min_600', 'focus', 'ده ساعت تمرکز عمیق', 'مجموع ۶۰۰ دقیقه (۱۰ ساعت) کار عمیق', 'star', 260, 130, 600, (m) => m.totalFocusMinutes),
  ach('ach_focus_min_1500', 'focus', 'بیست و پنج ساعت تمرکز', 'مجموع ۱٬۵۰۰ دقیقه تمرکز مستمر', 'sparkles', 520, 260, 1500, (m) => m.totalFocusMinutes),
  ach('ach_focus_min_3000', 'focus', 'پنجاه ساعت تمرکز افسانه‌ای', 'مجموع ۳٬۰۰۰ دقیقه (۵۰ ساعت) تمرکز', 'trophy', 950, 480, 3000, (m) => m.totalFocusMinutes),

  // === 5. Instant Habits & Routines (11) ===
  ach('ach_habit_create_1', 'habits', 'اولین عادت مثبت', 'ساخت اولین عادت لحظه‌ای در تنظیمات', 'sparkles', 20, 10, 1, (m) => m.totalHabitsCreated),
  ach('ach_habit_create_3', 'habits', 'معمار عادت‌ها', 'تعریف حداقل ۳ عادت لحظه‌ای فعال', 'dumbbell', 45, 25, 3, (m) => m.totalHabitsCreated),
  ach('ach_habit_tap_1', 'habits', 'اولین انتخاب خوب', 'ثبت اولین تکرار مثبت (+) عادت', 'zap', 20, 10, 1, (m) => m.totalPositiveHabitTaps),
  ach('ach_habit_tap_10', 'habits', 'ده تکرار مثبت', 'ثبت ۱۰ مرتبه رفتار مثبت عادت‌ها', 'flame', 45, 25, 10, (m) => m.totalPositiveHabitTaps),
  ach('ach_habit_tap_50', 'habits', 'پنجاه بار انتخاب درست', 'ثبت ۵۰ تکرار مثبت در عادت‌ها', 'star', 120, 60, 50, (m) => m.totalPositiveHabitTaps),
  ach('ach_habit_tap_100', 'habits', 'صد تکرار طلایی عادت', 'رسیدن به ۱۰۰ ثبت مثبت عادت', 'trophy', 220, 110, 100, (m) => m.totalPositiveHabitTaps),
  ach('ach_habit_tap_250', 'habits', 'دویست و پنجاه عادت مثبت', 'ثبت ۲۵۰ رفتار مثبت روزانه', 'sparkles', 420, 210, 250, (m) => m.totalPositiveHabitTaps),
  ach('ach_habit_tap_500', 'habits', 'پانصد عادت ماندگار', 'ثبت ۵۰۰ تکرار مثبت در عادت‌ها', 'trophy', 750, 380, 500, (m) => m.totalPositiveHabitTaps),
  ach('ach_routine_done_1', 'habits', 'اولین روتین روزانه', 'تکمیل اولین روتین تعریف‌شده', 'calendar', 25, 12, 1, (m) => m.totalRoutineCompletions),
  ach('ach_routine_done_25', 'habits', 'بیست و پنج روتین منظم', 'انجام ۲۵ مرتبه روتین‌های روزانه', 'calendar', 100, 50, 25, (m) => m.totalRoutineCompletions),
  ach('ach_routine_done_100', 'habits', 'صد بار پایبندی به روتین', 'ثبت ۱۰۰ روتین تکمیل‌شده', 'star', 300, 150, 100, (m) => m.totalRoutineCompletions),

  // === 6. Night Reflection & Gratitude (12) ===
  ach('ach_journal_cnt_1', 'reflection', 'اولین گزارش شبانه', 'ثبت اولین جمع‌بندی شبانه یا حال روزانه', 'book', 25, 15, 1, (m) => m.totalReflections),
  ach('ach_journal_cnt_3', 'reflection', 'سه شب خودشناسی', 'ثبت ۳ گزارش شبانه در روزهای مختلف', 'book', 50, 25, 3, (m) => m.totalReflections),
  ach('ach_journal_cnt_7', 'reflection', 'هفت شب تامل', 'ثبت ۷ گزارش شبانه در کارنامه', 'sparkles', 95, 50, 7, (m) => m.totalReflections),
  ach('ach_journal_cnt_15', 'reflection', 'پانزده شب ژورنال‌نویسی', 'ثبت ۱۵ گزارش شبانه دقیق', 'book', 180, 90, 15, (m) => m.totalReflections),
  ach('ach_journal_cnt_30', 'reflection', 'یک ماه گزارش شبانه', 'ثبت ۳۰ شب جمع‌بندی و بازنگری', 'star', 340, 170, 30, (m) => m.totalReflections),
  ach('ach_journal_cnt_60', 'reflection', 'شصت شب آگاهی', 'ثبت ۶۰ گزارش شبانه', 'sparkles', 600, 300, 60, (m) => m.totalReflections),
  ach('ach_journal_cnt_100', 'reflection', 'صد شب خودسازی', 'ثبت ۱۰۰ شب ژورنال در روزدار', 'trophy', 950, 480, 100, (m) => m.totalReflections),
  ach('ach_journal_streak_3', 'reflection', 'سه شب پیاپی ژورنال', 'ثبت گزارش شبانه در ۳ شب متوالی', 'flame', 60, 30, 3, (m) => m.reflectionStreak),
  ach('ach_journal_7', 'reflection', '۷ روز استریک ژورنال شبانه', 'ثبت گزارش شبانه در ۷ روز پیاپی', 'sparkles', 120, 60, 7, (m) => m.reflectionStreak),
  ach('ach_journal_streak_30', 'reflection', 'سی شب پیوسته ژورنال', 'استریک ۳۰ شب پیاپی گزارش شبانه', 'trophy', 500, 250, 30, (m) => m.reflectionStreak),
  ach('ach_gratitude_10', 'reflection', 'دل شکرگزار', 'ثبت ۱۰ مورد شکرگزاری در گزارش‌های شبانه', 'heart', 70, 35, 10, (m) => m.totalGratitudeItems),
  ach('ach_gratitude_50', 'reflection', 'گنجینه شکرگزاری', 'ثبت ۵۰ مورد شکرگزاری واقعی', 'heart', 240, 120, 50, (m) => m.totalGratitudeItems),

  // === 7. Goals & Skills (9) ===
  ach('ach_goal_create_1', 'goals', 'ترسیم اولین هدف', 'تعریف اولین هدف شخصی در تنظیمات', 'flag', 25, 12, 1, (m) => m.totalGoalsCreated),
  ach('ach_goal_create_3', 'goals', 'هدف‌گذار استراتژیک', 'ساخت حداقل ۳ هدف در افق‌های زمانی', 'flag', 60, 30, 3, (m) => m.totalGoalsCreated),
  ach('ach_goal_done_1', 'goals', 'اولین هدف فتح‌شده', 'تکمیل اولین هدف بزرگ در برنامه', 'trophy', 150, 75, 1, (m) => m.completedGoalsCount),
  ach('ach_goal_done_3', 'goals', 'فاتح ۳ هدف بزرگ', 'تکمیل ۳ هدف تعریف‌شده', 'star', 360, 180, 3, (m) => m.completedGoalsCount),
  ach('ach_goal_done_5', 'goals', 'شکارچی ۵ هدف', 'تکمیل ۵ هدف مهم زندگی و کار', 'sparkles', 650, 325, 5, (m) => m.completedGoalsCount),
  ach('ach_skill_create_1', 'goals', 'اولین مهارت شخصی', 'ساخت اولین مهارت برای رشد تخصصی', 'graduation', 25, 12, 1, (m) => m.totalSkillsCreated),
  ach('ach_skill_create_3', 'goals', 'چندمهارته', 'تعریف ۳ مهارت مجزا برای مسیر رشد', 'graduation', 60, 30, 3, (m) => m.totalSkillsCreated),
  ach('ach_skill_lv_3', 'goals', 'مهارت سطح ۳', 'رساندن یکی از مهارت‌ها به سطح ۳', 'star', 140, 70, 3, (m) => m.maxSkillLevel),
  ach('ach_skill_lv_7', 'goals', 'استادی در مهارت', 'رساندن یکی از مهارت‌ها به سطح ۷', 'trophy', 450, 225, 7, (m) => m.maxSkillLevel),

  // === 8. Courage, Boss Battles & Hard Tasks (11) ===
  ach('ach_hard_1', 'boss', 'اولین کار سخت', 'تکمیل اولین کار با درجه سختی «سخت»', 'dumbbell', 35, 18, 1, (m) => m.hardTasksCompleted),
  ach('ach_hard_15', 'boss', 'پانزده نبرد سخت', 'انجام ۱۵ کار سخت و سنگین', 'dumbbell', 180, 90, 15, (m) => m.hardTasksCompleted),
  ach('ach_courage_1', 'boss', 'شکستن طلسم اول', 'غلبه بر اولین کار با مقاومت ذهنی زیاد', 'flame', 40, 20, 1, (m) => m.highResistanceDoneCount),
  ach('ach_courage_5', 'boss', 'شجاعت در برابر اهمال‌کاری', 'غلبه بر ۵ کار با مقاومت ذهنی زیاد', 'flame', 100, 50, 5, (m) => m.highResistanceDoneCount),
  ach('ach_courage_25', 'boss', 'دلاور بی‌هراس', 'تکمیل ۲۵ کار با مقاومت ذهنی زیاد', 'flame', 380, 190, 25, (m) => m.highResistanceDoneCount),
  ach('ach_boss_dmg_100', 'boss', 'ضربه اول به باس', 'وارد کردن ۱۰۰ واحد دمیج در نبرد با باس', 'zap', 40, 20, 100, (m) => m.bossDamageDealt),
  ach('ach_boss_dmg_1000', 'boss', 'رزمنده میدان باس', 'وارد کردن مجموع ۱٬۰۰۰ دمیج به باس‌ها', 'flame', 180, 90, 1000, (m) => m.bossDamageDealt),
  ach('ach_boss_dmg_5000', 'boss', 'کوبنده تایتان‌ها', 'وارد کردن ۵٬۰۰۰ دمیج تجمعی در نبردها', 'star', 520, 260, 5000, (m) => m.bossDamageDealt),
  ach('ach_boss_win_1', 'boss', 'اولین باس مغلوب', 'شکست دادن اولین باس در میدان نبرد', 'trophy', 150, 80, 1, (m) => m.bossesDefeatedCount),
  ach('ach_boss_win_3', 'boss', 'فاتح ۳ باس', 'پیروزی در ۳ نبرد کامل با باس‌ها', 'sparkles', 400, 200, 3, (m) => m.bossesDefeatedCount),
  ach('ach_boss_all_6', 'boss', 'پاک‌سازی تمام ۶ باس', 'شکست دادن هر ۶ باس منحصربه‌فرد برنامه', 'trophy', 1200, 600, 6, (m) => m.uniqueBossesDefeatedCount),

  // === 9. Levels, Stages & Collection (10) ===
  ach('ach_level_2', 'progression', 'اولین ارتقای سطح', 'رسیدن به سطح ۲ و دریافت لقب «رفیق»', 'star', 30, 15, 2, (m) => m.overallLevel),
  ach('ach_level_5', 'progression', 'رسیدن به سطح ۵ کلی', 'ارتقای سطح کلی پروفایل به سطح ۵ (سرباز وطن)', 'star', 150, 80, 5, (m) => m.overallLevel),
  ach('ach_level_11', 'progression', 'ورود به مرحله مجاهدان', 'رسیدن به سطح ۱۱ و دریافت لقب «مجاهد»', 'sparkles', 280, 140, 11, (m) => m.overallLevel),
  ach('ach_level_21', 'progression', 'فرمانده میدانی', 'رسیدن به سطح ۲۱ و دریافت لقب «علمدار»', 'trophy', 550, 280, 21, (m) => m.overallLevel),
  ach('ach_level_31', 'progression', 'سردار میدان', 'رسیدن به سطح ۳۱ و ورود به فرماندهان ارشد', 'trophy', 900, 450, 31, (m) => m.overallLevel),
  ach('ach_level_41', 'progression', 'ورود به جمع اسطوره‌ها', 'رسیدن به سطح ۴۱ و دریافت لقب «رهرو حاج‌قاسم»', 'sparkles', 1400, 700, 41, (m) => m.overallLevel),
  ach('ach_level_50', 'progression', 'قله نهایی: افسانه جاودان', 'فتح سطح ۵۰ و ورود به سطوح بی‌نهایت', 'trophy', 3000, 1500, 50, (m) => m.overallLevel),
  ach('ach_collect_3', 'progression', 'کلکسیونر تازه‌کار', 'باز کردن ۳ آیتم کلکسیونی از فروشگاه یا صندوق', 'gift', 70, 35, 3, (m) => m.collectiblesOwnedCount),
  ach('ach_collect_10', 'progression', 'کلکسیونر حرفه‌ای', 'جمع‌آوری ۱۰ آیتم کلکسیونی در دارایی‌ها', 'palette', 240, 120, 10, (m) => m.collectiblesOwnedCount),
  ach('ach_shop_buy_1', 'progression', 'اولین خرید از فروشگاه', 'خرید اولین پاداش یا آیتم کلکسیونی با سکه', 'gift', 40, 20, 1, (m) => m.purchasesCount),
];

export function evaluateNewlyUnlockedAchievements(
  days: Record<string, DayRecord>,
  routines: RoutineItem[],
  includeRoutines: boolean,
  gamification: GamificationState,
  todayKey = getTodayDateKey(),
  weeklyOffDays: number[] = []
): AutoAchievementDef[] {
  const metrics = buildAchievementMetrics(
    days,
    routines,
    includeRoutines,
    gamification,
    todayKey,
    weeklyOffDays
  );
  const newlyUnlocked: AutoAchievementDef[] = [];

  for (const def of AUTO_ACHIEVEMENTS) {
    if (gamification.unlockedAchievements[def.id]) continue;
    const {current, target} = def.getProgress(metrics);
    if (current >= target) {
      newlyUnlocked.push(def);
    }
  }
  return newlyUnlocked;
}

// --- Analytics Time-Series Builders (for lightweight SVG charts) ---

export interface CompletionSeriesPoint {
  dateKey: string;
  label: string;
  percent: number;
  hasData: boolean;
}

export function buildCompletionSeries(
  days: Record<string, DayRecord>,
  routines: RoutineItem[],
  includeRoutines: boolean,
  count: 7 | 30,
  numeralSystem: 'fa' | 'en',
  todayKey = getTodayDateKey()
): CompletionSeriesPoint[] {
  const points: CompletionSeriesPoint[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const dk = shiftDateKey(todayKey, -i);
    const rec = days[dk];
    const p = computeDayProgress(rec, routines, includeRoutines, dk);
    points.push({
      dateKey: dk,
      label: formatMiniPersianDate(dk, numeralSystem),
      percent: p.percent,
      hasData: p.total > 0,
    });
  }
  return points;
}

export interface MoodSeriesPoint {
  dateKey: string;
  label: string;
  mood: MoodLevel | null;
}

export function buildMoodSeries(
  days: Record<string, DayRecord>,
  count: number,
  numeralSystem: 'fa' | 'en',
  todayKey = getTodayDateKey()
): MoodSeriesPoint[] {
  const points: MoodSeriesPoint[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const dk = shiftDateKey(todayKey, -i);
    const rec = days[dk];
    points.push({
      dateKey: dk,
      label: formatMiniPersianDate(dk, numeralSystem),
      mood: rec?.reflection?.mood ?? null,
    });
  }
  return points;
}

export interface FocusSeriesPoint {
  dateKey: string;
  label: string;
  minutes: number;
}

export function buildFocusSeries(
  days: Record<string, DayRecord>,
  gamification: GamificationState,
  numeralSystem: 'fa' | 'en',
  todayKey = getTodayDateKey()
): FocusSeriesPoint[] {
  const sessionMap: Record<string, number> = {};
  for (const s of gamification.focusSessions) {
    sessionMap[s.dateKey] = (sessionMap[s.dateKey] ?? 0) + (s.durationMinutes || 0);
  }
  const points: FocusSeriesPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const dk = shiftDateKey(todayKey, -i);
    const dayMins = days[dk]?.focusMinutes ?? 0;
    const sessMins = sessionMap[dk] ?? 0;
    points.push({
      dateKey: dk,
      label: formatMiniPersianDate(dk, numeralSystem),
      minutes: Math.max(dayMins, sessMins),
    });
  }
  return points;
}

// --- Night Reflection Day Lock & Pending Coins Economy Helpers ---

export function isTaskCompletedLocked(rec: DayRecord | undefined, taskId: string): boolean {
  if (!rec?.lockedCompletedTaskIds?.length) return false;
  return rec.lockedCompletedTaskIds.includes(taskId);
}

export function isSubtaskCompletedLocked(
  rec: DayRecord | undefined,
  taskId: string,
  subtaskId: string
): boolean {
  if (!rec?.lockedCompletedSubtaskKeys?.length) return false;
  return rec.lockedCompletedSubtaskKeys.includes(`${taskId}:${subtaskId}`);
}

export function isRoutineCompletedLocked(rec: DayRecord | undefined, routineId: string): boolean {
  if (!rec?.lockedCompletedRoutineIds?.length) return false;
  return rec.lockedCompletedRoutineIds.includes(routineId);
}

export function isChelleCompletedLocked(rec: DayRecord | undefined, chelleId: string): boolean {
  if (!rec?.lockedCompletedChelleIds?.length) return false;
  return rec.lockedCompletedChelleIds.includes(chelleId);
}

export function isWorkoutCompletedLocked(rec: DayRecord | undefined, workoutId: string): boolean {
  if (!rec?.lockedCompletedWorkoutIds?.length) return false;
  return rec.lockedCompletedWorkoutIds.includes(workoutId);
}

export function getHabitLockedPosFloor(rec: DayRecord | undefined, habitId: string): number {
  const val = rec?.lockedHabitPosCounts?.[habitId];
  return typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.floor(val)) : 0;
}

export function hasAnyLockedItemsInDay(rec: DayRecord | undefined): boolean {
  if (!rec) return false;
  if (typeof rec.reflectionLockedAt === 'number' && rec.reflectionLockedAt > 0) return true;
  if ((rec.lockedCompletedTaskIds?.length ?? 0) > 0) return true;
  if ((rec.lockedCompletedSubtaskKeys?.length ?? 0) > 0) return true;
  if ((rec.lockedCompletedRoutineIds?.length ?? 0) > 0) return true;
  if ((rec.lockedCompletedChelleIds?.length ?? 0) > 0) return true;
  if ((rec.lockedCompletedWorkoutIds?.length ?? 0) > 0) return true;
  if (rec.lockedHabitPosCounts && Object.values(rec.lockedHabitPosCounts).some((n) => n > 0)) {
    return true;
  }
  return false;
}

export function computeTotalPendingCoinsFromDays(days: Record<string, DayRecord>): number {
  let sum = 0;
  for (const rec of Object.values(days)) {
    const p = typeof rec.pendingCoins === 'number' && Number.isFinite(rec.pendingCoins) ? rec.pendingCoins : 0;
    if (p > 0) sum += p;
  }
  return Math.round(sum);
}

export function buildSettledDayLockUpdate(rec: DayRecord, now = Date.now()): Partial<DayRecord> {
  const lockedTaskIds = new Set<string>(rec.lockedCompletedTaskIds ?? []);
  const lockedSubKeys = new Set<string>(rec.lockedCompletedSubtaskKeys ?? []);
  for (const t of rec.tasks) {
    if (t.completed) lockedTaskIds.add(t.id);
    for (const s of t.subtasks) {
      if (s.completed) lockedSubKeys.add(`${t.id}:${s.id}`);
    }
  }

  const lockedRoutineIds = new Set<string>(rec.lockedCompletedRoutineIds ?? []);
  for (const [rId, done] of Object.entries(rec.routineCompletions ?? {})) {
    if (done) lockedRoutineIds.add(rId);
  }

  const lockedChelleIds = new Set<string>(rec.lockedCompletedChelleIds ?? []);
  for (const [cId, done] of Object.entries(rec.chelleCompletions ?? {})) {
    if (done) lockedChelleIds.add(cId);
  }

  const lockedWorkoutIds = new Set<string>(rec.lockedCompletedWorkoutIds ?? []);
  for (const [wId, done] of Object.entries(rec.workoutCompletions ?? {})) {
    if (done) lockedWorkoutIds.add(wId);
  }

  const lockedHabitPosCounts: Record<string, number> = {...(rec.lockedHabitPosCounts ?? {})};
  for (const [hId, cnt] of Object.entries(rec.habitCounts ?? {})) {
    const pos = Math.max(0, Math.floor(cnt?.pos ?? 0));
    if (pos > (lockedHabitPosCounts[hId] ?? 0)) {
      lockedHabitPosCounts[hId] = pos;
    }
  }

  const releasedPending = Math.max(0, Math.round(rec.pendingCoins ?? 0));

  return {
    pendingCoins: 0,
    pendingBossDefeatCoins: 0,
    settledCoins: Math.max(0, Math.round(rec.settledCoins ?? 0)) + releasedPending,
    reflectionLockedAt: now,
    lockedCompletedTaskIds: Array.from(lockedTaskIds),
    lockedCompletedSubtaskKeys: Array.from(lockedSubKeys),
    lockedCompletedRoutineIds: Array.from(lockedRoutineIds),
    lockedCompletedChelleIds: Array.from(lockedChelleIds),
    lockedCompletedWorkoutIds: Array.from(lockedWorkoutIds),
    ...(Object.keys(lockedHabitPosCounts).length > 0 ? {lockedHabitPosCounts} : {}),
    ...(rec.perfectDayBonusAwarded || rec.perfectDaySettled ? {perfectDaySettled: true} : {}),
  };
}

export function appendCoinHistory(
  history: CoinTransaction[] | undefined,
  entry: {
    amount: number;
    status: CoinTransactionStatus;
    category: CoinTransactionCategory;
    title: string;
    dateKey: string;
    timestamp?: number;
  }
): CoinTransaction[] {
  const rounded = Math.round(entry.amount);
  const existing = Array.isArray(history) ? history : [];
  if (rounded === 0) return existing;
  const ts = entry.timestamp ?? Date.now();
  const nextItem: CoinTransaction = {
    id: `ctx_${ts}_${Math.random().toString(36).slice(2, 7)}`,
    amount: rounded,
    status: entry.status,
    category: entry.category,
    title: entry.title,
    dateKey: entry.dateKey,
    timestamp: ts,
  };
  return [nextItem, ...existing].slice(0, 300);
}

export function settleCoinHistoryForDay(
  history: CoinTransaction[] | undefined,
  dateKey: string
): CoinTransaction[] {
  const existing = Array.isArray(history) ? history : [];
  let changed = false;
  const next = existing.map((tx) => {
    if (tx.status === 'pending' && tx.dateKey === dateKey) {
      changed = true;
      return {...tx, status: 'settled' as const};
    }
    return tx;
  });
  return changed ? next : existing;
}

export function findRevertedPendingAchievements(
  days: Record<string, DayRecord>,
  routines: RoutineItem[],
  includeRoutines: boolean,
  gamification: GamificationState,
  todayKey = getTodayDateKey(),
  weeklyOffDays: number[] = []
): PendingAchievementReward[] {
  const pendingMap = gamification.pendingAchievementCoins;
  if (!pendingMap) return [];
  const entries = Object.values(pendingMap);
  if (entries.length === 0) return [];

  const metrics = buildAchievementMetrics(
    days,
    routines,
    includeRoutines,
    gamification,
    todayKey,
    weeklyOffDays
  );

  const defById = new Map(AUTO_ACHIEVEMENTS.map((d) => [d.id, d]));
  const reverted: PendingAchievementReward[] = [];

  for (const entry of entries) {
    const def = defById.get(entry.id);
    if (!def) continue;
    const {current, target} = def.getProgress(metrics);
    if (current < target) {
      reverted.push(entry);
    }
  }
  return reverted;
}


