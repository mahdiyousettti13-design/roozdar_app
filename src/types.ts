export type ActiveTab = 'plan' | 'today' | 'growth' | 'progress' | 'hub' | 'settings';

export type ScheduleMode = 'none' | 'exact' | 'range';

export interface TaskSchedule {
  mode: ScheduleMode;
  startTime: string; // "HH:MM"
  endTime: string;   // "HH:MM" (used when mode === 'range')
  notifyEnabled: boolean;
  notifyBeforeMinutes: number; // Legacy single lead time (kept for backward compatibility)
  reminders?: number[];        // Up to 5 distinct lead times in minutes (e.g. [60, 15, 0])
}

export type TaskPriority = 'urgent_important' | 'important' | 'urgent' | 'normal';
export type TaskDifficulty = 'easy' | 'medium' | 'hard';
export type MentalResistance = 'none' | 'medium' | 'high';

export type TodayViewMode = 'list' | 'timeline' | 'matrix';

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
  // V4 Partial subtask reward tracking (prevents duplicate farming)
  awardedXp?: number;
  awardedCoins?: number;
}

export interface TaskItem {
  id: string;
  title: string;
  completed: boolean;
  completedAt?: number;
  subtasks: Subtask[];
  schedule: TaskSchedule;
  carriedOverFrom?: string; // jalaliKey of source day
  createdAt: number;
  // V2 fields (optional for 100% backward compatibility)
  priority?: TaskPriority;
  skillId?: string;
  goalId?: string;
  difficulty?: TaskDifficulty;
  resistance?: MentalResistance;
  awardedXp?: number;
  awardedCoins?: number;
  awardedSkillId?: string;
  // V3 Obstacles & Carry-over tracking
  missedReasons?: string[];
  carriedOverToTomorrow?: boolean;
  // V4 Task Temperature, Mental Monster & Anti-Abuse Delay tracking
  originDateKey?: string;
  postponeCount?: number;
  // V6 Parallel Boss HP restoration tracking
  bossDamageDealt?: number;
}

export type RoutineFrequency = 'daily' | 'weekdays';

export interface RoutineItem {
  id: string;
  title: string;
  frequency: RoutineFrequency;
  daysOfWeek: number[]; // 0 = شنبه, 1 = یکشنبه, ..., 6 = جمعه
  schedule: TaskSchedule;
  active: boolean;
  order: number;
  // V2 fields
  priority?: TaskPriority;
  skillId?: string;
  goalId?: string;
  difficulty?: TaskDifficulty;
  resistance?: MentalResistance;
}

export type MoodLevel = 1 | 2 | 3 | 4 | 5;

export interface VoiceNoteAttachment {
  id: string;
  durationSec: number;
  mimeType?: string;
  createdAt?: number;
}

export interface NightReflection {
  mood: MoodLevel | null;
  lesson: string;
  strengths: string;
  weaknesses: string;
  notes: string;
  // V3 structured bullet lists + gratitude
  positiveItems?: string[];
  negativeItems?: string[];
  lessonItems?: string[];
  gratitudeItems?: string[];
  // V8 local IndexedDB voice note metadata (single legacy + V9 multi-note array)
  voiceNoteId?: string;
  voiceNoteDurationSec?: number;
  voiceNoteMimeType?: string;
  voiceNoteCreatedAt?: number;
  voiceNotes?: VoiceNoteAttachment[];
  savedAt?: number;
}

export interface RewardGrant {
  xp: number;
  coins: number;
  skillId?: string;
  bossDamage?: number;
}

export interface DayHabitCount {
  pos: number;
  neg: number;
}

export interface HabitTapLogEntry {
  dir: 'pos' | 'neg';
  xp: number;
  coins: number;
  bossDamage: number;
  shieldPenalty: number;
  skillId?: string;
}

export interface DayRecord {
  dateKey: string;    // "YYYY-MM-DD" (local Gregorian ISO key for strict ordering)
  jalaliKey: string;  // "1405-09-07"
  tasks: TaskItem[];
  routineCompletions: Record<string, boolean>; // routineId -> completed
  reflection: NightReflection;
  updatedAt: number;
  // V2 fields
  routineAwards?: Record<string, RewardGrant>;
  reflectionAwarded?: {xp: number; coins: number};
  earnedXp?: number;
  earnedCoins?: number;
  focusMinutes?: number;
  perfectDayBonusAwarded?: boolean;
  perfectDayBossDamage?: number;
  reflectionBossDamage?: number;
  // V4 Instant Bipolar Habits daily counters & optional tap history for undo
  habitCounts?: Record<string, DayHabitCount>;
  habitTapLog?: Record<string, HabitTapLogEntry[]>;
  // V7 Comprehensive Daily Performance Score (0..100) saved on night reflection & computed for stats
  dailyScore?: number;
  // V8 40-day Chelle daily completion mirrors & rewards
  chelleCompletions?: Record<string, boolean>;
  chelleAwards?: Record<string, RewardGrant>;
  // V9 Workout Programs daily completions & exercise checklists
  workoutCompletions?: Record<string, boolean>;
  workoutAwards?: Record<string, RewardGrant>;
  workoutExerciseCompletions?: Record<string, string[]>;
  // V11 Night Reflection Day Lock & Pending Coins Economy
  pendingCoins?: number;
  settledCoins?: number;
  reflectionLockedAt?: number;
  lockedCompletedTaskIds?: string[];
  lockedCompletedSubtaskKeys?: string[];
  lockedCompletedRoutineIds?: string[];
  lockedCompletedChelleIds?: string[];
  lockedCompletedWorkoutIds?: string[];
  lockedHabitPosCounts?: Record<string, number>;
  pendingBossDefeatCoins?: number;
  perfectDaySettled?: boolean;
}

export interface ChelleItem {
  id: string;
  title: string;
  description?: string;
  targetDays: number; // default 40
  startDateKey: string; // YYYY-MM-DD when started or last manually restarted
  createdAt: number;
  active: boolean;
  icon: AppIconName;
  color: string;
  skillId?: string;
  goalId?: string;
  schedule?: TaskSchedule;
  notifyEnabled: boolean; // default true — alerts every 5 hours until completed
  completedDates: string[]; // unique sorted YYYY-MM-DD dates where ticked
  bestStreak: number;
  completedCycles: number;
  resetCount: number;
  lastResetDateKey?: string;
  lastCompletedCycleDateKey?: string;
  order: number;
}

// --- Media, Study Lists & Unlimited Free Notes ---

