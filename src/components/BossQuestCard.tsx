import React, {useEffect, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {Flame, ShieldAlert, Sparkles, Swords, Trophy} from 'lucide-react';
import {BOSS_CATALOG, BossFightState, NumeralSystem} from '../types';
import {getScaledBossStats, normalizeBossProgress} from '../lib/gamification';
import {formatDigits} from '../lib/jalali';
import {BossPortraitCanvas} from './BossPortraits';
import {RewardInline} from './RewardBadge';

interface BossQuestCardProps {
  bossState: BossFightState;
  num: NumeralSystem;
}

export const BossQuestCard: React.FC<BossQuestCardProps> = ({bossState, num}) => {
  const progressMap = normalizeBossProgress(bossState);

  const [hitNonces, setHitNonces] = useState<Record<string, number>>({});
  const [lastDamages, setLastDamages] = useState<Record<string, number | null>>({});

  const prevStateRef = useRef<Record<string, {hp: number; level: number; dmg: number}>>({});
  const timersRef = useRef<Record<string, number>>({});

  // Trigger brief hit-shake + floating damage pop on each boss when HP drops or levels up from a hit
  useEffect(() => {
    const prev = prevStateRef.current;
    const nextSnapshot: Record<string, {hp: number; level: number; dmg: number}> = {};

    for (const boss of BOSS_CATALOG) {
      const prog = progressMap[boss.id];
      nextSnapshot[boss.id] = {
        hp: prog.currentHp,
        level: prog.level,
        dmg: prog.totalDamageDealt,
      };

      const old = prev[boss.id];
      if (!old) continue;

      const deltaDmg = prog.totalDamageDealt - old.dmg;
      if (deltaDmg > 0) {
        setHitNonces((cur) => ({...cur, [boss.id]: (cur[boss.id] ?? 0) + 1}));
        setLastDamages((cur) => ({...cur, [boss.id]: deltaDmg}));

        if (timersRef.current[boss.id]) {
          window.clearTimeout(timersRef.current[boss.id]);
        }
        timersRef.current[boss.id] = window.setTimeout(() => {
          setLastDamages((cur) => ({...cur, [boss.id]: null}));
        }, 1150);
      }
    }

    prevStateRef.current = nextSnapshot;
  }, [progressMap]);

  useEffect(() => {
    return () => {
      for (const t of Object.values(timersRef.current)) {
        window.clearTimeout(t);
      }
    };
  }, []);

  const totalDefeats = Object.values(progressMap).reduce((sum, p) => sum + p.defeatedCount, 0);
  const totalDamageDealt = Math.max(
    bossState.totalDamageDealt ?? 0,
    Object.values(progressMap).reduce((sum, p) => sum + p.totalDamageDealt, 0)
  );

  return (
    <section data-tour="growth-boss-quest" className="app-card p-4 space-y-4">
      {/* Arena Header */}
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2 min-w-0">
            <Swords className="h-5 w-5 shrink-0 mt-0.5 text-[var(--accent)]" />
            <div className="min-w-0">
              <h2 className="text-sm font-black text-[var(--text-primary)] truncate">
                میدان نبرد هم‌زمان ۶ باس
              </h2>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                هر بخش برنامه مستقیماً به باس خودش ضربه می‌زند؛ با شکست هر باس سطح آن بالا می‌رود و جایزه‌اش بیشتر می‌شود.
              </p>
            </div>
          </div>
        </div>

        {/* Global Combat Summary Strip */}
        <div className="grid grid-cols-2 gap-2">
          <div className="p-2.5 app-control glass-inset flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-muted)]">
              <Trophy className="h-3.5 w-3.5 text-amber-500 shrink-0" />
              <span>مجموع پیروزی‌ها</span>
            </span>
            <span className="text-xs font-black text-amber-500 tabular-nums">
              {formatDigits(`${totalDefeats} بار`, num)}
            </span>
          </div>
          <div className="p-2.5 app-control glass-inset flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-muted)]">
              <Flame className="h-3.5 w-3.5 text-rose-500 shrink-0" />
              <span>کل دمیج ثبت‌شده</span>
            </span>
            <span className="text-xs font-black text-[var(--text-primary)] tabular-nums">
              {formatDigits(`${totalDamageDealt} HP`, num)}
            </span>
          </div>
        </div>
      </div>

      {/* 6 Simultaneous Boss Cards */}
      <div data-tour="boss-cards-grid" className="space-y-3">
        {BOSS_CATALOG.map((boss) => {
          const prog = progressMap[boss.id];
          const scaled = getScaledBossStats(boss, prog.level);
          const hpPercent =
            prog.maxHp > 0
              ? Math.max(0, Math.min(100, Math.round((prog.currentHp / prog.maxHp) * 100)))
              : 100;
          const drainedPercent = 100 - hpPercent;
          const hitNonce = hitNonces[boss.id] ?? 0;
          const lastDamage = lastDamages[boss.id] ?? null;

          return (
            <div
              key={boss.id}
              className="relative p-3.5 rounded-2xl border space-y-3 overflow-hidden"
              style={{
                background: `linear-gradient(155deg, ${boss.color}16 0%, rgba(15, 23, 42, 0.04) 65%, transparent 100%)`,
                borderColor: `${boss.color}48`,
              }}
            >
              <div className="flex items-start gap-3">
                {/* Boss Artwork with Top-to-Bottom Grayscale HP Drain */}
                <div className="relative shrink-0">
                  <BossPortraitCanvas
                    bossId={boss.id}
                    color={boss.color}
                    hpPercent={hpPercent}
                    isDefeated={false}
                    hitNonce={hitNonce}
                    size="card"
                    className="w-24 h-24 sm:w-28 sm:h-28"
                  />

                  {/* Floating Hit Damage Indicator */}
                  <AnimatePresence>
                    {lastDamage !== null && (
                      <motion.div
                        key={`dmg-${boss.id}-${hitNonce}`}
                        initial={{opacity: 0, y: 10, scale: 0.82}}
                        animate={{opacity: 1, y: -12, scale: 1.05}}
                        exit={{opacity: 0, y: -24, scale: 0.9}}
                        transition={{duration: 0.42, ease: 'easeOut'}}
                        dir="ltr"
                        className="absolute top-2 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-black shadow-lg tabular-nums pointer-events-none"
                      >
                        {formatDigits(`-${lastDamage}`, num)}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Boss Header, Level & Mechanic */}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    <h3 className="text-sm font-black text-[var(--text-primary)] truncate">
                      {boss.title}
                    </h3>
                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className="text-[10px] font-black px-2 py-0.5 rounded-md border tabular-nums"
                        style={{
                          backgroundColor: `${boss.color}1e`,
                          borderColor: `${boss.color}50`,
                          color: boss.color,
                        }}
                      >
                        {formatDigits(`سطح ${prog.level}`, num)}
                      </span>
                      {prog.defeatedCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-500 tabular-nums">
                          <Trophy className="h-2.5 w-2.5" />
                          {formatDigits(`×${prog.defeatedCount}`, num)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Clean unboxed hit trigger directly below boss name */}
                  <div
                    className="text-[11px] font-extrabold inline-flex items-center gap-1"
                    style={{color: boss.color}}
                  >
                    {boss.mechanicId === 'habits' ? (
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Swords className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{boss.mechanicLabel}</span>
                  </div>
                </div>
              </div>

              {/* Scaled HP Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="inline-flex items-center gap-1 text-rose-500">
                    <Flame className="h-3.5 w-3.5" />
                    <span>جان باس</span>
                  </span>
                  <span className="tabular-nums text-[var(--text-primary)]" dir="ltr">
                    {formatDigits(`${prog.currentHp} / ${prog.maxHp} HP`, num)}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${hpPercent}%`,
                      background: `linear-gradient(90deg, ${boss.color}, #ef4444)`,
                    }}
                  />
                </div>
              </div>

              {/* Scaled Rewards & Boss Damage Footer */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-[10.5px] flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap font-bold">
                  <span className="text-[var(--text-muted)]">پاداش شکست:</span>
                  <RewardInline
                    coins={scaled.coinReward}
                    xp={scaled.xpReward}
                    coinsFirst
                    numeralSystem={num}
                  />
                </div>
                <span className="text-[10px] font-bold text-[var(--text-muted)] tabular-nums">
                  {formatDigits(`دمیج کل: ${prog.totalDamageDealt}`, num)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Defeated Boss Victory Badges Strip */}
      {bossState.defeatedHistory.length > 0 && (
        <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--text-secondary)]">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            <span>
              تاریخچه شکست باس‌ها ({formatDigits(bossState.defeatedHistory.length, num)})
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {bossState.defeatedHistory.slice(0, 12).map((rec) => (
              <span
                key={rec.id}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/12 border border-amber-500/30 text-[10.5px] font-extrabold text-amber-600 dark:text-amber-300"
              >
                <Sparkles className="h-3 w-3 text-amber-500" />
                <span>{rec.badgeTitle}</span>
                {rec.level && (
                  <span className="text-[9.5px] opacity-80 tabular-nums">
                    ({formatDigits(`سطح ${rec.level}`, num)})
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
