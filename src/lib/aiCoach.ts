import {
  BOSS_CATALOG,
  DIFFICULTY_META,
  DayRecord,
  GOAL_HORIZON_META,
  GamificationState,
  HABIT_POLARITY_META,
  MOOD_OPTIONS,
  PRIORITY_META,
  RESISTANCE_META,
  RoutineItem,
  AppSettings,
  normalizeReflection,
} from '../types';
import {
  formatFullPersianDate,
  formatShortPersianDate,
  pad2,
  shiftDateKey,
  toEnglishDigits,
} from './jalali';
import {computeGoalEffortStats} from './goals';
import {
  computeStreaksAndSummary,
  getDayProtectionStatus,
  getOverallLevelInfo,
  getSkillLevelInfo,
  getTaskDelayInfo,
  normalizeStreakFreezeState,
} from './gamification';
import {getActiveRoutinesForDate} from './stats';
import {
  getNetworkPreflightError,
  isAppOnline,
  sleepWithAbort,
} from './network';
import {
  DEFAULT_AI_MAX_TOKENS,
  buildChatCompletionsUrl,
  buildModelsUrl,
  getActiveAIConnection,
  makeModelEntryKey,
  normalizeTime24,
  resolveActionDateKey,
  sanitizeMessageForDisplay,
  setBenchmarkResult,
  stripPartialActionBlockForPreview,
  stripReasoningBlocks,
  type AIActionType,
  type AIBenchmarkResult,
  type AIBenchmarkStatus,
  type AIChatMessage,
  type AICoachConfig,
  type AIPinnedModelEntry,
  type AIProposedAction,
} from './aiCoachMeta';
export * from './aiCoachMeta';

const VALID_ACTION_TYPES = new Set<AIActionType>([
  'add_task',
  'update_task',
  'delete_task',
  'toggle_task',
  'carry_task_to_tomorrow',
  'add_missed_reason',
  'add_goal',
  'update_goal',
  'toggle_goal_milestone',
  'complete_goal',
  'add_routine',
  'toggle_routine',
  'add_habit',
  'add_custom_reward',
  'add_skill',
  'add_countdown',
  'add_preset',
  'update_night_reflection',
  'start_focus',
  'navigate',
]);

// --- Token-Optimized Real App Context Builder ---

export interface BuildAIContextInput {
  todayKey: string;
  days: Record<string, DayRecord>;
  routines: RoutineItem[];
  gamification: GamificationState;
  settings: AppSettings;
  config: AICoachConfig;
}