export type MediaCategoryId = 'watchlist' | 'listenlist' | 'readlist' | 'courses';
export type MediaItemStatus = 'todo' | 'in_progress' | 'done';

export interface MediaListItem {
  id: string;
  category: MediaCategoryId;
  title: string;
  subType?: string;
  creator?: string;
  status: MediaItemStatus;
  progressCurrent?: number;
  progressTotal?: number;
  progressUnit?: string;
  rating?: number;
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface FreeNoteEntry {
  id: string;
  title: string;
  details?: string;
  done: boolean;
  createdAt: number;
}

export interface FreeNoteTopic {
  id: string;
  title: string;
  color: string;
  description?: string;
  entries: FreeNoteEntry[];
  createdAt: number;
  updatedAt: number;
}

// --- Workout Programs (برنامه ورزشی) ---

export type WorkoutScheduleType = 'weekdays' | 'interval' | 'monthly';
export type WorkoutIntensity = 'light' | 'moderate' | 'intense';

export interface WorkoutExerciseItem {
  id: string;
  name: string;
  setsReps?: string;
  restSec?: number;
}

export interface WorkoutPlanItem {
  id: string;
  title: string;
  category: string; // قدرتی | هوازی | کششی | خانگی | باشگاهی | ...
  intensity: WorkoutIntensity;
  durationMinutes?: number;
  scheduleType: WorkoutScheduleType;
  daysOfWeek: number[]; // 0 = شنبه .. 6 = جمعه (when scheduleType === 'weekdays')
  intervalDays?: number; // e.g., 10, 14, 30, or custom N days (when scheduleType === 'interval')
  anchorDateKey?: string; // YYYY-MM-DD start reference for interval schedules
  daysOfMonth?: number[]; // 1..31 (when scheduleType === 'monthly')
  monthsFilter: number[]; // empty = all 12 Jalali months; otherwise [1..12]
  exercises: WorkoutExerciseItem[];
  notes?: string;
  color: string;
  icon: AppIconName;
  schedule: TaskSchedule;
  active: boolean;
  order: number;
  priority?: TaskPriority;
  difficulty?: TaskDifficulty;
  skillId?: string;
  goalId?: string;
  createdAt: number;
}

// --- Current & Next Jalali Month Suggested Plans & Notes ---

export interface FutureSuggestedTask {
  id: string;
  title: string;
  priority?: TaskPriority;
  difficulty?: TaskDifficulty;
  schedule?: TaskSchedule;
  accepted?: boolean;
  acceptedAt?: number;
}

export interface FutureDayPlan {
  dateKey: string;
  jalaliKey: string;
  note: string;
  suggestedTasks: FutureSuggestedTask[];
  updatedAt: number;
}

// --- Standalone Custom Reminders ---

export type CustomReminderRepeatMode = 'none' | 'daily' | 'weekdays' | 'once';

export interface CustomReminderItem {
  id: string;
  title: string;
  customText: string;
  active: boolean;
  permanentMode: EventNotifMode; // 'none' | 'in_app' | 'phone' | 'both'
  targetDateKey?: string;
  targetJalaliKey?: string;
  activateDaysBefore?: number; // e.g., 10 => permanent reminder becomes active when daysLeft <= 10
  timedNotifyEnabled: boolean;
  repeatMode: CustomReminderRepeatMode;
  daysOfWeek: number[]; // 0 = شنبه .. 6 = جمعه
  time: string; // "HH:MM"
  createdAt: number;
  updatedAt: number;
}

// --- Gamification, Skills, Shop, Loot Boxes, Countdowns, Presets, Focus ---

export type AppIconName =
  | 'book'
  | 'briefcase'
  | 'heart'
  | 'palette'
  | 'wallet'
  | 'code'
  | 'dumbbell'
  | 'brain'
  | 'music'
  | 'globe'
  | 'sparkles'
  | 'flame'
  | 'trophy'
  | 'gift'
  | 'coffee'
  | 'gamepad'
  | 'film'
  | 'star'
  | 'target'
  | 'graduation'
  | 'plane'
  | 'calendar'
  | 'flag'
  | 'zap';

export interface SkillItem {
  id: string;
  name: string;
  icon: AppIconName;
  color: string;
  xp: number;
  completedCount: number;
}

export interface ShopRewardItem {
  id: string;
  title: string;
  description: string;
  icon: AppIconName;
  cost: number;
  createdAt: number;
}

export interface LootBoxPrize {
  id: string;
  title: string;
  weight: number; // relative probability weight (>= 1)
  icon: AppIconName;
}

export interface LootBoxItem {
  id: string;
  title: string;
  description: string;
  icon: AppIconName;
  cost: number;
  prizes: LootBoxPrize[];
}

export interface PurchaseRecord {
  id: string;
  type: 'reward' | 'lootbox';
  itemTitle: string;
  resultTitle?: string;
  cost: number;
  purchasedAt: number;
  jalaliDate: string;
}

export type PermanentNotifMode = 'phone' | 'in_app' | 'both';
export type EventNotifMode = 'phone' | 'in_app' | 'both' | 'none';

export interface CountdownItem {
  id: string;
  title: string;
  targetDateKey: string;   // "YYYY-MM-DD"
  targetJalaliKey: string; // "YYYY-MM-DD"
  icon: AppIconName;
  color: string;
  showOnToday: boolean;
  notifMode?: EventNotifMode;
}

export function resolveCountdownNotifMode(
  cd: CountdownItem,
  defaultMode: PermanentNotifMode = 'both'
): EventNotifMode {
  if (
    cd.notifMode === 'phone' ||
    cd.notifMode === 'in_app' ||
    cd.notifMode === 'both' ||
    cd.notifMode === 'none'
  ) {
    return cd.notifMode;
  }
  return cd.showOnToday ? defaultMode : 'none';
}

export const PERMANENT_NOTIF_MODE_OPTIONS: Array<{
  id: PermanentNotifMode;
  label: string;
  shortLabel: string;
  desc: string;
}> = [
  {
    id: 'phone',
    label: 'دائمی روی گوشی',
    shortLabel: 'دائمی روی گوشی',
    desc: 'نمایش نوتیف دائمی یکپارچه در نوار اعلان‌های خود گوشی موبایل',
  },
  {
    id: 'in_app',
    label: 'دائمی توی برنامه',
    shortLabel: 'دائمی توی برنامه',
    desc: 'نمایش کادر نوتیف دائمی و غیرقابل بستن در بالای برنامه',
  },
  {
    id: 'both',
    label: 'هر دو (گوشی و برنامه)',
    shortLabel: 'هر دو',
    desc: 'نمایش همزمان نوتیف دائمی روی گوشی موبایل و داخل برنامه',
  },
];

export type GoalHorizon = 'week' | 'month' | 'year' | 'long_term' | 'custom';
export type GoalTrackingMode = 'milestones' | 'numeric' | 'open';
export type GoalNumericUnit = 'tasks' | 'focus_minutes';
export type GoalStatus = 'active' | 'completed' | 'archived';

export interface GoalMilestone {
  id: string;
  title: string;
  completed: boolean;
}

export interface GoalItem {
  id: string;
  title: string;
  description?: string;
  horizon: GoalHorizon;
  targetDateKey?: string;
  targetJalaliKey?: string;
  trackingMode: GoalTrackingMode;
  milestones: GoalMilestone[];
  numericTarget?: number;
  numericUnit?: GoalNumericUnit;
  icon: AppIconName;
  color: string;
  dimensionId?: string;
  status: GoalStatus;
  createdAt: number;
  completedAt?: number;
  rewardClaimed?: boolean;
}

export const GOAL_HORIZON_META: Record<
  GoalHorizon,
  {label: string; shortLabel: string; xpReward: number; coinReward: number}
> = {
  week: {label: 'هفته پیش رو', shortLabel: 'هفتگی', xpReward: 80, coinReward: 45},
  month: {label: 'ماه پیش رو', shortLabel: 'ماهانه', xpReward: 180, coinReward: 110},
  year: {label: 'سال پیش رو', shortLabel: 'سالانه', xpReward: 420, coinReward: 260},
  long_term: {label: 'بلندمدت', shortLabel: 'بلندمدت', xpReward: 750, coinReward: 480},
  custom: {label: 'تاریخ دلخواه', shortLabel: 'تاریخ دلخواه', xpReward: 150, coinReward: 90},
};

export const DEFAULT_MISSED_REASON_TAGS: string[] = [
  'کمبود وقت / برنامه‌ریزی بیش‌ازحد',
  'اهمال‌کاری و بی‌حوصلگی',
  'خستگی و کمبود انرژی',
  'حواس‌پرتی (گوشی و شبکه اجتماعی)',
  'اتفاقات پیش‌بینی‌نشده و عوامل بیرونی',
  'سختی یا مبهم بودن کار',
  'تغییر اولویت',
];

export interface TaskPreset {
  id: string;
  title: string;
  priority: TaskPriority;
  skillId?: string;
  goalId?: string;
  difficulty: TaskDifficulty;
  resistance: MentalResistance;
  schedule: TaskSchedule;
  subtasks: string[];
}

export type FocusMode = 'pomodoro' | 'stopwatch';
export type AmbientSoundType = 'off' | (string & {});

export interface FocusSession {
  id: string;
  dateKey: string;
  taskId?: string;
  taskTitle: string;
  mode: FocusMode;
  durationMinutes: number;
  earnedTomato: boolean;
  rewardChoice?: 'xp' | 'coins';
  skillId?: string;
  goalId?: string;
  xpAwarded: number;
  coinsAwarded: number;
  completedAt: number;
}

export interface CustomAchievement {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  coinReward: number;
  unlocked: boolean;
  unlockedAt?: number;
}

export interface UserProfileCosmetics {
  displayName: string;
  ownedIds: string[];
  equippedAvatar: string;
  equippedFrame: string;
  equippedTitle: string;
  equippedBanner: string;
  equippedEffect: string;
  equippedAppIcon: string;
}

export type HabitPolarity = 'positive' | 'negative' | 'both';

export interface InstantHabit {
  id: string;
  title: string;
  polarity: HabitPolarity;
  difficulty: TaskDifficulty;
  skillId?: string;
  goalId?: string;
  score: number; // Momentum score: shifts green/blue on +, orange/red on -
  active: boolean;
  createdAt: number;
}

export const HABIT_POLARITY_META: Record<
  HabitPolarity,
  {label: string; shortLabel: string; desc: string}
> = {
  positive: {
    label: 'فقط مثبت (+)',
    shortLabel: 'مثبت (+)',
    desc: 'ثبت تکرارهای خوب در طول روز مثل نوشیدن آب یا پیاده‌روی کوتاه',
  },
  negative: {
    label: 'فقط منفی (-)',
    shortLabel: 'منفی (-)',
    desc: 'پایش لغزش‌ها برای آگاهی بیشتر بدون شکستن استریک اصلی',
  },
  both: {
    label: 'دوقطبی (+/-)',
    shortLabel: 'دوقطبی (+/-)',
    desc: 'هم پاداش رفتار مثبت و هم ثبت لغزش در یک عادت واحد',
  },
};

export type CharacterClassId = 'warrior' | 'strategist' | 'hunter' | 'guardian';

export interface CharacterClassMeta {
  id: CharacterClassId;
  title: string;
  subtitle: string;
  color: string;
  perkSummary: string;
  perks: string[];
}

export const CHARACTER_CLASS_META: Record<CharacterClassId, CharacterClassMeta> = {
  warrior: {
    id: 'warrior',
    title: 'جنگجو',
    subtitle: 'تخصص اقدام و نبرد با باس',
    color: '#ef4444',
    perkSummary: '۳۰٪ دمیج بیشتر به باس + ۶٪ شانس ضربه بحرانی بیشتر',
    perks: [
      '+۳۰٪ آسیب (Damage) بیشتر به باس در کارها، عادت‌ها و تمرکز',
      '+۶٪ افزایش شانس ضربه بحرانی (جمعاً ۱۴٪ شانس پاداش ۲ برابری)',
    ],
  },
  strategist: {
    id: 'strategist',
    title: 'استراتژیست',
    subtitle: 'تخصص رشد سریع و استمرار',
    color: '#6366f1',
    perkSummary: '۱۵٪ XP بیشتر + ۱ سپر استریک خودکار هفتگی',
    perks: [
      '+۱۵٪ XP بیشتر روی تمام کارها، روتین‌ها و عادت‌های مثبت',
      '۱ سپر محافظ استریک خودکار در هر هفته برای روزهای غیرمنتظره',
    ],
  },
  hunter: {
    id: 'hunter',
    title: 'شکارچی سکه',
    subtitle: 'تخصص پاداش و اقتصاد فروشگاه',
    color: '#f59e0b',
    perkSummary: '۲۰٪ سکه بیشتر در تمام کارها و عادت‌ها',
    perks: [
      '+۲۰٪ سکه بیشتر از تکمیل کارها، روتین‌ها و عادت‌های لحظه‌ای',
      'سرعت بالاتر برای خرید پاداش‌های شخصی و آیتم‌های کلکسیونی',
    ],
  },
  guardian: {
    id: 'guardian',
    title: 'نگهبان متعادل',
    subtitle: 'تخصص آرامش و شکستن طلسم اهمال‌کاری',
    color: '#10b981',
    perkSummary: 'پاداش اضافه روی «هیولای ذهنی» + ۵۰٪ کاهش جریمه عادت منفی',
    perks: [
      '+۲۵٪ پاداش اضافه شکستن طلسم روی کارهای «هیولای ذهنی» (روز ۴ تا ۶)',
      '۵۰٪ کاهش افت سپر نبرد در اثر ثبت عادت منفی (-)',
    ],
  },
};

export type BossMechanicId =
  | 'tasks'
  | 'perfect_day'
  | 'routines'
  | 'focus'
  | 'habits'
  | 'reflection';

export interface BossDef {
  id: string;
  title: string;
  subtitle: string;
  mechanicId: BossMechanicId;
  mechanicLabel: string;
  mechanicDetail: string;
  maxHp: number;
  xpReward: number;
  coinReward: number;
  color: string;
  badgeTitle: string;
}

export const BOSS_CATALOG: BossDef[] = [
  {
    id: 'boss_shadow_procrastination',
    title: 'رخوتان',
    subtitle: 'نبرد با به تعویق انداختن کارهای روزمره',
    mechanicId: 'tasks',
    mechanicLabel: 'ضربه با: تکمیل کارها',
    mechanicDetail: 'هر کار انجام‌شده دمیج می‌زند؛ برداشتن تیک، جان باس را برمی‌گرداند.',
    maxHp: 400,
    xpReward: 150,
    coinReward: 95,
    color: '#8b5cf6',
    badgeTitle: 'شکارچی سایه',
  },
  {
    id: 'boss_titan_delay',
    title: 'دیروند',
    subtitle: 'نبرد با روزهای نیمه‌کاره و ناتمام',
    mechanicId: 'perfect_day',
    mechanicLabel: 'ضربه با: روزهای ۱۰۰٪ کامل',
    mechanicDetail: 'بستن ۱۰۰٪ کارهای روز (حداقل ۳ کار) ضربه سنگین به این باس می‌زند.',
    maxHp: 500,
    xpReward: 220,
    coinReward: 145,
    color: '#eab308',
    badgeTitle: 'افسانه اقدام',
  },
  {
    id: 'boss_lord_chaos',
    title: 'آشوبار',
    subtitle: 'نبرد برای نظم پایدار و عادت‌سازی روزانه',
    mechanicId: 'routines',
    mechanicLabel: 'ضربه با: روتین‌های روزانه',
    mechanicDetail: 'تیک زدن روتین‌ها به او ضربه می‌زند و برداشتن تیک جانش را برمی‌گرداند.',
    maxHp: 350,
    xpReward: 140,
    coinReward: 90,
    color: '#ef4444',
    badgeTitle: 'فرمانده نظم',
  },
  {
    id: 'boss_dragon_distraction',
    title: 'سرابان',
    subtitle: 'نبرد با پراکندگی ذهن در تایمر تمرکز',
    mechanicId: 'focus',
    mechanicLabel: 'ضربه با: زمان تمرکز',
    mechanicDetail: 'تکمیل هر جلسه پومودورو یا کرنومتر متناسب با دقایق تمرکز آسیب می‌زند.',
    maxHp: 450,
    xpReward: 180,
    coinReward: 120,
    color: '#f97316',
    badgeTitle: 'رام‌کننده اژدها',
  },
  {
    id: 'boss_giant_fatigue',
    title: 'فرسودان',
    subtitle: 'نبرد دوقطبی عادت‌های مثبت (+) و منفی (-)',
    mechanicId: 'habits',
    mechanicLabel: 'ضربه: عادت + | درمان: عادت -',
    mechanicDetail: 'عادت مثبت (+) به او ضربه می‌زند و ثبت عادت منفی (-) جان او را پر می‌کند.',
    maxHp: 380,
    xpReward: 160,
    coinReward: 105,
    color: '#ec4899',
    badgeTitle: 'فاتح فرسودگی',
  },
  {
    id: 'boss_fog_of_doubt',
    title: 'تردیدون',
    subtitle: 'نبرد آگاهی در جمع‌بندی شبانه و شکرگزاری',
    mechanicId: 'reflection',
    mechanicLabel: 'ضربه با: موارد گزارش شبانه',
    mechanicDetail: 'هر چه موارد بیشتر در نکات مثبت، منفی، درس و شکرگزاری بنویسی آسیب بیشتری می‌بیند.',
    maxHp: 320,
    xpReward: 130,
    coinReward: 85,
    color: '#38bdf8',
    badgeTitle: 'شکافنده مه',
  },
];

export interface DefeatedBossRecord {
  id: string;
  bossId: string;
  title: string;
  badgeTitle: string;
  level?: number;
  defeatedAt: number;
  jalaliDate: string;
}

export interface SingleBossProgress {
  level: number;
  currentHp: number;
  maxHp: number;
  defeatedCount: number;
  totalDamageDealt: number;
}

export interface BossFightState {
  activeBossId: string | null;
  currentHp: number;
  maxHp: number;
  shield: number; // 0..100
  maxShield: number;
  defeatedBossIds: string[];
  defeatedHistory: DefeatedBossRecord[];
  totalDamageDealt: number;
  lastShieldCheckDateKey?: string;
  /** Preserves remaining HP per bossId for legacy compatibility */
  savedBossHp?: Record<string, number>;
  /** V6 Parallel leveling combat state across all 6 bosses simultaneously */
  bossProgress?: Record<string, SingleBossProgress>;
  /** Number of defeats per bossId permanently locked by Night Reflection or irreversible mechanics */
  lockedDefeatedCounts?: Record<string, number>;
}

export interface StreakFreezeState {
  enabled: boolean;
  monthKey: string; // Jalali YYYY-MM
  usedDates: string[]; // Gregorian dateKeys where freeze was active
  monthlyQuota: number; // default 3
}

export type CardRarity = 'legendary' | 'epic' | 'rare' | 'common';
export type CardChestId = 'bronze' | 'silver' | 'gold';

export interface CardDrawProbabilities {
  legendary: number;
  epic: number;
  rare: number;
  common: number;
}

export interface CardCollectionAdminConfig {
  probabilities: CardDrawProbabilities;
  pityThreshold: number;
  version: number;
  updatedAt: number;
}

export interface DrawHistoryEntry {
  id: string;
  cardId: string;
  cardTitle: string;
  setId: string;
  rarity: CardRarity;
  isPity: boolean;
  drawnAt: number;
  jalaliDate: string;
  method?: 'chest_bronze' | 'chest_silver' | 'chest_gold' | 'ticket' | 'stardust';
  chestId?: CardChestId;
  chestCost?: number;
  effectiveProbabilities?: CardDrawProbabilities;
}

export interface CardCollectionState {
  collectedCardIds: string[];
  drawTickets: number;
  stardust: number;
  pityCounter: number;
  completedCountsBySet: Record<string, number>;
  claimedSetBonusIds: string[];
  claimedMilestoneIds?: string[];
  drawHistory: DrawHistoryEntry[];
  idempotencyKeys: string[];
  config: CardCollectionAdminConfig;
}

export const DEFAULT_CARD_DRAW_PROBABILITIES: CardDrawProbabilities = {
  legendary: 10,
  epic: 20,
  rare: 40,
  common: 30,
};

export const DEFAULT_CARD_PITY_THRESHOLD = 20;

export function createDefaultCardCollectionState(): CardCollectionState {
  return {
    collectedCardIds: [],
    drawTickets: 0,
    stardust: 0,
    pityCounter: 0,
    completedCountsBySet: {},
    claimedSetBonusIds: [],
    claimedMilestoneIds: [],
    drawHistory: [],
    idempotencyKeys: [],
    config: {
      probabilities: {...DEFAULT_CARD_DRAW_PROBABILITIES},
      pityThreshold: DEFAULT_CARD_PITY_THRESHOLD,
      version: 2,
      updatedAt: 0,
    },
  };
}

// --- Monthly Wheel of Life & Retrospective Evaluation ---

export interface WheelLifeDimension {
  id: string;
  label: string;
  color: string;
  icon?: AppIconName;
}

export const DEFAULT_LIFE_DIMENSIONS: WheelLifeDimension[] = [
  {id: 'dim_study', label: 'تحصیل و یادگیری', color: '#0ea5e9', icon: 'graduation'},
  {id: 'dim_health', label: 'سلامت و ورزش', color: '#10b981', icon: 'heart'},
  {id: 'dim_career', label: 'کار و تخصص', color: '#3b82f6', icon: 'briefcase'},
  {id: 'dim_spirit', label: 'معنویت و رشد فردی', color: '#8b5cf6', icon: 'sparkles'},
  {id: 'dim_finance', label: 'مالی و درآمد', color: '#f59e0b', icon: 'wallet'},
  {id: 'dim_relations', label: 'روابط و خانواده', color: '#ec4899', icon: 'star'},
  {id: 'dim_leisure', label: 'تفریح و آرامش', color: '#06b6d4', icon: 'coffee'},
];

export const DEFAULT_DIMENSION_ICON_BY_ID: Record<string, AppIconName> = {
  dim_study: 'graduation',
  dim_health: 'heart',
  dim_career: 'briefcase',
  dim_spirit: 'sparkles',
  dim_finance: 'wallet',
  dim_relations: 'star',
  dim_leisure: 'coffee',
};

export function getDimensionIcon(dim?: Partial<WheelLifeDimension> | null): AppIconName {
  if (dim?.icon) return dim.icon;
  if (dim?.id && DEFAULT_DIMENSION_ICON_BY_ID[dim.id]) {
    return DEFAULT_DIMENSION_ICON_BY_ID[dim.id];
  }
  const label = dim?.label ?? '';
  if (/درس|تحصیل|یادگیر|مطالع|کتاب|زبان|دانشگاه|کنکور/.test(label)) return 'graduation';
  if (/سلامت|ورزش|بدن|تندرست|خواب/.test(label)) return 'heart';
  if (/کار|شغل|تخصص|پروژه|حرفه/.test(label)) return 'briefcase';
  if (/مال|درآمد|پول|اقتصاد|سرمایه/.test(label)) return 'wallet';
  if (/معنو|رشد|ذهن|اخلاق|دین/.test(label)) return 'sparkles';
  if (/رابط|روابط|خانواده|دوست|اجتماع/.test(label)) return 'star';
  if (/تفریح|آرامش|استراحت|سفر|سرگرم/.test(label)) return 'coffee';
  return 'target';
}

export function resolveLifeDimensions(raw?: WheelLifeDimension[]): WheelLifeDimension[] {
  if (Array.isArray(raw) && raw.length > 0) {
    return raw.map((d) => ({
      id: d.id,
      label: d.label,
      color: d.color || '#3b82f6',
      icon: getDimensionIcon(d),
    }));
  }
  return DEFAULT_LIFE_DIMENSIONS.map((d) => ({...d}));
}

export interface MonthlyWheelScore extends WheelLifeDimension {
  score: number; // 1..10
}

export interface MonthlyLifeReview {
  monthKey: string; // Jalali YYYY-MM e.g. "1405-08"
  dimensions: MonthlyWheelScore[];
  positiveItems: string[];
  negativeItems: string[];
  lessonItems: string[];
  notes: string;
  voiceNoteId?: string;
  voiceNoteDurationSec?: number;
  voiceNoteMimeType?: string;
  voiceNoteCreatedAt?: number;
  updatedAt: number;
}

export type CoinTransactionStatus =
  | 'pending'
  | 'settled'
  | 'spendable'
  | 'spent'
  | 'reverted';

export type CoinTransactionCategory =
  | 'task'
  | 'subtask'
  | 'routine'
  | 'workout'
  | 'chelle'
  | 'habit'
  | 'perfect_day'
  | 'boss'
  | 'achievement'
  | 'focus'
  | 'reflection'
  | 'goal'
  | 'cards'
  | 'shop'
  | 'lootbox'
  | 'settlement';

export interface CoinTransaction {
  id: string;
  amount: number; // positive = earned, negative = spent or reverted
  status: CoinTransactionStatus;
  category: CoinTransactionCategory;
  title: string;
  dateKey: string;
  timestamp: number;
}

export interface PendingAchievementReward {
  id: string;
  title: string;
  xp: number;
  coins: number;
  dateKey: string;
  unlockedAt: number;
}

export interface GamificationState {
  totalXp: number;
  coins: number;
  pendingCoins: number;
  pendingAchievementCoins?: Record<string, PendingAchievementReward>;
  coinHistory?: CoinTransaction[];
  skills: SkillItem[];
  goals: GoalItem[];
  customMissedReasons: string[];
  shopItems: ShopRewardItem[];
  lootBoxes: LootBoxItem[];
  purchases: PurchaseRecord[];
  countdowns: CountdownItem[];
  presets: TaskPreset[];
  focusSessions: FocusSession[];
  unlockedAchievements: Record<string, number>; // achievementId -> unlocked timestamp
  customAchievements: CustomAchievement[];
  highResistanceDoneCount: number;
  profile: UserProfileCosmetics;
  // V4 RPG, Instant Habits, Boss Quests, Streak Freeze & Perfect Day Buff
  habits: InstantHabit[];
  characterClass: CharacterClassId;
  bossState: BossFightState;
  streakFreeze: StreakFreezeState;
  perfectDayBuffDateKey?: string;
  lastRecapClosedForDateKey?: string;
  strategistShieldUsedWeekKey?: string;
  // V5 Card Collection System (4-tier rarity, dynamic redistribution, 20-draw pity, stardust)
  cardCollection?: CardCollectionState;
  // V8 40-day strict consecutive vow tracker (چله)
  chelles?: ChelleItem[];
  // V9 Media/Study Lists, Unlimited Free Notes, Workouts, Two-Month Plans, Custom Reminders
  mediaLists?: MediaListItem[];
  freeNoteTopics?: FreeNoteTopic[];
  workouts?: WorkoutPlanItem[];
  futureDayPlans?: Record<string, FutureDayPlan>;
  customReminders?: CustomReminderItem[];
  // V10 Monthly Wheel of Life & Past Month Retrospective
  wheelDimensions?: WheelLifeDimension[];
  monthlyReviews?: Record<string, MonthlyLifeReview>;
}

export interface RewardConfig {
  easyXp: number;
  easyCoins: number;
  mediumXp: number;
  mediumCoins: number;
  hardXp: number;
  hardCoins: number;
  resistanceMediumMultiplier: number;
  resistanceHighMultiplier: number;
  reflectionXp: number;
  reflectionCoins: number;
}

export interface FocusConfig {
  pomodoroMinutes: number;
  breakMinutes: number;
  tomatoXpReward: number;
  tomatoCoinReward: number;
}

// --- Settings & Theme Types ---

export type ThemeMode = 'light' | 'dark' | 'amoled' | 'system';

export type AccentPresetId =
  | 'ocean'
  | 'violet'
  | 'emerald'
  | 'sunset'
  | 'rosegold'
  | 'crimson'
  | 'amber'
  | 'silver'
  | 'custom'
  | 'prestige_turquoise'
  | 'prestige_lavender'
  | 'prestige_copper'
  | 'prestige_arctic'
  | 'prestige_obsidian_rose'
  | 'prestige_matrix'
  | 'prestige_amethyst'
  | 'prestige_solar_emperor'
  | 'prestige_royal_gold'
  | 'prestige_cyberpunk'
  | 'prestige_night_emerald'
  | 'prestige_dark_ruby';

export type FontFamilyId = 'vazirmatn' | 'ibm' | 'rubik' | 'naskh';
export type FontSizeLevel = 'sm' | 'md' | 'lg' | 'xl';
export type NumeralSystem = 'fa' | 'en';
export type BorderRadiusLevel = 'sharp' | 'medium' | 'round' | 'pill';
export type DensityLevel = 'compact' | 'standard' | 'relaxed';

export type LockType = 'pin4' | 'pin6' | 'password';
export type AutoLockOption = 0 | 1 | 5 | -1; // 0 = immediate on leave, -1 = only on reopen

export interface AppLockConfig {
  enabled: boolean;
  lockType: LockType;
  passwordHash: string;
  salt: string;
  securityQuestion: string;
  securityAnswerHash: string;
  recoveryKeyHash: string;
  autoLockMinutes: AutoLockOption;
}

export interface AppSettings {
  themeMode: ThemeMode;
  accentPreset: AccentPresetId;
  customAccentHex: string;
  fontSize: FontSizeLevel;
  fontFamily: FontFamilyId;
  numeralSystem: NumeralSystem;
  borderRadius: BorderRadiusLevel;
  density: DensityLevel;
  glassmorphism: boolean;
  performanceMode: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  includeRoutinesInProgress: boolean;
  autoCarryOver: boolean;
  defaultNotifyMinutes: number;
  permanentNotifMode: PermanentNotifMode;
  appLock: AppLockConfig;
  // V2 Gamification & Focus Settings
  gamificationEnabled: boolean;
  rewardConfig: RewardConfig;
  focusConfig: FocusConfig;
  // V3 Native / Offline Backup & Onboarding
  autoDailyBackup: boolean;
  onboardingCompleted: boolean;
  lastAutoBackupAt?: number;
  // V4 Logical Day Start & Weekly Off-Days
  dayStartHour: number; // 0..6 (00:00 to 06:00)
  weeklyOffDays: number[]; // 0=شنبه .. 6=جمعه
  manualDateOffsetDays: number; // Signed day offset from automatic logical today (0 = auto)
  // V5 Edge-to-Edge Fullscreen (Android notch/punch-hole support)
  fullscreen?: boolean;
}

export interface ExportedVoiceNoteRecord {
  id: string;
  dateKey: string;
  mimeType: string;
  durationSec: number;
  sizeBytes: number;
  createdAt: number;
  base64Data: string;
}

export interface BackupPayload {
  app: 'roozdar';
  version: number;
  exportedAt: string;
  jalaliDate: string;
  days: Record<string, DayRecord>;
  routines: RoutineItem[];
  settings: AppSettings;
  gamification?: GamificationState;
  aiCoachConfig?: unknown;
  aiCoachConversations?: unknown[];
  voiceNotes?: ExportedVoiceNoteRecord[];
  widgetPreferences?: Record<string, string>;
  extraPreferences?: Record<string, string>;
}

export interface ToastRewardPayload {
  xp?: number;
  coins?: number;
  numeralSystem: NumeralSystem;
  prefix?: string;
  suffix?: string;
  placement?: 'title' | 'message';
}

export interface InAppToast {
  id: string;
  title: string;
  message?: string;
  reward?: ToastRewardPayload;
  type: 'info' | 'success' | 'warning' | 'reminder' | 'error' | 'reward';
  createdAt: number;
}

export interface AccentPreset {
  id: 'ocean';
  label: string;
  hex: string;
}

export const ACCENT_PRESETS: AccentPreset[] = [
  {id: 'ocean', label: 'آبی اقیانوسی (پیش‌فرض)', hex: '#2563eb'},
];

export const PRIORITY_META: Record<
  TaskPriority,
  {label: string; shortLabel: string; color: string; bg: string; desc: string}
> = {
  urgent_important: {
    label: 'فوری و مهم',
    shortLabel: 'فوری و مهم',
    color: '#ef4444',
    bg: 'rgba(239, 68, 68, 0.16)',
    desc: 'همین الان انجام بده',
  },
  urgent: {
    label: 'فوری و غیرمهم',
    shortLabel: 'فوری',
    color: '#f97316',
    bg: 'rgba(249, 115, 22, 0.16)',
    desc: 'سریع و جمع‌وجور انجام بده',
  },
  important: {
    label: 'مهم و غیرفوری',
    shortLabel: 'مهم',
    color: '#eab308',
    bg: 'rgba(234, 179, 8, 0.16)',
    desc: 'برنامه‌ریزی و تمرکز عمیق',
  },
  normal: {
    label: 'عادی',
    shortLabel: 'عادی',
    color: '#10b981',
    bg: 'rgba(16, 185, 129, 0.15)',
    desc: 'در وقت آزاد یا کم‌فشار',
  },
};

export const DIFFICULTY_META: Record<TaskDifficulty, {label: string; shortLabel: string}> = {
  easy: {label: 'ساده', shortLabel: 'ساده'},
  medium: {label: 'متوسط', shortLabel: 'متوسط'},
  hard: {label: 'سخت', shortLabel: 'سخت'},
};

export const RESISTANCE_META: Record<
  MentalResistance,
  {label: string; shortLabel: string; desc: string}
> = {
  none: {label: 'ندارم', shortLabel: 'بدون مقاومت', desc: 'شروعش راحت است'},
  medium: {label: 'متوسط', shortLabel: 'مقاومت متوسط', desc: 'کمی سخت یا کسل‌کننده است'},
  high: {label: 'زیاد', shortLabel: 'شجاعت بالا', desc: 'استرس‌زا یا بسیار سخت برای شروع'},
};

export const MOOD_OPTIONS: Array<{level: MoodLevel; emoji: string; label: string}> = [
  {level: 1, emoji: '😫', label: 'خیلی سخت'},
  {level: 2, emoji: '😕', label: 'کم‌انرژی'},
  {level: 3, emoji: '😐', label: 'معمولی'},
  {level: 4, emoji: '🙂', label: 'خوب و مفید'},
  {level: 5, emoji: '🤩', label: 'فوق‌العاده'},
];

export const NOTIFY_PRESETS: Array<{minutes: number; label: string}> = [
  {minutes: 0, label: 'دقیقاً سر وقت'},
  {minutes: 5, label: '۵ دقیقه قبل'},
  {minutes: 10, label: '۱۰ دقیقه قبل'},
  {minutes: 15, label: '۱۵ دقیقه قبل'},
  {minutes: 30, label: '۳۰ دقیقه قبل'},
  {minutes: 60, label: '۱ ساعت قبل'},
];

export const DEFAULT_REWARD_CONFIG: RewardConfig = {
  easyXp: 10,
  easyCoins: 5,
  mediumXp: 20,
  mediumCoins: 12,
  hardXp: 35,
  hardCoins: 25,
  resistanceMediumMultiplier: 1.3,
  resistanceHighMultiplier: 1.6,
  reflectionXp: 25,
  reflectionCoins: 15,
};

export const DEFAULT_FOCUS_CONFIG: FocusConfig = {
  pomodoroMinutes: 25,
  breakMinutes: 5,
  tomatoXpReward: 20,
  tomatoCoinReward: 15,
};

export const DEFAULT_SKILLS: SkillItem[] = [];

export const DEFAULT_SHOP_ITEMS: ShopRewardItem[] = [];

export const DEFAULT_LOOT_BOXES: LootBoxItem[] = [];

export const DEFAULT_PRESETS: TaskPreset[] = [];

export const DEFAULT_USER_PROFILE: UserProfileCosmetics = {
  displayName: 'کاربر',
  ownedIds: ['av_steel_hoodie', 'fr_none', 'bn_minimal', 'ef_classic', 'ai_royal_blue'],
  equippedAvatar: 'av_steel_hoodie',
  equippedFrame: 'fr_none',
  equippedTitle: 'lvl_title_1',
  equippedBanner: 'bn_minimal',
  equippedEffect: 'ef_classic',
  equippedAppIcon: 'ai_royal_blue',
};

export function createDefaultBossProgressMap(): Record<string, SingleBossProgress> {
  const map: Record<string, SingleBossProgress> = {};
  for (const b of BOSS_CATALOG) {
    map[b.id] = {
      level: 1,
      currentHp: b.maxHp,
      maxHp: b.maxHp,
      defeatedCount: 0,
      totalDamageDealt: 0,
    };
  }
  return map;
}

export function createDefaultBossState(): BossFightState {
  return {
    activeBossId: null,
    currentHp: 0,
    maxHp: 0,
    shield: 100,
    maxShield: 100,
    defeatedBossIds: [],
    defeatedHistory: [],
    totalDamageDealt: 0,
    bossProgress: createDefaultBossProgressMap(),
    lockedDefeatedCounts: {},
  };
}

export function createDefaultStreakFreezeState(monthKey = ''): StreakFreezeState {
  return {
    enabled: false,
    monthKey,
    usedDates: [],
    monthlyQuota: 3,
  };
}

export function createDefaultGamificationState(): GamificationState {
  return {
    totalXp: 0,
    coins: 0,
    pendingCoins: 0,
    pendingAchievementCoins: {},
    coinHistory: [],
    skills: [],
    goals: [],
    customMissedReasons: [],
    shopItems: [],
    lootBoxes: [],
    purchases: [],
    countdowns: [],
    presets: [],
    focusSessions: [],
    unlockedAchievements: {},
    customAchievements: [],
    highResistanceDoneCount: 0,
    profile: {
      ...DEFAULT_USER_PROFILE,
      ownedIds: [...DEFAULT_USER_PROFILE.ownedIds],
    },
    habits: [],
    characterClass: 'warrior',
    bossState: createDefaultBossState(),
    streakFreeze: createDefaultStreakFreezeState(),
    cardCollection: createDefaultCardCollectionState(),
    chelles: [],
    mediaLists: [],
    freeNoteTopics: [],
    workouts: [],
    futureDayPlans: {},
    customReminders: [],
  };
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  themeMode: 'system',
  accentPreset: 'ocean',
  customAccentHex: '#0284c7',
  fontSize: 'md',
  fontFamily: 'vazirmatn',
  numeralSystem: 'fa',
  borderRadius: 'medium',
  density: 'standard',
  glassmorphism: true,
  performanceMode: true,
  soundEnabled: true,
  hapticsEnabled: true,
  includeRoutinesInProgress: true,
  autoCarryOver: false,
  defaultNotifyMinutes: 10,
  permanentNotifMode: 'both',
  appLock: {
    enabled: false,
    lockType: 'pin4',
    passwordHash: '',
    salt: '',
    securityQuestion: '',
    securityAnswerHash: '',
    recoveryKeyHash: '',
    autoLockMinutes: 5,
  },
  gamificationEnabled: true,
  rewardConfig: {...DEFAULT_REWARD_CONFIG},
  focusConfig: {...DEFAULT_FOCUS_CONFIG},
  autoDailyBackup: true,
  onboardingCompleted: false,
  dayStartHour: 0,
  weeklyOffDays: [],
  manualDateOffsetDays: 0,
  fullscreen: true,
};

export function splitLegacyBulletText(text?: string): string[] {
  if (!text || typeof text !== 'string') return [];
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-•*·]+\s*/, '').trim())
    .filter(Boolean);
}

