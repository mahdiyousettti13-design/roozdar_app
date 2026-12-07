import React, {useEffect, useState} from 'react';
import {motion} from 'motion/react';

export interface BossPortraitProps {
  bossId: string;
  color: string;
  /** Remaining HP percentage from 0 to 100 */
  hpPercent: number;
  /** Whether boss is in 0% / defeated state */
  isDefeated?: boolean;
  /** Increments whenever the boss takes a hit to trigger short shake + impact flash */
  hitNonce?: number;
  /** Visual scale preset */
  size?: 'hero' | 'card';
  /** Optional className override */
  className?: string;
}

const BOSS_IMAGE_MODULES = import.meta.glob<string>('../assets/bosses/*.webp', {
  eager: true,
  import: 'default',
});

const BOSS_URL_BY_FILE = new Map<string, string>();
for (const [fullPath, url] of Object.entries(BOSS_IMAGE_MODULES)) {
  const base = fullPath.split('/').pop() ?? fullPath;
  BOSS_URL_BY_FILE.set(base, url);
}

const BOSS_FILE_MAP: Record<string, string> = {
  boss_fog_of_doubt: 'fog-of-doubt.webp',
  boss_shadow_procrastination: 'shadow-of-procrastination.webp',
  boss_dragon_distraction: 'dragon-of-distraction.webp',
  boss_giant_fatigue: 'giant-of-fatigue.webp',
  boss_lord_chaos: 'lord-of-chaos.webp',
  boss_titan_delay: 'titan-of-eternal-delay.webp',
};

function resolveBossImage(bossId: string): string {
  const file = BOSS_FILE_MAP[bossId] ?? BOSS_FILE_MAP.boss_fog_of_doubt;
  return BOSS_URL_BY_FILE.get(file) ?? '';
}

/**
 * Uploaded Boss Portrait with Top-to-Bottom Grayscale HP Drain:
 * - Full-color boss artwork underneath (from standardized src/assets/bosses/*.webp)
 * - Clipped grayscale(100%) artwork layer on top (`inset(0 0 ${hpPercent}% 0)`)
 *   so missing HP drains color precisely from TOP to BOTTOM
 * - Glowing energy fracture line along the drain border
 * - Brief hit shake + crimson impact flash when hitNonce changes
 * - Full grayscale + «شکست‌خورده» stamp when HP reaches 0% or boss is defeated
 */
export const BossPortraitCanvas: React.FC<BossPortraitProps> = ({
  bossId,
  color,
  hpPercent,
  isDefeated = false,
  hitNonce = 0,
  size = 'hero',
  className = '',
}) => {
  const imageSrc = resolveBossImage(bossId);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageSrc]);

  const clampedHp = isDefeated ? 0 : Math.max(0, Math.min(100, hpPercent));
  const drainedPercent = 100 - clampedHp;
  const showBoundary = clampedHp > 0 && clampedHp < 100;
  const defeatedLook = isDefeated || clampedHp <= 0;

  const renderArtworkLayer = (isGrayLayer: boolean) => {
    if (imageSrc && !imgFailed) {
      return (
        <img
          src={imageSrc}
          alt={isGrayLayer ? '' : 'تصویر باس نبرد'}
          aria-hidden={isGrayLayer ? true : undefined}
          loading="eager"
          decoding="async"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover select-none block"
        />
      );
    }

    return (
      <div
        aria-hidden="true"
        className="h-full w-full flex items-center justify-center"
        style={{
          background: `radial-gradient(circle at 50% 35%, ${color}55 0%, #090d16 78%)`,
        }}
      >
        <span
          className="h-10 w-10 rounded-full border-2 flex items-center justify-center text-base font-black"
          style={{borderColor: color, color}}
        >
          ⚔
        </span>
      </div>
    );
  };

  return (
    <motion.div
      key={`boss-shake-${hitNonce}`}
      initial={hitNonce > 0 ? {x: -6, rotate: -1.6, scale: 0.985} : false}
      animate={{x: 0, rotate: 0, scale: 1}}
      transition={{
        type: 'spring',
        stiffness: 650,
        damping: 18,
        mass: 0.7,
      }}
      className={`relative aspect-square overflow-hidden select-none border bg-slate-950 ${
        size === 'hero' ? 'rounded-2xl shadow-lg' : 'rounded-xl shadow-sm'
      } ${className}`}
      style={{
        borderColor: defeatedLook ? 'rgba(148, 163, 184, 0.35)' : `${color}66`,
      }}
    >
      {/* Layer 1: Vivid Full-Color Boss Portrait */}
      {renderArtworkLayer(false)}

      {/* Layer 2: Top-to-Bottom Grayscale Drain Overlay */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          filter: 'grayscale(100%) brightness(0.62) contrast(1.12)',
          clipPath: `inset(0 0 ${clampedHp}% 0)`,
          WebkitClipPath: `inset(0 0 ${clampedHp}% 0)`,
          transform: 'translateZ(0)',
          backfaceVisibility: 'hidden',
          transition: 'clip-path 480ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {renderArtworkLayer(true)}
        {/* Subtle Desaturated Ash Veil on Drained Region */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(15, 23, 42, 0.34) 0%, rgba(15, 23, 42, 0.14) 100%)',
          }}
        />
      </div>

      {/* Glowing Fracture / Drain Boundary Line */}
      {showBoundary && (
        <div
          className="absolute inset-x-0 pointer-events-none z-10"
          style={{
            top: `${drainedPercent}%`,
            transform: 'translateY(-50%)',
            transition: 'top 480ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {/* Ambient Glow Band */}
          <div
            className="h-3 w-full"
            style={{
              background: `linear-gradient(180deg, transparent 0%, ${color}88 50%, transparent 100%)`,
            }}
          />
          {/* Jagged Energy Crack SVG */}
          <svg
            viewBox="0 0 240 12"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-3 overflow-visible"
            aria-hidden="true"
          >
            <polyline
              points="0,6 24,4 44,8 70,5 96,7 122,3 148,8 174,5 202,7 224,4 240,6"
              fill="none"
              stroke={color}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points="0,6 24,4 44,8 70,5 96,7 122,3 148,8 174,5 202,7 224,4 240,6"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.15"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.92"
            />
          </svg>
        </div>
      )}

      {/* Brief Crimson Impact Flash on Hit */}
      {hitNonce > 0 && (
        <motion.div
          key={`flash-${hitNonce}`}
          initial={{opacity: 0.65}}
          animate={{opacity: 0}}
          transition={{duration: 0.32, ease: 'easeOut'}}
          className="absolute inset-0 pointer-events-none z-20"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.45), rgba(239,68,68,0.42) 65%, transparent 100%)',
          }}
        />
      )}

      {/* Defeated Stamp Overlay (0% HP or Defeated Boss) */}
      {defeatedLook && (
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none bg-slate-950/28">
          <div
            className={`-rotate-12 border-2 border-rose-500/90 bg-slate-950/85 text-rose-400 font-black tracking-wide shadow-lg ${
              size === 'hero'
                ? 'px-3.5 py-1 rounded-xl text-sm border-[2.5px]'
                : 'px-2 py-0.5 rounded-lg text-[10px]'
            }`}
            style={{
              boxShadow: '0 0 18px rgba(244, 63, 94, 0.35)',
            }}
          >
            شکست‌خورده
          </div>
        </div>
      )}
    </motion.div>
  );
};