export function buildAIContext({
  todayKey,
  days,
  routines,
  gamification,
  settings,
  config,
}: BuildAIContextInput): string {
  const now = new Date();
  const nowTime24 = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
  const tomorrowKey = shiftDateKey(todayKey, 1);
  const dayAfterKey = shiftDateKey(todayKey, 2);

  const todayFullFa = formatFullPersianDate(todayKey, 'en');
  const tomorrowFullFa = formatFullPersianDate(tomorrowKey, 'en');
  const dayAfterFullFa = formatFullPersianDate(dayAfterKey, 'en');

  const skillMap = new Map(gamification.skills.map((s) => [s.id, s]));
  const goalMap = new Map(gamification.goals.map((g) => [g.id, g]));

  const personaPrompt =
    config.persona === 'strict'
      ? 'لحن تو باید «جدی، منظم، قاطع و بدون تعارف» باشد؛ مستقیم سراغ راه‌حل عملی و نظم‌دهی برو.'
      : config.persona === 'analytical'
      ? 'لحن تو باید «تحلیلگر، داده‌محور، کوتاه و خلاصه» باشد؛ با بولت‌پوینت‌های شفاف و آمار دقیق پاسخ بده.'
      : 'لحن تو باید «دوستانه، انگیزشی، همدل و واقع‌بین» باشد؛ کاربر را همراهی کن و قدم‌های کوچک قابل اجرا پیشنهاد بده.';

  const sections: string[] = [];

  sections.push(
    [
      'تو «مربی هوشمند روزدار» هستی؛ یک دستیار و مربی بهره‌وری فارسی‌زبان که روی داده‌های واقعی اپلیکیشن کاربر کار می‌کند.',
      personaPrompt,
      'قوانین قطعی:',
      '1. همیشه به فارسی روان، منظم و قابل خواندن پاسخ بده.',
      '2. تمام ساعت‌ها باید فقط و فقط در قالب ۲۴ ساعته HH:mm باشند (مثل 09:00 یا 18:30). هرگز از AM یا PM استفاده نکن.',
      `3. برای ساخت یا ویرایش کارها، فیلد "dateKey" باید دقیقاً کلید میلادی YYYY-MM-DD باشد (امروز="${todayKey}"، فردا="${tomorrowKey}"). هرگز تاریخ شمسی در dateKey نگذار.`,
      '4. فقط بر اساس داده‌هایی که در بخش وضعیت کاربر آمده تحلیل کن و آمار خیالی نساز. اگر دسترسی به بخشی خاموش است، محترمانه بگو که در تنظیمات حریم خصوصی خاموش است.',
    ].join('\n')
  );

  sections.push(
    [
      '=== تاریخ و زمان دقیق فعلی ===',
      `امروز: ${todayFullFa} | کلید داخلی dateKey="${todayKey}"`,
      `فردا: ${tomorrowFullFa} | کلید داخلی dateKey="${tomorrowKey}"`,
      `پس‌فردا: ${dayAfterFullFa} | کلید داخلی dateKey="${dayAfterKey}"`,
      `ساعت فعلی (۲۴ ساعته): ${nowTime24}`,
    ].join('\n')
  );

  // 1. Tasks & Routines Context
  if (config.privacy.tasksAndRoutines) {
    const formatTaskLine = (t: DayRecord['tasks'][number]) => {
      const status = t.completed ? '✓' : '○';
      const time =
        t.schedule.mode === 'range'
          ? ` [${t.schedule.startTime}-${t.schedule.endTime}]`
          : t.schedule.mode === 'exact'
          ? ` [${t.schedule.startTime}]`
          : '';
      const pri = t.priority ? PRIORITY_META[t.priority]?.shortLabel : 'عادی';
      const diff = t.difficulty ? DIFFICULTY_META[t.difficulty]?.shortLabel : 'متوسط';
      const res =
        t.resistance && t.resistance !== 'none'
          ? ` | مقاومت:${RESISTANCE_META[t.resistance].shortLabel}`
          : '';
      const sk = t.skillId && skillMap.has(t.skillId) ? ` | مهارت:${skillMap.get(t.skillId)?.name}` : '';
      const gl = t.goalId && goalMap.has(t.goalId) ? ` | هدف:${goalMap.get(t.goalId)?.title}` : '';
      const sub =
        t.subtasks.length > 0
          ? ` | زیرمجموعه:${t.subtasks.filter((s) => s.completed).length}/${t.subtasks.length}`
          : '';
      const miss =
        t.missedReasons && t.missedReasons.length > 0
          ? ` | دلیل انجام‌نشدن:${t.missedReasons.join('، ')}`
          : '';
      return `- ${status} id="${t.id}" | ${t.title}${time} | اولویت:${pri} | سختی:${diff}${res}${sk}${gl}${sub}${miss}`;
    };

    const todayRec = days[todayKey];
    const tomorrowRec = days[tomorrowKey];
    const activeTodayRoutines = getActiveRoutinesForDate(todayKey, routines);

    const taskLines: string[] = ['=== کارهای روزانه و روتین‌ها ==='];
    if (todayRec && todayRec.tasks.length > 0) {
      taskLines.push(`کارهای امروز (${todayKey}):`);
      todayRec.tasks.slice(0, 25).forEach((t) => taskLines.push(formatTaskLine(t)));
    } else {
      taskLines.push(`کارهای امروز (${todayKey}): هنوز کاری ثبت نشده.`);
    }

    if (tomorrowRec && tomorrowRec.tasks.length > 0) {
      taskLines.push(`کارهای فردا (${tomorrowKey}):`);
      tomorrowRec.tasks.slice(0, 20).forEach((t) => taskLines.push(formatTaskLine(t)));
    } else {
      taskLines.push(`کارهای فردا (${tomorrowKey}): خالی.`);
    }

    if (activeTodayRoutines.length > 0) {
      taskLines.push('روتین‌های فعال امروز:');
      activeTodayRoutines.slice(0, 15).forEach((r) => {
        const done = Boolean(todayRec?.routineCompletions?.[r.id]);
        const time =
          r.schedule.mode === 'range'
            ? ` [${r.schedule.startTime}-${r.schedule.endTime}]`
            : r.schedule.mode === 'exact'
            ? ` [${r.schedule.startTime}]`
            : '';
        taskLines.push(`- ${done ? '✓' : '○'} routineId="${r.id}" | ${r.title}${time}`);
      });
    }

    // Recent uncompleted tasks from previous 7 days
    const missedRecent: string[] = [];
    for (let offset = 1; offset <= 7; offset++) {
      const dk = shiftDateKey(todayKey, -offset);
      const rec = days[dk];
      if (!rec) continue;
      for (const t of rec.tasks) {
        if (!t.completed && !t.carriedOverToTomorrow) {
          const reasons =
            t.missedReasons && t.missedReasons.length > 0
              ? ` (دلیل: ${t.missedReasons.join('، ')})`
              : '';
          missedRecent.push(`- ${formatShortPersianDate(dk, 'en')} (${dk}) | id="${t.id}" | ${t.title}${reasons}`);
        }
      }
      if (missedRecent.length >= 12) break;
    }
    if (missedRecent.length > 0) {
      taskLines.push('کارهای تیک‌نخورده و عقب‌افتاده ۷ روز گذشته:');
      taskLines.push(...missedRecent.slice(0, 12));
    }

    // Instant Bipolar Habits & Mental Monster / Stale Tasks Summary
    const activeHabits = (gamification.habits ?? []).filter((h) => h.active);
    if (activeHabits.length > 0) {
      taskLines.push('عادت‌های لحظه‌ای (+/-) و آمار امروز:');
      activeHabits.slice(0, 15).forEach((h) => {
        const c = todayRec?.habitCounts?.[h.id] ?? {pos: 0, neg: 0};
        taskLines.push(
          `- habitId="${h.id}" | ${h.title} (${HABIT_POLARITY_META[h.polarity].shortLabel}، سختی:${DIFFICULTY_META[h.difficulty].shortLabel}) | امروز: +${c.pos} / -${c.neg} | امتیاز مومنتوم:${h.score}`
        );
      });
    }

    const monsterOrStale = (todayRec?.tasks ?? [])
      .filter((t) => !t.completed)
      .map((t) => ({task: t, delay: getTaskDelayInfo(t, todayKey)}))
      .filter((x) => x.delay.stage === 'monster' || x.delay.stage === 'stale');
    if (monsterOrStale.length > 0) {
      taskLines.push('کارهای «هیولای ذهنی» و «فرسوده» (نیازمند توجه فوری):');
      monsterOrStale.forEach(({task, delay}) => {
        taskLines.push(`- id="${task.id}" | ${task.title} | ${delay.label}`);
      });
    }

    sections.push(taskLines.join('\n'));
  } else {
    sections.push('=== کارهای روزانه و روتین‌ها ===\n[دسترسی در تنظیمات حریم خصوصی غیرفعال است]');
  }

  // 2. Goals, Skills & Profile Context
  if (config.privacy.goalsAndSkills) {
    const levelInfo = getOverallLevelInfo(gamification.totalXp);
    const summary = computeStreaksAndSummary(
      days,
      routines,
      settings.includeRoutinesInProgress,
      gamification,
      todayKey,
      {weeklyOffDays: settings.weeklyOffDays}
    );
    const freeze = normalizeStreakFreezeState(gamification.streakFreeze, todayKey);
    const remFreeze = Math.max(0, freeze.monthlyQuota - freeze.usedDates.length);
    const prot = getDayProtectionStatus(todayKey, settings.weeklyOffDays, freeze);
    const perfectBuffOn = gamification.perfectDayBuffDateKey === todayKey;
    const boss = gamification.bossState;
    const bossSummaryLines = BOSS_CATALOG.map((b) => {
      const bp = boss?.bossProgress?.[b.id];
      const lvl = bp?.level ?? 1;
      const curHp = bp?.currentHp ?? b.maxHp;
      const mHp = bp?.maxHp ?? b.maxHp;
      return `${b.title} (سطح ${lvl}: ${curHp}/${mHp} HP)`;
    }).join(' | ');

    const gsLines: string[] = [
      '=== اهداف چندبازه، مهارت‌ها و وضعیت رشد ===',
      `پروفایل: نام="${gamification.profile.displayName}" | سطح=${levelInfo.level} (${levelInfo.title} · ${levelInfo.stage.label}) | XP=${gamification.totalXp} | سکه=${gamification.coins} | استریک کارها=${summary.taskStreak} روز | استریک شبانه=${summary.reflectionStreak} روز`,
      `وضعیت روز منطقی و محافظت: شروع روز=${pad2(settings.dayStartHour ?? 0)}:00 | باف روز بی‌نقص امروز=${perfectBuffOn ? 'فعال (+۲۰٪ XP و سکه)' : 'غیرفعال'} | محافظت امروز=${prot.isProtected ? (prot.reason === 'off_day' ? 'روز تعطیل هفتگی' : 'حالت استراحت/فریز') : 'عادی'} | سهمیه فریز ماهانه=${remFreeze} از ${freeze.monthlyQuota}`,
      `میدان نبرد هم‌زمان با باس‌ها (پیروزی‌ها=${boss?.defeatedHistory?.length ?? 0} | دمیج کل=${boss?.totalDamageDealt ?? 0}): ${bossSummaryLines}`,
    ];

    const activeGoals = gamification.goals.filter((g) => g.status === 'active');
    if (activeGoals.length > 0) {
      gsLines.push('اهداف فعال:');
      activeGoals.slice(0, 15).forEach((g) => {
        const stats = computeGoalEffortStats(
          g,
          days,
          routines,
          gamification.focusSessions,
          todayKey,
          gamification.chelles ?? [],
          gamification.workouts ?? []
        );
        const hLabel = GOAL_HORIZON_META[g.horizon]?.shortLabel ?? g.horizon;
        const pct = stats.progressPercent !== null ? `${stats.progressPercent}%` : 'آزاد';
        const attn = stats.needsAttention
          ? ` ⚠️ بدون فعالیت برای ${stats.daysSinceLastActivity} روز`
          : '';
        const deadline = g.targetDateKey
          ? ` | سررسید:${formatShortPersianDate(g.targetDateKey, 'en')} (${g.targetDateKey})`
          : '';
        gsLines.push(
          `- goalId="${g.id}" | ${g.title} (${hLabel}) | پیشرفت:${pct} (${stats.progressLabel}) | تمرکز:${stats.focusMinutes}دقیقه${deadline}${attn}`
        );
        const pendingMilestones = g.milestones.filter((m) => !m.completed).slice(0, 5);
        if (pendingMilestones.length > 0) {
          gsLines.push(
            `  مراحل باقی‌مانده: ${pendingMilestones.map((m) => `[milestoneId="${m.id}": ${m.title}]`).join('، ')}`
          );
        }
      });
    } else {
      gsLines.push('اهداف فعال: هیچ هدف فعالی ثبت نشده.');
    }

    if (gamification.skills.length > 0) {
      gsLines.push('مهارت‌ها (Skills):');
      gamification.skills.slice(0, 20).forEach((sk) => {
        const sLvl = getSkillLevelInfo(sk.xp);
        gsLines.push(
          `- skillId="${sk.id}" | ${sk.name} | سطح ${sLvl.level} (${sk.completedCount} کار تکمیل‌شده)`
        );
      });
    } else {
      gsLines.push('مهارت‌ها: هنوز مهارتی تعریف نشده.');
    }

    if (gamification.countdowns.length > 0) {
      gsLines.push('شمارش معکوس رویدادهای پیش‌رو:');
      gamification.countdowns.slice(0, 8).forEach((cd) => {
        gsLines.push(`- ${cd.title} -> ${formatShortPersianDate(cd.targetDateKey, 'en')} (${cd.targetDateKey})`);
      });
    }

    sections.push(gsLines.join('\n'));
  } else {
    sections.push('=== اهداف چندبازه و مهارت‌ها ===\n[دسترسی در تنظیمات حریم خصوصی غیرفعال است]');
  }

  // 3. Obstacles Analysis & Focus Stats Context
  if (config.privacy.obstaclesAndFocus) {
    const min30Key = shiftDateKey(todayKey, -29);
    const min7Key = shiftDateKey(todayKey, -6);

    const reasonCounts = new Map<string, number>();
    const reasonByGoal = new Map<string, number>();
    const reasonBySkill = new Map<string, number>();
    let missedTasks30 = 0;
    let diagnosedTasks30 = 0;

    let focus7 = 0;
    let focus30 = 0;

    for (const rec of Object.values(days)) {
      if (rec.dateKey < min30Key) continue;
      const mins = rec.focusMinutes ?? 0;
      focus30 += mins;
      if (rec.dateKey >= min7Key) focus7 += mins;

      for (const t of rec.tasks) {
        if (t.completed) continue;
        missedTasks30 += 1;
        if (t.missedReasons && t.missedReasons.length > 0) {
          diagnosedTasks30 += 1;
          for (const reason of t.missedReasons) {
            reasonCounts.set(reason, (reasonCounts.get(reason) ?? 0) + 1);
            if (t.goalId && goalMap.has(t.goalId)) {
              const gTitle = goalMap.get(t.goalId)!.title;
              reasonByGoal.set(gTitle, (reasonByGoal.get(gTitle) ?? 0) + 1);
            }
            if (t.skillId && skillMap.has(t.skillId)) {
              const sName = skillMap.get(t.skillId)!.name;
              reasonBySkill.set(sName, (reasonBySkill.get(sName) ?? 0) + 1);
            }
          }
        }
      }
    }

    const totalMentions = Array.from(reasonCounts.values()).reduce((a, b) => a + b, 0);
    const rankedReasons = Array.from(reasonCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7);

    const obsLines: string[] = [
      '=== آمار آسیب‌شناسی موانع و تمرکز (۳۰ روز اخیر) ===',
      `زمان تمرکز ثبت‌شده: ۷ روز اخیر=${focus7} دقیقه | ۳۰ روز اخیر=${focus30} دقیقه | تعداد کل جلسات تمرکز=${gamification.focusSessions.length}`,
      `کارهای انجام‌نشده ۳۰ روز اخیر: ${missedTasks30} (تعداد دارای برچسب دلیل: ${diagnosedTasks30})`,
    ];

    if (rankedReasons.length > 0) {
      obsLines.push('پرتکرارترین موانع:');
      rankedReasons.forEach(([reason, count]) => {
        const pct = totalMentions > 0 ? Math.round((count / totalMentions) * 100) : 0;
        obsLines.push(`- «${reason}»: ${count} بار (${pct}%)`);
      });
    } else {
      obsLines.push('پرتکرارترین موانع: هنوز دلیلی در بخش آسیب‌شناسی شبانه ثبت نشده است.');
    }

    const topHitGoals = Array.from(reasonByGoal.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    if (topHitGoals.length > 0) {
      obsLines.push(
        `اهداف دارای بیشترین مانع: ${topHitGoals.map(([k, v]) => `${k} (${v})`).join('، ')}`
      );
    }

    const topHitSkills = Array.from(reasonBySkill.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    if (topHitSkills.length > 0) {
      obsLines.push(
        `مهارت‌های دارای بیشترین مانع: ${topHitSkills.map(([k, v]) => `${k} (${v})`).join('، ')}`
      );
    }

    sections.push(obsLines.join('\n'));
  } else {
    sections.push('=== آمار آسیب‌شناسی موانع و تمرکز ===\n[دسترسی در تنظیمات حریم خصوصی غیرفعال است]');
  }

  // 4. Night Reflections & Gratitude (Opt-in ONLY; default OFF)
  if (config.privacy.nightReflections) {
    const refLines: string[] = ['=== گزارش‌های شبانه و شکرگزاری (۷ روز اخیر) ==='];
    let foundAny = false;
    for (let offset = 0; offset < 7; offset++) {
      const dk = shiftDateKey(todayKey, -offset);
      const rec = days[dk];
      if (!rec) continue;
      const r = normalizeReflection(rec.reflection);
      const hasAny =
        r.mood !== null ||
        (r.positiveItems?.length ?? 0) > 0 ||
        (r.negativeItems?.length ?? 0) > 0 ||
        (r.lessonItems?.length ?? 0) > 0 ||
        (r.gratitudeItems?.length ?? 0) > 0 ||
        r.notes.trim().length > 0;
      if (!hasAny) continue;
      foundAny = true;
      const moodLabel = r.mood
        ? MOOD_OPTIONS.find((m) => m.level === r.mood)?.label ?? String(r.mood)
        : 'ثبت‌نشده';
      const parts = [`تاریخ ${formatShortPersianDate(dk, 'en')} (${dk}) | حال:${moodLabel}`];
      if (r.positiveItems && r.positiveItems.length > 0) {
        parts.push(`مثبت: ${r.positiveItems.slice(0, 3).join('؛ ')}`);
      }
      if (r.negativeItems && r.negativeItems.length > 0) {
        parts.push(`ضعف: ${r.negativeItems.slice(0, 3).join('؛ ')}`);
      }
      if (r.lessonItems && r.lessonItems.length > 0) {
        parts.push(`درس: ${r.lessonItems.slice(0, 2).join('؛ ')}`);
      }
      if (r.gratitudeItems && r.gratitudeItems.length > 0) {
        parts.push(`شکرگزاری: ${r.gratitudeItems.slice(0, 2).join('؛ ')}`);
      }
      if (r.notes.trim()) {
        parts.push(`یادداشت: ${r.notes.trim().slice(0, 120)}`);
      }
      refLines.push(`- ${parts.join(' | ')}`);
    }
    if (!foundAny) {
      refLines.push('در ۷ روز گذشته گزارش شبانه‌ای ثبت نشده است.');
    }
    sections.push(refLines.join('\n'));
  } else {
    sections.push(
      '=== گزارش‌های شبانه و شکرگزاری ===\n[دسترسی به گزارش‌های شبانه و شکرگزاری در تنظیمات حریم خصوصی خاموش است]'
    );
  }

  // 5. Action Engine Protocol Instructions
  sections.push(
    [
      '=== موتور اجرای عملیات در برنامه (APP_ACTIONS) ===',
      'هر زمان کاربر درخواست ساخت، ویرایش، حذف، انتقال، تیک زدن، برنامه‌ریزی فردا، شکستن هدف به کار، ساخت روتین/مهارت/شمارش‌معکوس/قالب، شروع تایمر تمرکز یا ثبت نکته شبانه داشت — یا خودت پیشنهادهای عملی آماده اجرا داشتی — در انتهای پاسخ متنی خودت یک بلوک JSON دقیقاً با این ساختار و نشانگرها بگذار (فقط JSON معتبر بدون کامنت):',
      '<<<APP_ACTIONS>>>',
      '[',
      '  {',
      '    "type": "add_task",',
      '    "label": "عنوان کوتاه و واضح فارسی برای نمایش روی دکمه اجرا (مثلاً: افزودن کار: مرور فصل ۳ - فردا 09:00)",',
      '    "payload": { ... }',
      '  }',
      ']',
      '<<<END_APP_ACTIONS>>>',
      '',
      'انواع اکشن مجاز و فیلدهای payload:',
      '1) add_task: { "title": string, "dateKey": "YYYY-MM-DD" (پیش‌فرض امروز), "scheduleMode": "none"|"exact"|"range", "startTime": "HH:mm", "endTime": "HH:mm", "priority": "urgent_important"|"important"|"urgent"|"normal", "difficulty": "easy"|"medium"|"hard", "resistance": "none"|"medium"|"high", "skillId": string?, "goalId": string?, "subtasks": string[]? }',
      '2) update_task: { "taskId": string, "dateKey": "YYYY-MM-DD"?, "title": string?, "scheduleMode": "none"|"exact"|"range"?, "startTime": "HH:mm"?, "endTime": "HH:mm"?, "priority": TaskPriority?, "difficulty": TaskDifficulty?, "resistance": MentalResistance?, "skillId": string?, "goalId": string?, "addSubtasks": string[]? }',
      '3) delete_task: { "taskId": string, "dateKey": "YYYY-MM-DD"? }',
      '4) toggle_task: { "taskId": string, "dateKey": "YYYY-MM-DD"? }',
      '5) carry_task_to_tomorrow: { "taskId": string, "fromDateKey": "YYYY-MM-DD"? }',
      '6) add_missed_reason: { "taskId": string, "dateKey": "YYYY-MM-DD"?, "reasons": string[] }',
      '7) add_goal: { "title": string, "description": string?, "horizon": "week"|"month"|"year"|"long_term"|"custom", "targetDateKey": "YYYY-MM-DD"?, "trackingMode": "milestones"|"numeric"|"open", "milestones": string[]?, "numericTarget": number?, "numericUnit": "tasks"|"focus_minutes"?, "color": "#2563eb"? }',
      '8) update_goal: { "goalId": string, "status": "active"|"completed"|"archived"?, "title": string?, "addMilestones": string[]? }',
      '9) toggle_goal_milestone: { "goalId": string, "milestoneId": string }',
      '10) complete_goal: { "goalId": string }',
      '11) add_routine: { "title": string, "frequency": "daily"|"weekdays", "daysOfWeek": number[] (0=شنبه تا 6=جمعه), "scheduleMode": "none"|"exact"|"range"?, "startTime": "HH:mm"?, "endTime": "HH:mm"?, "priority": TaskPriority?, "difficulty": TaskDifficulty?, "skillId": string?, "goalId": string? }',
      '12) toggle_routine: { "routineId": string }',
      '13) add_habit: { "title": string, "polarity": "positive"|"negative"|"both", "difficulty": "easy"|"medium"|"hard", "skillId": string?, "goalId": string? }',
      '14) add_custom_reward: { "title": string, "cost": number (تعداد سکه), "description": string?, "icon": "gift"|"coffee"|"gamepad"|"film"|"sparkles"|"star"|"heart"|"trophy"? }',
      '15) add_skill: { "name": string, "color": "#3b82f6"?, "icon": "book"|"code"|"dumbbell"|"brain"|"target"|"briefcase"|"heart"|"globe"|"sparkles"? }',
      '16) add_countdown: { "title": string, "targetDateKey": "YYYY-MM-DD", "color": "#2563eb"? }',
      '17) add_preset: { "title": string, "priority": TaskPriority?, "difficulty": TaskDifficulty?, "resistance": MentalResistance?, "skillId": string?, "goalId": string?, "subtasks": string[]?, "scheduleMode": "none"|"exact"|"range"?, "startTime": "HH:mm"?, "endTime": "HH:mm"? }',
      '18) update_night_reflection: { "mood": 1|2|3|4|5?, "addPositiveItems": string[]?, "addNegativeItems": string[]?, "addLessonItems": string[]?, "addGratitudeItems": string[]?, "notes": string? }',
      '19) start_focus: { "title": string, "taskId": string?, "skillId": string?, "goalId": string? }',
      '20) navigate: { "tab": "plan"|"today"|"growth"|"progress"|"hub"|"settings", "subTab": "daily"|"goals"|"skills"|"routines"|"habits"|"presets"|"events"|"profile"|"achievements"|"shop"|"boss"|"stats"|"history"|"obstacles"? }',
      'توجه: اگر پاسخ صرفاً توضیحی یا مشاوره‌ای بود و عملیات مستقیمی لازم نداشت، بلوک <<<APP_ACTIONS>>> نگذار. هرگز JSON اکشن‌ها را در متن اصلی پاسخ تکرار نکن.',
    ].join('\n')
  );

  return sections.join('\n\n');
}

// --- Pre-compiled Fast Thinking / Reasoning Stripper & Resilient Action Block Parser ---

const HAS_REASONING_OPEN_RE = /<(?:think|thinking|thought|reasoning)/i;

const ACTION_TYPE_ALIASES: Record<string, AIActionType> = {
  create_task: 'add_task',
  new_task: 'add_task',
  addtask: 'add_task',
  task_add: 'add_task',
  edit_task: 'update_task',
  modify_task: 'update_task',
  updatetask: 'update_task',
  remove_task: 'delete_task',
  deletetask: 'delete_task',
  complete_task: 'toggle_task',
  check_task: 'toggle_task',
  toggletask: 'toggle_task',
  move_task_to_tomorrow: 'carry_task_to_tomorrow',
  carry_to_tomorrow: 'carry_task_to_tomorrow',
  reschedule_tomorrow: 'carry_task_to_tomorrow',
  missed_reason: 'add_missed_reason',
  set_missed_reason: 'add_missed_reason',
  create_goal: 'add_goal',
  new_goal: 'add_goal',
  addgoal: 'add_goal',
  edit_goal: 'update_goal',
  updategoal: 'update_goal',
  toggle_milestone: 'toggle_goal_milestone',
  complete_milestone: 'toggle_goal_milestone',
  finish_goal: 'complete_goal',
  create_routine: 'add_routine',
  new_routine: 'add_routine',
  addroutine: 'add_routine',
  complete_routine: 'toggle_routine',
  create_habit: 'add_habit',
  new_habit: 'add_habit',
  addhabit: 'add_habit',
  create_reward: 'add_custom_reward',
  new_reward: 'add_custom_reward',
  add_reward: 'add_custom_reward',
  add_shop_item: 'add_custom_reward',
  create_skill: 'add_skill',
  new_skill: 'add_skill',
  addskill: 'add_skill',
  create_countdown: 'add_countdown',
  new_countdown: 'add_countdown',
  create_preset: 'add_preset',
  new_preset: 'add_preset',
  save_reflection: 'update_night_reflection',
  add_reflection: 'update_night_reflection',
  night_reflection: 'update_night_reflection',
  update_reflection: 'update_night_reflection',
  focus: 'start_focus',
  start_timer: 'start_focus',
  go_to: 'navigate',
  open_tab: 'navigate',
};

function normalizeActionType(raw: unknown): AIActionType | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (VALID_ACTION_TYPES.has(cleaned as AIActionType)) {
    return cleaned as AIActionType;
  }
  return ACTION_TYPE_ALIASES[cleaned] ?? null;
}

function tryParseActionJson(rawJson: string): unknown {
  const cleaned = rawJson
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const attempts = [
    cleaned,
    // Strip trailing commas before ] or }
    cleaned.replace(/,\s*([}\]])/g, '$1'),
    // Convert accidental Persian digits outside quotes and strip trailing commas
    toEnglishDigits(cleaned).replace(/,\s*([}\]])/g, '$1'),
  ];

  // Also try extracting the outermost [...] array if extra prose slipped inside markers
  const firstBracket = cleaned.indexOf('[');
  const lastBracket = cleaned.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    const slice = cleaned.slice(firstBracket, lastBracket + 1);
    attempts.push(slice, slice.replace(/,\s*([}\]])/g, '$1'));
  }

  for (const candidate of attempts) {
    if (!candidate) continue;
    try {
      return JSON.parse(candidate);
    } catch {
      // Try next tolerant variation
    }
  }
  return null;
}