export function getReflectionVoiceNotes(
  raw?: Partial<NightReflection> | null
): VoiceNoteAttachment[] {
  if (!raw || typeof raw !== 'object') return [];
  const seen = new Set<string>();
  const out: VoiceNoteAttachment[] = [];

  if (Array.isArray(raw.voiceNotes)) {
    for (const item of raw.voiceNotes) {
      if (!item || typeof item !== 'object') continue;
      const id = typeof item.id === 'string' ? item.id.trim() : '';
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push({
        id,
        durationSec:
          typeof item.durationSec === 'number' &&
          Number.isFinite(item.durationSec) &&
          item.durationSec >= 0
            ? Math.round(item.durationSec)
            : 0,
        mimeType:
          typeof item.mimeType === 'string' && item.mimeType.trim().length > 0
            ? item.mimeType.trim()
            : undefined,
        createdAt:
          typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
            ? item.createdAt
            : undefined,
      });
    }
  }

  const legacyId =
    typeof raw.voiceNoteId === 'string' && raw.voiceNoteId.trim().length > 0
      ? raw.voiceNoteId.trim()
      : '';
  if (legacyId && !seen.has(legacyId)) {
    seen.add(legacyId);
    out.unshift({
      id: legacyId,
      durationSec:
        typeof raw.voiceNoteDurationSec === 'number' &&
        Number.isFinite(raw.voiceNoteDurationSec) &&
        raw.voiceNoteDurationSec >= 0
          ? Math.round(raw.voiceNoteDurationSec)
          : 0,
      mimeType:
        typeof raw.voiceNoteMimeType === 'string' && raw.voiceNoteMimeType.trim().length > 0
          ? raw.voiceNoteMimeType.trim()
          : undefined,
      createdAt:
        typeof raw.voiceNoteCreatedAt === 'number' && Number.isFinite(raw.voiceNoteCreatedAt)
          ? raw.voiceNoteCreatedAt
          : undefined,
    });
  }

  return out;
}

