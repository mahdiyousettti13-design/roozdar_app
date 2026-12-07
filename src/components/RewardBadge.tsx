import React from 'react';
import {NumeralSystem} from '../types';
import {formatDigits} from '../lib/jalali';

interface SignedNumberProps {
  value: number;
  numeralSystem: NumeralSystem;
  alwaysShowPlus?: boolean;
  className?: string;
}

/**
 * Renders a signed number (+20, -12, etc.) strictly isolated in LTR BiDi context
 * so the +/- sign never jumps away from its digits inside Persian RTL text.
 */
export const SignedNumber: React.FC<SignedNumberProps> = ({
  value,
  numeralSystem,
  alwaysShowPlus = true,
  className = '',
}) => {
  const sign = value < 0 ? '-' : alwaysShowPlus && value > 0 ? '+' : '';
  const absDigits = formatDigits(Math.abs(value), numeralSystem);
  return (
    <span
      dir="ltr"
      style={{unicodeBidi: 'isolate'}}
      className={`tabular-nums inline-block ${className}`}
    >
      {sign}
      {absDigits}
    </span>
  );
};

interface RewardInlineProps {
  xp?: number;
  coins?: number;
  numeralSystem: NumeralSystem;
  separator?: string;
  prefix?: string;
  suffix?: string;
  alwaysShowPlus?: boolean;
  coinsFirst?: boolean;
  className?: string;
  xpClassName?: string;
  coinClassName?: string;
  noWrap?: boolean;
}

/**
 * BiDi-safe reward renderer.
 * Renders XP, separator (|), and Coins in strictly isolated spans inside an RTL inline-flex
 * container so numbers, +/- signs, English "XP", and Persian "سکه" never reorder or collide.
 */
export const RewardInline: React.FC<RewardInlineProps> = ({
  xp,
  coins,
  numeralSystem,
  separator = '|',
  prefix,
  suffix,
  alwaysShowPlus = true,
  coinsFirst = false,
  className = '',
  xpClassName = '',
  coinClassName = '',
  noWrap = false,
}) => {
  const showXp = typeof xp === 'number' && xp !== 0;
  const showCoins = typeof coins === 'number' && coins !== 0;

  if (!showXp && !showCoins) return null;

  const xpNode = showXp ? (
    <span
      dir="ltr"
      style={{unicodeBidi: 'isolate'}}
      className={`inline-flex items-center gap-1 tabular-nums ${xpClassName}`}
    >
      <SignedNumber
        value={xp}
        numeralSystem={numeralSystem}
        alwaysShowPlus={alwaysShowPlus}
      />
      <span>XP</span>
    </span>
  ) : null;

  const coinsNode = showCoins ? (
    <span
      dir="rtl"
      style={{unicodeBidi: 'isolate'}}
      className={`inline-flex items-center gap-1 tabular-nums ${coinClassName}`}
    >
      <SignedNumber
        value={coins}
        numeralSystem={numeralSystem}
        alwaysShowPlus={alwaysShowPlus}
      />
      <span>سکه</span>
    </span>
  ) : null;

  const sepNode =
    showXp && showCoins ? (
      <span className="opacity-45 select-none font-normal" aria-hidden="true">
        {separator}
      </span>
    ) : null;

  return (
    <span
      dir="rtl"
      className={`inline-flex ${noWrap ? 'flex-nowrap whitespace-nowrap' : 'flex-wrap'} items-center gap-x-2 gap-y-0.5 ${className}`}
    >
      {prefix && <span>{prefix}</span>}

      {coinsFirst ? (
        <>
          {coinsNode}
          {sepNode}
          {xpNode}
        </>
      ) : (
        <>
          {xpNode}
          {sepNode}
          {coinsNode}
        </>
      )}

      {suffix && <span>{suffix}</span>}
    </span>
  );
};