export function parseAIResponseActions(
  rawText: string,
  extraReasoning = ''
): {
  content: string;
  reasoning?: string;
  actions: AIProposedAction[];
} {
  const {cleanText} = stripReasoningBlocks(rawText, extraReasoning);

  const startMarker = '<<<APP_ACTIONS>>>';
  const endMarker = '<<<END_APP_ACTIONS>>>';

  const startIdx = cleanText.indexOf(startMarker);
  if (startIdx === -1) {
    return {
      content: cleanText.trim(),
      actions: [],
    };
  }

  const afterStart = startIdx + startMarker.length;
  const endIdx = cleanText.indexOf(endMarker, afterStart);

  const rawJsonPart =
    endIdx !== -1 ? cleanText.slice(afterStart, endIdx) : cleanText.slice(afterStart);

  // Strip the action block (plus any surrounding fenced ```json wrapper if model added one)
  const before = cleanText
    .slice(0, startIdx)
    .replace(/```(?:json)?\s*$/i, '')
    .trimEnd();
  const after =
    endIdx !== -1
      ? cleanText
          .slice(endIdx + endMarker.length)
          .replace(/^\s*```/, '')
          .trimStart()
      : '';
  const cleanContent = [before, after].filter(Boolean).join('\n\n').trim();

  const actions: AIProposedAction[] = [];
  const parsed = tryParseActionJson(rawJsonPart);
  if (parsed) {
    let list: unknown[] = [];
    if (Array.isArray(parsed)) {
      list = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      if (Array.isArray(obj.actions)) {
        list = obj.actions;
      } else if (Array.isArray(obj.items)) {
        list = obj.items;
      } else {
        list = [obj];
      }
    }

    list.forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const rec = item as Record<string, unknown>;
      const type = normalizeActionType(rec.type ?? rec.action ?? rec.actionType);
      if (!type) return;

      // Support nested payload / params / data / args AND flat top-level fields seamlessly
      const nestedPayload =
        rec.payload && typeof rec.payload === 'object' && !Array.isArray(rec.payload)
          ? (rec.payload as Record<string, unknown>)
          : rec.params && typeof rec.params === 'object' && !Array.isArray(rec.params)
          ? (rec.params as Record<string, unknown>)
          : rec.data && typeof rec.data === 'object' && !Array.isArray(rec.data)
          ? (rec.data as Record<string, unknown>)
          : rec.args && typeof rec.args === 'object' && !Array.isArray(rec.args)
          ? (rec.args as Record<string, unknown>)
          : {};

      const flatExtras: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(rec)) {
        if (
          k === 'id' ||
          k === 'type' ||
          k === 'action' ||
          k === 'actionType' ||
          k === 'label' ||
          k === 'payload' ||
          k === 'params' ||
          k === 'data' ||
          k === 'args' ||
          k === 'status' ||
          k === 'resultNote'
        ) {
          continue;
        }
        flatExtras[k] = v;
      }

      const payload: Record<string, unknown> = {
        ...flatExtras,
        ...nestedPayload,
      };

      const label =
        typeof rec.label === 'string' && rec.label.trim().length > 0
          ? rec.label.trim()
          : typeof payload.title === 'string' && payload.title.trim().length > 0
          ? `${getDefaultActionLabel(type)}: ${payload.title.trim()}`
          : getDefaultActionLabel(type);

      actions.push({
        id: `act_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        type,
        label,
        payload,
        status: 'pending',
      });
    });
  }

  return {
    content: cleanContent || (actions.length > 0 ? 'عملیات‌های پیشنهادی آماده اجرا هستند:' : ''),
    actions,
  };
}

function getDefaultActionLabel(type: AIActionType): string {
  switch (type) {
    case 'add_task':
      return 'افزودن کار جدید';
    case 'update_task':
      return 'ویرایش کار';
    case 'delete_task':
      return 'حذف کار';
    case 'toggle_task':
      return 'تغییر وضعیت انجام کار';
    case 'carry_task_to_tomorrow':
      return 'انتقال کار به فردا';
    case 'add_missed_reason':
      return 'ثبت دلیل انجام نشدن کار';
    case 'add_goal':
      return 'ساخت هدف جدید';
    case 'update_goal':
      return 'به‌روزرسانی هدف';
    case 'toggle_goal_milestone':
      return 'تغییر وضعیت مرحله کلیدی هدف';
    case 'complete_goal':
      return 'تکمیل هدف';
    case 'add_routine':
      return 'افزودن روتین جدید';
    case 'toggle_routine':
      return 'تیک زدن روتین';
    case 'add_habit':
      return 'افزودن عادت لحظه‌ای';
    case 'add_custom_reward':
      return 'افزودن پاداش شخصی به فروشگاه';
    case 'add_skill':
      return 'ساخت مهارت جدید';
    case 'add_countdown':
      return 'افزودن شمارش معکوس';
    case 'add_preset':
      return 'ذخیره قالب کار';
    case 'update_night_reflection':
      return 'ثبت در گزارش شبانه';
    case 'start_focus':
      return 'شروع تایمر تمرکز';
    case 'navigate':
      return 'انتقال به بخش موردنظر';
  }
}

// --- Accurate Persian HTTP Error Translator ---

export function mapAIErrorToPersian(
  status: number | null,
  rawBody?: string,
  err?: unknown,
  targetUrl?: string
): string {
  const lowerBody = (rawBody ?? '').toLowerCase();

  if (!isAppOnline()) {
    return 'اتصال اینترنت قطع است. بخش‌های اصلی روزدار آفلاین هستند؛ برای ارتباط با مربی هوشمند اینترنت را وصل کن.';
  }

  if (
    (err instanceof DOMException && err.name === 'AbortError') ||
    (err instanceof Error && err.name === 'AbortError')
  ) {
    return 'درخواست متوقف شد یا زمان انتظار شبکه به پایان رسید. اتصال اینترنت را بررسی و دوباره تلاش کن.';
  }

  if (status === 401 || status === 403) {
    return 'کلید API نامعتبر یا منقضی است (خطای ۴۰۱/۴۰۳). لطفاً کلید API را بررسی کن.';
  }

  if (
    status === 402 ||
    lowerBody.includes('insufficient_quota') ||
    lowerBody.includes('insufficient balance') ||
    lowerBody.includes('allocate')
  ) {
    return 'موجودی توکن این کلید کافی نیست (خطای ۴۰۲: یا هنوز توکنی از استخر حساب به این کلید Allocate نشده، یا مقدار max_tokens زیاد است).';
  }

  if (
    status === 404 ||
    lowerBody.includes('model_not_found') ||
    lowerBody.includes('does not exist') ||
    lowerBody.includes('unknown model') ||
    lowerBody.includes('invalid model')
  ) {
    return 'نام مدل واردشده فعال یا معتبر نیست (خطای ۴۰۴). لطفاً دکمه «دریافت لیست مدل‌های فعال» را بزن و یکی از مدل‌های موجود را انتخاب کن.';
  }

  if (status === 405) {
    return 'آدرس Base URL ناقص است (خطای ۴۰۵ — مثلاً /v1 در انتهای آدرس جا افتاده است).';
  }

  if (status === 429) {
    return 'مدل در ساعات پیک شلوغ است یا تعداد درخواست‌های همزمان زیاد شده (خطای ۴۲۹). چند ثانیه صبر کن و دوباره تلاش کن.';
  }

  if (status === 502 || status === 503 || status === 504) {
    return `خطای موقت سرور (${status}). سرور در پاسخگویی دچار وقفه شد؛ لطفاً چند لحظه بعد دوباره تلاش کن.`;
  }

  if (status === 400) {
    if (lowerBody.includes('max_tokens')) {
      return 'مقدار max_tokens بیش از سقف مجاز این مدل است (خطای ۴۰۰). مقدار سقف توکن را در تنظیمات مربی کمتر کن.';
    }
    return 'درخواست توسط سرور رد شد (خطای ۴۰۰). نام مدل و سازگاری سرویس با استاندارد OpenAI-Compatible را بررسی کن.';
  }

  if (status !== null && status >= 500) {
    return `سرور ارائه‌دهنده API موقتاً با خطا مواجه است (کد ${status}). چند لحظه دیگر دوباره تلاش کن.`;
  }

  const preflightErr = getNetworkPreflightError(targetUrl);
  if (preflightErr) {
    return preflightErr;
  }

  if (err instanceof TypeError) {
    return 'امکان برقراری ارتباط با سرور API وجود ندارد. اتصال اینترنت، فیلترشکن (در صورت نیاز)، صحیح بودن Base URL (ختم شدن به /v1) و پشتیبانی CORS را بررسی کن.';
  }

  return 'خطایی در ارتباط با سرویس هوش مصنوعی رخ داد. تنظیمات Base URL، کلید API و اینترنت را بررسی کن.';
}

async function fetchWithTransientRetry(
  input: string,
  init: RequestInit,
  signal: AbortSignal,
  maxAttempts = 2
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (!isAppOnline()) {
      throw new Error(getNetworkPreflightError(input) ?? 'اتصال اینترنت قطع است.');
    }
    try {
      const res = await fetch(input, {...init, signal});
      if (
        (res.status === 502 || res.status === 503 || res.status === 504) &&
        attempt < maxAttempts &&
        !signal.aborted
      ) {
        await sleepWithAbort(900 * attempt, signal);
        continue;
      }
      return res;
    } catch (err) {
      lastError = err;
      const isAbort =
        signal.aborted ||
        (err instanceof Error && err.name === 'AbortError');
      if (isAbort || attempt >= maxAttempts || !isAppOnline()) {
        throw err;
      }
      await sleepWithAbort(900 * attempt, signal);
    }
  }
  throw lastError;
}

// --- Fetch Active Models List (`GET {baseUrl}/models`) ---

export async function fetchAvailableAIModels(
  baseUrl: string,
  apiKey?: string
): Promise<{ok: true; models: string[]} | {ok: false; message: string}> {
  const urlCheck = buildModelsUrl(baseUrl);
  if (!urlCheck.ok) {
    return {ok: false, message: urlCheck.error};
  }
  const preflightErr = getNetworkPreflightError(urlCheck.url);
  if (preflightErr) {
    return {ok: false, message: preflightErr};
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 18_000);

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  const trimmedKey = (apiKey ?? '').trim();
  if (trimmedKey) {
    headers.Authorization = `Bearer ${trimmedKey}`;
  }

  try {
    const res = await fetchWithTransientRetry(
      urlCheck.url,
      {
        method: 'GET',
        headers,
      },
      controller.signal,
      2
    );

    const textBody = await res.text();
    if (!res.ok) {
      return {
        ok: false,
        message: mapAIErrorToPersian(res.status, textBody, undefined, urlCheck.url),
      };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(textBody);
    } catch {
      return {
        ok: false,
        message: 'پاسخ دریافتی از /models معتبر نبود. مطمئن شو آدرس Base URL به /v1 ختم می‌شود.',
      };
    }

    const obj = parsed as {data?: Array<{id?: unknown}>; models?: Array<{id?: unknown} | string>};
    const rawList = Array.isArray(obj?.data)
      ? obj.data
      : Array.isArray(obj?.models)
      ? obj.models
      : Array.isArray(parsed)
      ? (parsed as Array<{id?: unknown} | string>)
      : [];

    const models = Array.from(
      new Set(
        rawList
          .map((item) => {
            if (typeof item === 'string') return item.trim();
            if (item && typeof item === 'object' && typeof (item as {id?: unknown}).id === 'string') {
              return ((item as {id: string}).id).trim();
            }
            return '';
          })
          .filter(Boolean)
      )
    );

    if (models.length === 0) {
      return {
        ok: false,
        message: 'لیست مدلی از سرور دریافت نشد. می‌توانی نام مدل را به صورت دستی وارد کنی.',
      };
    }

    return {ok: true, models};
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error && !(err instanceof TypeError) && err.name !== 'AbortError'
          ? err.message
          : mapAIErrorToPersian(null, undefined, err, urlCheck.url),
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

// --- Pure Browser Fetch OpenAI-Compatible Calls (Strict Standard Payload + SSE Streaming) ---

export async function testAIConnection(
  config: AICoachConfig
): Promise<{ok: boolean; message: string; latencyMs?: number}> {
  const conn = getActiveAIConnection(config);
  const urlCheck = buildChatCompletionsUrl(conn.baseUrl);
  if (!urlCheck.ok) {
    return {ok: false, message: urlCheck.error};
  }
  const preflightErr = getNetworkPreflightError(urlCheck.url);
  if (preflightErr) {
    return {ok: false, message: preflightErr};
  }
  const apiKey = conn.apiKey;
  const model = conn.model;
  if (!apiKey) {
    return {ok: false, message: 'کلید API وارد نشده است.'};
  }
  if (!model) {
    return {ok: false, message: 'نام مدل (Model Name) وارد نشده است.'};
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 25_000);
  const startedAt = performance.now();

  try {
    // Strict OpenAI-Compatible payload: ONLY model, messages, stream, temperature, max_tokens
    const res = await fetchWithTransientRetry(
      urlCheck.url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            {role: 'system', content: 'پاسخ کوتاه بده.'},
            {role: 'user', content: 'سلام'},
          ],
          stream: false,
          temperature: 0.2,
          max_tokens: 64,
        }),
      },
      controller.signal,
      2
    );

    const latencyMs = Math.round(performance.now() - startedAt);
    const textBody = await res.text();

    if (!res.ok) {
      return {
        ok: false,
        message: mapAIErrorToPersian(res.status, textBody, undefined, urlCheck.url),
      };
    }

    try {
      const json = JSON.parse(textBody) as {
        choices?: Array<{message?: {content?: string; reasoning_content?: string}}>;
      };
      if (!json || !Array.isArray(json.choices) || json.choices.length === 0) {
        return {
          ok: false,
          message: 'پاسخ دریافتی از سرور با استاندارد OpenAI (/chat/completions) سازگار نبود.',
        };
      }
    } catch {
      return {
        ok: false,
        message: 'سرور پاسخ JSON معتبر برنگرداند. آدرس Base URL را بررسی کن (معمولاً باید به /v1 ختم شود).',
      };
    }

    return {
      ok: true,
      latencyMs,
      message: `اتصال با موفقیت برقرار شد! مدل «${model}» آماده پاسخگویی است.`,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error && !(err instanceof TypeError) && err.name !== 'AbortError'
          ? err.message
          : mapAIErrorToPersian(null, undefined, err, urlCheck.url),
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

interface OpenAIStreamChunk {
  choices?: Array<{
    delta?: {
      content?: string | null;
      reasoning_content?: string | null;
      reasoning?: string | null;
    };
    message?: {
      content?: string | null;
      reasoning_content?: string | null;
      reasoning?: string | null;
    };
  }>;
  usage?: {
    completion_tokens?: number;
    total_tokens?: number;
  };
}

function extractNonStreamMessage(textBody: string): {
  rawContent: string;
  rawReasoning: string;
  completionTokens?: number;
} {
  const json = JSON.parse(textBody) as {
    choices?: Array<{
      message?: {
        content?: string | Array<{type?: string; text?: string}> | null;
        reasoning_content?: string | null;
        reasoning?: string | null;
      };
    }>;
    usage?: {
      completion_tokens?: number;
    };
  };
  const msg = json.choices?.[0]?.message;
  let rawContent = '';
  if (typeof msg?.content === 'string') {
    rawContent = msg.content;
  } else if (Array.isArray(msg?.content)) {
    rawContent = msg.content
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join('\n');
  }
  const rawReasoning =
    typeof msg?.reasoning_content === 'string'
      ? msg.reasoning_content
      : typeof msg?.reasoning === 'string'
      ? msg.reasoning
      : '';
  const completionTokens =
    typeof json.usage?.completion_tokens === 'number' && json.usage.completion_tokens > 0
      ? json.usage.completion_tokens
      : undefined;
  return {rawContent, rawReasoning, completionTokens};
}

// Benchmark store is imported & re-exported from ./aiCoachMeta

function classifyHealthyBenchmark(
  ttftMs: number,
  totalMs: number,
  tokensPerSec: number | null
): {status: AIBenchmarkStatus; statusLabel: string} {
  if (ttftMs <= 1200 && (totalMs <= 2200 || (tokensPerSec !== null && tokensPerSec >= 18))) {
    return {status: 'fast', statusLabel: 'سریع و سبک'};
  }
  if (ttftMs <= 3200 && totalMs <= 7000) {
    return {status: 'normal', statusLabel: 'معمولی'};
  }
  return {status: 'congested', statusLabel: 'شلوغ / کند'};
}

function classifyHttpErrorBenchmark(
  httpStatus: number | null,
  rawBody?: string,
  err?: unknown
): {status: AIBenchmarkStatus; statusLabel: string; errorMessage: string} {
  if (httpStatus === 429) {
    return {
      status: 'rate_limited',
      statusLabel: 'خطای ۴۲۹ · تکمیل ظرفیت',
      errorMessage: mapAIErrorToPersian(429, rawBody),
    };
  }
  if (err instanceof DOMException && err.name === 'AbortError') {
    return {
      status: 'error',
      statusLabel: 'تایم‌اوت / بدون پاسخ',
      errorMessage: 'مدل در زمان مجاز (۲۰ ثانیه) پاسخی ارسال نکرد.',
    };
  }
  if (httpStatus === 401 || httpStatus === 403) {
    return {
      status: 'error',
      statusLabel: 'خطای کلید API',
      errorMessage: mapAIErrorToPersian(httpStatus, rawBody),
    };
  }
  if (httpStatus === 402) {
    return {
      status: 'error',
      statusLabel: 'کمبود موجودی (۴۰۲)',
      errorMessage: mapAIErrorToPersian(httpStatus, rawBody),
    };
  }
  if (httpStatus === 404) {
    return {
      status: 'error',
      statusLabel: 'مدل نامعتبر (۴۰۴)',
      errorMessage: mapAIErrorToPersian(httpStatus, rawBody),
    };
  }
  if (httpStatus === 502 || httpStatus === 503 || httpStatus === 504) {
    return {
      status: 'congested',
      statusLabel: `سرور شلوغ (${httpStatus})`,
      errorMessage: mapAIErrorToPersian(httpStatus, rawBody),
    };
  }
  return {
    status: 'error',
    statusLabel: httpStatus ? `خطای ${httpStatus}` : 'خطا در اتصال',
    errorMessage: mapAIErrorToPersian(httpStatus, rawBody, err),
  };
}

/**
 * Benchmarks a single model using a minimal streaming request (`stream: true`)
 * to measure accurate TTFT (Time To First Token), generation speed (Tokens/sec),
 * and congestion/health status (`سریع و سبک`, `معمولی`, `شلوغ / کند`, `خطای ۴۲۹`, etc.).
 */
export async function benchmarkAIModel(
  entry: AIPinnedModelEntry,
  signal?: AbortSignal
): Promise<AIBenchmarkResult> {
  const key = entry.key || makeModelEntryKey(entry.providerId, entry.model);
  const urlCheck = buildChatCompletionsUrl(entry.baseUrl);
  if (!urlCheck.ok) {
    const res: AIBenchmarkResult = {
      key,
      providerId: entry.providerId,
      providerName: entry.providerName,
      model: entry.model,
      ok: false,
      status: 'error',
      statusLabel: 'آدرس نامعتبر',
      ttftMs: null,
      totalMs: 0,
      tokensPerSec: null,
      estimatedTokens: 0,
      httpStatus: null,
      errorMessage: urlCheck.error,
      testedAt: Date.now(),
    };
    setBenchmarkResult(res);
    return res;
  }

  const preflightErr = getNetworkPreflightError(urlCheck.url);
  if (preflightErr) {
    const res: AIBenchmarkResult = {
      key,
      providerId: entry.providerId,
      providerName: entry.providerName,
      model: entry.model,
      ok: false,
      status: 'error',
      statusLabel: isAppOnline() ? 'مسدود HTTPS/شبکه' : 'آفلاین',
      ttftMs: null,
      totalMs: 0,
      tokensPerSec: null,
      estimatedTokens: 0,
      httpStatus: null,
      errorMessage: preflightErr,
      testedAt: Date.now(),
    };
    setBenchmarkResult(res);
    return res;
  }

  const apiKey = entry.apiKey.trim();
  const model = entry.model.trim();
  if (!apiKey || !model) {
    const res: AIBenchmarkResult = {
      key,
      providerId: entry.providerId,
      providerName: entry.providerName,
      model: entry.model,
      ok: false,
      status: 'error',
      statusLabel: 'تنظیمات ناقص',
      ttftMs: null,
      totalMs: 0,
      tokensPerSec: null,
      estimatedTokens: 0,
      httpStatus: null,
      errorMessage: 'کلید API یا نام مدل وارد نشده است.',
      testedAt: Date.now(),
    };
    setBenchmarkResult(res);
    return res;
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 20_000);
  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onExternalAbort, {once: true});
  }

  const sendProbe = (useStream: boolean) =>
    fetch(urlCheck.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: useStream ? 'text/event-stream, application/json' : 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      // Strict standard OpenAI-Compatible payload
      body: JSON.stringify({
        model,
        messages: [{role: 'user', content: 'سلام، فقط یک کلمه بگو: آماده'}],
        stream: useStream,
        temperature: 0.1,
        max_tokens: 96,
      }),
      signal: controller.signal,
    });

  const startedAt = performance.now();

  try {
    let res = await sendProbe(true);

    // Fallback to stream: false if provider rejects streaming
    if (!res.ok && (res.status === 400 || res.status === 422 || res.status === 501)) {
      const errPeek = await res.text();
      if (errPeek.toLowerCase().includes('stream')) {
        res = await sendProbe(false);
      } else {
        const totalMs = Math.round(performance.now() - startedAt);
        const classified = classifyHttpErrorBenchmark(res.status, errPeek);
        const failed: AIBenchmarkResult = {
          key,
          providerId: entry.providerId,
          providerName: entry.providerName,
          model,
          ok: false,
          ...classified,
          ttftMs: null,
          totalMs,
          tokensPerSec: null,
          estimatedTokens: 0,
          httpStatus: res.status,
          testedAt: Date.now(),
        };
        setBenchmarkResult(failed);
        return failed;
      }
    }

    if (!res.ok) {
      const textBody = await res.text();
      const totalMs = Math.round(performance.now() - startedAt);
      const classified = classifyHttpErrorBenchmark(res.status, textBody);
      const failed: AIBenchmarkResult = {
        key,
        providerId: entry.providerId,
        providerName: entry.providerName,
        model,
        ok: false,
        ...classified,
        ttftMs: null,
        totalMs,
        tokensPerSec: null,
        estimatedTokens: 0,
        httpStatus: res.status,
        testedAt: Date.now(),
      };
      setBenchmarkResult(failed);
      return failed;
    }

    const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
    const canReadStream =
      Boolean(res.body && typeof res.body.getReader === 'function') &&
      (contentType.includes('text/event-stream') || !contentType.includes('application/json'));

    let firstTokenAt: number | null = null;
    let streamTokenChunks = 0;
    let totalChars = 0;
    let usageCompletionTokens = 0;

    if (canReadStream && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let doneSignal = false;
      let receivedAnySseEvent = false;
      let rawFallback = '';

      while (!doneSignal) {
        const {done, value} = await reader.read();
        if (done) break;
        const decoded = decoder.decode(value, {stream: true});
        if (!receivedAnySseEvent) {
          rawFallback += decoded;
        }
        buffer += decoded;

        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line || line.startsWith(':') || !line.startsWith('data:')) continue;
          receivedAnySseEvent = true;

          const payloadStr = line.slice(5).trim();
          if (!payloadStr) continue;
          if (payloadStr === '[DONE]') {
            doneSignal = true;
            break;
          }

          try {
            const parsedChunk = JSON.parse(payloadStr) as OpenAIStreamChunk;
            if (
              typeof parsedChunk.usage?.completion_tokens === 'number' &&
              parsedChunk.usage.completion_tokens > 0
            ) {
              usageCompletionTokens = parsedChunk.usage.completion_tokens;
            }
            const choice = parsedChunk.choices?.[0];
            const deltaContent = choice?.delta?.content ?? choice?.message?.content ?? '';
            const deltaReasoning =
              choice?.delta?.reasoning_content ??
              choice?.delta?.reasoning ??
              choice?.message?.reasoning_content ??
              choice?.message?.reasoning ??
              '';
            const chunkLen =
              (typeof deltaContent === 'string' ? deltaContent.length : 0) +
              (typeof deltaReasoning === 'string' ? deltaReasoning.length : 0);

            if (chunkLen > 0) {
              if (firstTokenAt === null) {
                firstTokenAt = performance.now();
              }
              streamTokenChunks += 1;
              totalChars += chunkLen;
            }
          } catch {
            // Ignore keep-alive/non-JSON SSE lines
          }
        }
      }

      if (!receivedAnySseEvent && rawFallback.trim().startsWith('{')) {
        try {
          const extracted = extractNonStreamMessage(rawFallback);
          totalChars = extracted.rawContent.length + extracted.rawReasoning.length;
          if (extracted.completionTokens) {
            usageCompletionTokens = extracted.completionTokens;
          }
        } catch {
          // Ignore fallback parse issue
        }
      }
    } else {
      const textBody = await res.text();
      firstTokenAt = performance.now();
      try {
        const extracted = extractNonStreamMessage(textBody);
        totalChars = extracted.rawContent.length + extracted.rawReasoning.length;
        if (extracted.completionTokens) {
          usageCompletionTokens = extracted.completionTokens;
        }
      } catch {
        // Ignore parse error on non-stream probe
      }
    }

    const finishedAt = performance.now();
    const totalMs = Math.max(1, Math.round(finishedAt - startedAt));
    const ttftMs =
      firstTokenAt !== null ? Math.max(1, Math.round(firstTokenAt - startedAt)) : totalMs;

    const estimatedTokens =
      usageCompletionTokens > 0
        ? usageCompletionTokens
        : Math.max(streamTokenChunks, Math.max(1, Math.round(totalChars / 3.2)));

    // Use pure generation window when multi-chunk streaming took >= 60ms; else use totalMs to avoid bogus spikes
    const genWindowMs =
      firstTokenAt !== null && streamTokenChunks >= 3 && finishedAt - firstTokenAt >= 60
        ? finishedAt - firstTokenAt
        : totalMs;
    const tokensPerSec =
      estimatedTokens > 0
        ? Math.round((estimatedTokens / Math.max(0.05, genWindowMs / 1000)) * 10) / 10
        : null;

    const health = classifyHealthyBenchmark(ttftMs, totalMs, tokensPerSec);

    const successResult: AIBenchmarkResult = {
      key,
      providerId: entry.providerId,
      providerName: entry.providerName,
      model,
      ok: true,
      status: health.status,
      statusLabel: health.statusLabel,
      ttftMs,
      totalMs,
      tokensPerSec,
      estimatedTokens,
      httpStatus: res.status,
      testedAt: Date.now(),
    };
    setBenchmarkResult(successResult);
    return successResult;
  } catch (err) {
    const totalMs = Math.round(performance.now() - startedAt);
    const classified = classifyHttpErrorBenchmark(null, undefined, err);
    const failed: AIBenchmarkResult = {
      key,
      providerId: entry.providerId,
      providerName: entry.providerName,
      model,
      ok: false,
      ...classified,
      ttftMs: null,
      totalMs,
      tokensPerSec: null,
      estimatedTokens: 0,
      httpStatus: null,
      testedAt: Date.now(),
    };
    setBenchmarkResult(failed);
    return failed;
  } finally {
    window.clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

/**
 * Benchmarks a list of pinned models with controlled concurrency (max 3 in flight)
 * and emits incremental updates as each model finishes.
 */
export async function benchmarkModelsList(
  entries: AIPinnedModelEntry[],
  onProgress?: (result: AIBenchmarkResult) => void,
  signal?: AbortSignal
): Promise<AIBenchmarkResult[]> {
  if (entries.length === 0) return [];
  const results: AIBenchmarkResult[] = [];
  let cursor = 0;
  const concurrency = Math.min(3, entries.length);

  const worker = async () => {
    while (cursor < entries.length) {
      if (signal?.aborted) break;
      const idx = cursor++;
      const entry = entries[idx];
      if (!entry) break;
      const res = await benchmarkAIModel(entry, signal);
      results.push(res);
      onProgress?.(res);
    }
  };

  await Promise.all(Array.from({length: concurrency}, () => worker()));
  return results;
}

export async function sendAIChatRequest(params: {
  config: AICoachConfig;
  systemPrompt: string;
  history: AIChatMessage[];
  signal?: AbortSignal;
  onStreamUpdate?: (partial: {content: string; reasoning: string; isThinking: boolean}) => void;
}): Promise<{content: string; reasoning?: string; actions: AIProposedAction[]}> {
  const {config, systemPrompt, history, signal, onStreamUpdate} = params;
  const activeConn = getActiveAIConnection(config);
  const urlCheck = buildChatCompletionsUrl(activeConn.baseUrl);
  if (!urlCheck.ok) {
    throw new Error(urlCheck.error);
  }
  const preflightErr = getNetworkPreflightError(urlCheck.url);
  if (preflightErr) {
    throw new Error(preflightErr);
  }
  const apiKey = activeConn.apiKey;
  const model = activeConn.model;
  if (!apiKey || !model) {
    throw new Error('لطفاً ابتدا پروفایل API (Base URL و کلید API) و یک مدل منتخب را در تنظیمات مربی انتخاب کن.');
  }

  // Strictly plain text messages (role + string content only; zero image_url or non-standard fields)
  const recentMessages = history
    .filter((m) => !m.isError && typeof m.content === 'string' && m.content.trim().length > 0)
    .slice(-14)
    .map((m) => ({
      role: m.role,
      content: String(m.content),
    }));

  const maxTokens =
    typeof config.maxTokens === 'number' && Number.isFinite(config.maxTokens)
      ? Math.max(256, Math.min(32768, Math.round(config.maxTokens)))
      : DEFAULT_AI_MAX_TOKENS;
  const temperature = config.persona === 'analytical' ? 0.35 : 0.65;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 120_000);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onExternalAbort, {once: true});
  }

  const executeFetch = async (useStream: boolean): Promise<Response> =>
    fetchWithTransientRetry(
      urlCheck.url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: useStream ? 'text/event-stream, application/json' : 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        // STRICT OpenAI standard body: ONLY model, messages, stream, temperature, max_tokens
        body: JSON.stringify({
          model,
          messages: [
            {role: 'system', content: systemPrompt},
            ...recentMessages,
          ],
          stream: useStream,
          temperature,
          max_tokens: maxTokens,
        }),
      },
      controller.signal,
      2
    );

  try {
    let res = await executeFetch(true);

    // If provider rejects streaming with 400/422/501, seamlessly fallback to stream: false
    if (!res.ok && (res.status === 400 || res.status === 422 || res.status === 501)) {
      const errPeek = await res.text();
      if (errPeek.toLowerCase().includes('stream')) {
        res = await executeFetch(false);
      } else {
        throw new Error(mapAIErrorToPersian(res.status, errPeek));
      }
    }

    if (!res.ok) {
      const textBody = await res.text();
      throw new Error(mapAIErrorToPersian(res.status, textBody, undefined, urlCheck.url));
    }

    const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
    const canReadStream =
      Boolean(res.body && typeof res.body.getReader === 'function') &&
      (contentType.includes('text/event-stream') || !contentType.includes('application/json'));

    let rawContent = '';
    let rawReasoning = '';

    if (canReadStream && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let doneSignal = false;
      let receivedAnySseEvent = false;
      let rawFallbackChunks = '';

      // Pure requestAnimationFrame batching (zero artificial setTimeout delay, max 1 UI paint per frame)
      let flushRafId: number | null = null;
      let dirty = false;

      const cancelScheduledFlush = () => {
        if (flushRafId !== null) {
          window.cancelAnimationFrame(flushRafId);
          flushRafId = null;
        }
      };

      const flushPreviewNow = () => {
        dirty = false;
        if (!onStreamUpdate || controller.signal.aborted) return;

        const stripped = stripReasoningBlocks(rawContent, rawReasoning);
        const visibleContent = stripPartialActionBlockForPreview(stripped.cleanText);
        const hasHiddenReasoning =
          stripped.isThinkingNow ||
          (!visibleContent && Boolean(rawReasoning.length > 0)) ||
          (!visibleContent && HAS_REASONING_OPEN_RE.test(rawContent));

        onStreamUpdate({
          content: visibleContent,
          reasoning: '',
          isThinking: hasHiddenReasoning,
        });
      };

      const scheduleStreamFlush = () => {
        if (!onStreamUpdate) return;
        dirty = true;
        if (flushRafId !== null) return;
        flushRafId = window.requestAnimationFrame(() => {
          flushRafId = null;
          if (dirty) {
            flushPreviewNow();
          }
        });
      };

      try {
        while (!doneSignal) {
          const {done, value} = await reader.read();
          if (done) break;
          const decoded = decoder.decode(value, {stream: true});
          if (!receivedAnySseEvent) {
            rawFallbackChunks += decoded;
          }
          buffer += decoded;

          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? '';

          let chunkMutated = false;

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line || line.startsWith(':')) continue;
            if (!line.startsWith('data:')) continue;

            receivedAnySseEvent = true;
            const payloadStr = line.slice(5).trim();
            if (!payloadStr) continue;
            if (payloadStr === '[DONE]') {
              doneSignal = true;
              break;
            }

            try {
              const parsedChunk = JSON.parse(payloadStr) as OpenAIStreamChunk;
              const choice = parsedChunk.choices?.[0];
              const deltaContent = choice?.delta?.content ?? choice?.message?.content;
              const deltaReasoning =
                choice?.delta?.reasoning_content ??
                choice?.delta?.reasoning ??
                choice?.message?.reasoning_content ??
                choice?.message?.reasoning;

              if (typeof deltaContent === 'string' && deltaContent.length > 0) {
                rawContent += deltaContent;
                chunkMutated = true;
              }
              if (typeof deltaReasoning === 'string' && deltaReasoning.length > 0) {
                rawReasoning += deltaReasoning;
                chunkMutated = true;
              }
            } catch {
              // Ignore partial/malformed SSE keep-alive JSON line
            }
          }

          if (chunkMutated) {
            scheduleStreamFlush();
          }
        }
      } finally {
        cancelScheduledFlush();
      }

      // If server returned a normal JSON object even though stream was requested
      if (!receivedAnySseEvent && rawFallbackChunks.trim().startsWith('{')) {
        try {
          const extracted = extractNonStreamMessage(rawFallbackChunks);
          rawContent = extracted.rawContent;
          rawReasoning = extracted.rawReasoning;
        } catch {
          throw new Error('پاسخ دریافتی از سرور قابل خواندن نبود (JSON نامعتبر).');
        }
      }
    } else {
      // Non-stream JSON response fallback
      const textBody = await res.text();
      try {
        const extracted = extractNonStreamMessage(textBody);
        rawContent = extracted.rawContent;
        rawReasoning = extracted.rawReasoning;
      } catch {
        throw new Error('پاسخ دریافتی از سرور قابل خواندن نبود (JSON نامعتبر).');
      }
    }

    const finalParsed = parseAIResponseActions(rawContent, rawReasoning);
    if (!finalParsed.content && finalParsed.actions.length === 0) {
      if (rawReasoning.trim() || HAS_REASONING_OPEN_RE.test(rawContent)) {
        return {
          content:
            'پاسخ مدل قبل از تکمیل متن نهایی قطع شد (سقف توکن در مرحله تفکر تمام شد). لطفاً مقدار max_tokens را در تنظیمات مربی افزایش بده یا درخواست را کوتاه‌تر بپرس.',
          actions: [],
        };
      }
      throw new Error('مدل هوش مصنوعی پاسخ خالی برگرداند. دوباره تلاش کن.');
    }

    return finalParsed;
  } catch (err) {
    if (err instanceof Error && !(err instanceof TypeError) && err.name !== 'AbortError') {
      throw err;
    }
    throw new Error(mapAIErrorToPersian(null, undefined, err, urlCheck.url));
  } finally {
    window.clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

// Validation constants are exported via ./aiCoachMeta