export function normalizeReflection(raw?: Partial<NightReflection>): NightReflection {
  const safe = raw && typeof raw === 'object' ? raw : {};
  const positiveItems = Array.isArray(safe.positiveItems)
    ? safe.positiveItems.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).map((s) => s.trim())
    : splitLegacyBulletText(safe.strengths);
  const negativeItems = Array.isArray(safe.negativeItems)
    ? safe.negativeItems.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).map((s) => s.trim())
    : splitLegacyBulletText(safe.weaknesses);
  const lessonItems = Array.isArray(safe.lessonItems)
    ? safe.lessonItems.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).map((s) => s.trim())
    : splitLegacyBulletText(safe.lesson);
  const gratitudeItems = Array.isArray(safe.gratitudeItems)
    ? safe.gratitudeItems.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).map((s) => s.trim())
    : [];

  const voiceNotes = getReflectionVoiceNotes(safe);
  const primaryVoice = voiceNotes[0];

  return {
    mood:
      safe.mood === 1 || safe.mood === 2 || safe.mood === 3 || safe.mood === 4 || safe.mood === 5
        ? safe.mood
        : null,
    lesson: lessonItems.join('\n'),
    strengths: positiveItems.join('\n'),
    weaknesses: negativeItems.join('\n'),
    notes: typeof safe.notes === 'string' ? safe.notes : '',
    positiveItems,
    negativeItems,
    lessonItems,
    gratitudeItems,
    voiceNoteId: primaryVoice?.id,
    voiceNoteDurationSec: primaryVoice ? primaryVoice.durationSec : undefined,
    voiceNoteMimeType: primaryVoice?.mimeType,
    voiceNoteCreatedAt: primaryVoice?.createdAt,
    voiceNotes: voiceNotes.length > 0 ? voiceNotes : undefined,
    savedAt: typeof safe.savedAt === 'number' ? safe.savedAt : undefined,
  };
}

