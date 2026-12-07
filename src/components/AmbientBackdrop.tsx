import React from 'react';

interface AmbientBackdropProps {
  performanceMode?: boolean;
}

export const AmbientBackdrop: React.FC<AmbientBackdropProps> = React.memo(({performanceMode = false}) => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Primary luminous aurora wave (top-right in RTL) — pure smooth radial gradient, zero filter:blur */}
      <div
        className={`aurora-grad-1 absolute -top-36 -right-36 h-[34rem] w-[34rem] sm:h-[44rem] sm:w-[44rem] rounded-full ${
          performanceMode ? '' : 'aurora-orb-1'
        }`}
      />

      {/* Secondary analogous aurora wave (mid-left) */}
      <div
        className={`aurora-grad-2 absolute top-[22%] -left-40 h-[32rem] w-[32rem] sm:h-[42rem] sm:w-[42rem] rounded-full ${
          performanceMode ? '' : 'aurora-orb-2'
        }`}
      />

      {/* Tertiary bottom ambient aurora */}
      <div
        className={`aurora-grad-3 absolute -bottom-36 right-[4%] h-[30rem] w-[30rem] sm:h-[40rem] sm:w-[40rem] rounded-full ${
          performanceMode ? '' : 'aurora-orb-3'
        }`}
      />

      {/* Ultra-fine luminous dot-grid sheen (omitted in performance mode to avoid mask-image compositing cost) */}
      {!performanceMode && (
        <div
          className="absolute inset-0 opacity-[0.14] dark:opacity-[0.09]"
          style={{
            backgroundImage: 'radial-gradient(var(--border-strong) 1px, transparent 1px)',
            backgroundSize: '26px 26px',
            WebkitMaskImage:
              'radial-gradient(ellipse 85% 75% at 50% 25%, black 20%, transparent 100%)',
            maskImage:
              'radial-gradient(ellipse 85% 75% at 50% 25%, black 20%, transparent 100%)',
          }}
        />
      )}
    </div>
  );
});

AmbientBackdrop.displayName = 'AmbientBackdrop';