export function createEmptyReflection(): NightReflection {
  return {
    mood: null,
    lesson: '',
    strengths: '',
    weaknesses: '',
    notes: '',
    positiveItems: [],
    negativeItems: [],
    lessonItems: [],
    gratitudeItems: [],
  };
}

export function createDefaultSchedule(defaultNotifyMinutes = 10): TaskSchedule {
  return {
    mode: 'none',
    startTime: '09:00',
    endTime: '10:30',
    notifyEnabled: false,
    notifyBeforeMinutes: defaultNotifyMinutes,
    reminders: [defaultNotifyMinutes],
  };
}

/**
 * Normalizes legacy single notifyBeforeMinutes into an array of up to 5 sorted reminders.
 */
export function getScheduleReminders(schedule: TaskSchedule): number[] {
  if (Array.isArray(schedule.reminders) && schedule.reminders.length > 0) {
    const unique = Array.from(
      new Set(
        schedule.reminders
          .filter((m) => typeof m === 'number' && Number.isFinite(m) && m >= 0)
          .map((m) => Math.round(m))
      )
    );
    return unique.sort((a, b) => b - a).slice(0, 5);
  }
  const fallback =
    typeof schedule.notifyBeforeMinutes === 'number' && schedule.notifyBeforeMinutes >= 0
      ? Math.round(schedule.notifyBeforeMinutes)
      : 0;
  return [fallback];
}

export const SPOTLIGHT_TOUR_STORAGE_KEY = 'roozdar_spotlight_tour_v1_done';

