import {ACCENT_PRESETS, AccentPresetId, AppSettings} from '../types';
import {syncNativeSystemBars} from './widgetBridge';

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface HSL {
  h: number;
  s: number;
  l: number;
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '').trim();
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }
  return {r: 99, g: 102, b: 241};
}

function rgbToHsl({r, g, b}: RGB): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }

  return {h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100)};
}

function hslToRgb(h: number, s: number, l: number): RGB {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hn < 60) {
    [r1, g1, b1] = [c, x, 0];
  } else if (hn < 120) {
    [r1, g1, b1] = [x, c, 0];
  } else if (hn < 180) {
    [r1, g1, b1] = [0, c, x];
  } else if (hn < 240) {
    [r1, g1, b1] = [0, x, c];
  } else if (hn < 300) {
    [r1, g1, b1] = [x, 0, c];
  } else {
    [r1, g1, b1] = [c, 0, x];
  }

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

function rgbToHex({r, g, b}: RGB): string {
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b
    .toString(16)
    .padStart(2, '0')}`;
}

function hslStr(h: number, s: number, l: number, a?: number): string {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, Math.round(s)));
  const ln = Math.max(0, Math.min(100, Math.round(l)));
  return a === undefined
    ? `hsl(${hn}, ${sn}%, ${ln}%)`
    : `hsla(${hn}, ${sn}%, ${ln}%, ${a})`;
}

function getReadableContrast(hex: string): '#ffffff' | '#111827' {
  const {r, g, b} = hexToRgb(hex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.64 ? '#111827' : '#ffffff';
}

export function isPrestigePreset(preset: AccentPresetId): boolean {
  return (
    preset === 'prestige_royal_gold' ||
    preset === 'prestige_cyberpunk' ||
    preset === 'prestige_night_emerald' ||
    preset === 'prestige_dark_ruby' ||
    preset === 'prestige_obsidian_rose' ||
    preset === 'prestige_matrix' ||
    preset === 'prestige_amethyst' ||
    preset === 'prestige_solar_emperor'
  );
}

const PRESET_HEX_MAP: Record<AccentPresetId, string> = {
  ocean: '#2563eb',
  violet: '#6366f1',
  emerald: '#059669',
  sunset: '#ea580c',
  rosegold: '#e11d74',
  crimson: '#dc2626',
  amber: '#d97706',
  silver: '#52525b',
  custom: '#2563eb',
  prestige_turquoise: '#0d9488',
  prestige_lavender: '#8b5cf6',
  prestige_copper: '#c2410c',
  prestige_arctic: '#0284c7',
  prestige_obsidian_rose: '#f43f5e',
  prestige_matrix: '#22c55e',
  prestige_amethyst: '#a855f7',
  prestige_solar_emperor: '#f97316',
  prestige_royal_gold: '#eab308',
  prestige_cyberpunk: '#ec4899',
  prestige_night_emerald: '#10b981',
  prestige_dark_ruby: '#e11d48',
};

export function resolveAccentHex(settings: AppSettings): string {
  return PRESET_HEX_MAP[settings.accentPreset] ?? '#2563eb';
}

export function getPresetGradient(hex: string): string {
  const {h, s, l} = rgbToHsl(hexToRgb(hex));
  const isNeutral = s < 12;
  if (isNeutral) {
    return `linear-gradient(135deg, hsl(${h}, 5%, ${Math.min(74, l + 18)}%), hsl(${h}, 5%, ${Math.max(24, l - 12)}%))`;
  }
  const h2 = (h + 24) % 360;
  return `linear-gradient(135deg, ${hex} 0%, ${hslStr(h2, Math.min(96, s + 6), Math.min(62, l + 6))} 100%)`;
}

function applyPrestigeTheme(root: HTMLElement, preset: AccentPresetId): string {
  root.classList.add('dark');
  root.classList.remove('amoled');

  if (preset === 'prestige_matrix') {
    root.style.setProperty('--bg-canvas', '#020b05');
    root.style.setProperty('--bg-surface', '#05160a');
    root.style.setProperty('--bg-surface-muted', '#092211');
    root.style.setProperty('--bg-glass', 'rgba(6, 24, 12, 0.56)');
    root.style.setProperty('--bg-glass-strong', 'rgba(6, 24, 12, 0.82)');
    root.style.setProperty('--bg-glass-control', 'rgba(10, 36, 18, 0.56)');
    root.style.setProperty('--text-primary', '#f0fdf4');
    root.style.setProperty('--text-secondary', '#bbf7d0');
    root.style.setProperty('--text-muted', '#4ade80');
    root.style.setProperty('--border-subtle', 'rgba(34, 197, 94, 0.25)');
    root.style.setProperty('--border-strong', 'rgba(74, 222, 128, 0.45)');
    root.style.setProperty('--glass-highlight', 'rgba(187, 247, 208, 0.25)');
    root.style.setProperty('--glass-border-glow', 'rgba(34, 197, 94, 0.34)');
    root.style.setProperty('--glass-shadow', '0 20px 46px -14px rgba(0,0,0,0.85), 0 0 34px -12px rgba(34,197,94,0.38)');
    root.style.setProperty('--orb-1', 'rgba(34, 197, 94, 0.38)');
    root.style.setProperty('--orb-2', 'rgba(16, 185, 129, 0.28)');
    root.style.setProperty('--orb-3', 'rgba(74, 222, 128, 0.22)');
    root.style.setProperty('--accent', '#22c55e');
    root.style.setProperty('--accent-secondary', '#10b981');
    root.style.setProperty('--accent-tertiary', '#4ade80');
    root.style.setProperty('--accent-hover', '#4ade80');
    root.style.setProperty('--accent-grad', 'linear-gradient(135deg, #22c55e 0%, #059669 100%)');
    root.style.setProperty('--accent-soft', 'rgba(34, 197, 94, 0.2)');
    root.style.setProperty('--accent-soft-strong', 'rgba(34, 197, 94, 0.34)');
    root.style.setProperty('--accent-glow', 'rgba(34, 197, 94, 0.54)');
    root.style.setProperty('--accent-contrast', '#052e16');
    root.style.setProperty('--night-bg-1', '#020d06');
    root.style.setProperty('--night-bg-2', '#051f0e');
    root.style.setProperty('--night-bg-3', '#092e16');
    root.style.setProperty('--night-glow', 'rgba(34, 197, 94, 0.45)');
    root.style.setProperty('--night-border', 'rgba(74, 222, 128, 0.32)');
    root.style.setProperty('--night-tint', '#bbf7d0');
  } else if (preset === 'prestige_amethyst') {
    root.style.setProperty('--bg-canvas', '#090414');
    root.style.setProperty('--bg-surface', '#130926');
    root.style.setProperty('--bg-surface-muted', '#1d0f38');
    root.style.setProperty('--bg-glass', 'rgba(22, 11, 44, 0.56)');
    root.style.setProperty('--bg-glass-strong', 'rgba(22, 11, 44, 0.82)');
    root.style.setProperty('--bg-glass-control', 'rgba(34, 17, 66, 0.56)');
    root.style.setProperty('--text-primary', '#faf5ff');
    root.style.setProperty('--text-secondary', '#e9d5ff');
    root.style.setProperty('--text-muted', '#c084fc');
    root.style.setProperty('--border-subtle', 'rgba(168, 85, 247, 0.26)');
    root.style.setProperty('--border-strong', 'rgba(192, 132, 252, 0.44)');
    root.style.setProperty('--glass-highlight', 'rgba(233, 213, 255, 0.26)');
    root.style.setProperty('--glass-border-glow', 'rgba(168, 85, 247, 0.34)');
    root.style.setProperty('--glass-shadow', '0 20px 46px -14px rgba(0,0,0,0.82), 0 0 36px -12px rgba(168,85,247,0.42)');
    root.style.setProperty('--orb-1', 'rgba(168, 85, 247, 0.42)');
    root.style.setProperty('--orb-2', 'rgba(139, 92, 246, 0.32)');
    root.style.setProperty('--orb-3', 'rgba(217, 70, 239, 0.26)');
    root.style.setProperty('--accent', '#a855f7');
    root.style.setProperty('--accent-secondary', '#d946ef');
    root.style.setProperty('--accent-tertiary', '#c084fc');
    root.style.setProperty('--accent-hover', '#c084fc');
    root.style.setProperty('--accent-grad', 'linear-gradient(135deg, #a855f7 0%, #7e22ce 50%, #d946ef 100%)');
    root.style.setProperty('--accent-soft', 'rgba(168, 85, 247, 0.22)');
    root.style.setProperty('--accent-soft-strong', 'rgba(168, 85, 247, 0.36)');
    root.style.setProperty('--accent-glow', 'rgba(168, 85, 247, 0.56)');
    root.style.setProperty('--accent-contrast', '#ffffff');
    root.style.setProperty('--night-bg-1', '#0b0518');
    root.style.setProperty('--night-bg-2', '#190b33');
    root.style.setProperty('--night-bg-3', '#27114d');
    root.style.setProperty('--night-glow', 'rgba(168, 85, 247, 0.48)');
    root.style.setProperty('--night-border', 'rgba(192, 132, 252, 0.34)');
    root.style.setProperty('--night-tint', '#e9d5ff');

  } else if (preset === 'prestige_solar_emperor') {
    root.style.setProperty('--bg-canvas', '#0f0602');
    root.style.setProperty('--bg-surface', '#1c0c04');
    root.style.setProperty('--bg-surface-muted', '#2b1207');
    root.style.setProperty('--bg-glass', 'rgba(32, 13, 5, 0.56)');
    root.style.setProperty('--bg-glass-strong', 'rgba(32, 13, 5, 0.82)');
    root.style.setProperty('--bg-glass-control', 'rgba(48, 20, 8, 0.56)');
    root.style.setProperty('--text-primary', '#fff7ed');
    root.style.setProperty('--text-secondary', '#fed7aa');
    root.style.setProperty('--text-muted', '#fb923c');
    root.style.setProperty('--border-subtle', 'rgba(249, 115, 22, 0.26)');
    root.style.setProperty('--border-strong', 'rgba(251, 146, 60, 0.46)');
    root.style.setProperty('--glass-highlight', 'rgba(254, 215, 170, 0.28)');
    root.style.setProperty('--glass-border-glow', 'rgba(249, 115, 22, 0.36)');
    root.style.setProperty('--glass-shadow', '0 20px 46px -14px rgba(0,0,0,0.84), 0 0 38px -12px rgba(249,115,22,0.45)');
    root.style.setProperty('--orb-1', 'rgba(249, 115, 22, 0.42)');
    root.style.setProperty('--orb-2', 'rgba(234, 179, 8, 0.34)');
    root.style.setProperty('--orb-3', 'rgba(239, 68, 68, 0.28)');
    root.style.setProperty('--accent', '#f97316');
    root.style.setProperty('--accent-secondary', '#eab308');
    root.style.setProperty('--accent-tertiary', '#fb923c');
    root.style.setProperty('--accent-hover', '#fb923c');
    root.style.setProperty('--accent-grad', 'linear-gradient(135deg, #f97316 0%, #eab308 55%, #dc2626 100%)');
    root.style.setProperty('--accent-soft', 'rgba(249, 115, 22, 0.22)');
    root.style.setProperty('--accent-soft-strong', 'rgba(249, 115, 22, 0.36)');
    root.style.setProperty('--accent-glow', 'rgba(249, 115, 22, 0.56)');
    root.style.setProperty('--accent-contrast', '#ffffff');
    root.style.setProperty('--night-bg-1', '#120702');
    root.style.setProperty('--night-bg-2', '#260f05');
    root.style.setProperty('--night-bg-3', '#381608');
    root.style.setProperty('--night-glow', 'rgba(249, 115, 22, 0.48)');
    root.style.setProperty('--night-border', 'rgba(251, 146, 60, 0.34)');
    root.style.setProperty('--night-tint', '#fed7aa');
  } else if (preset === 'prestige_obsidian_rose') {
    root.style.setProperty('--bg-canvas', '#0c0609');
    root.style.setProperty('--bg-surface', '#180c12');
    root.style.setProperty('--bg-surface-muted', '#24121b');
    root.style.setProperty('--bg-glass', 'rgba(28, 13, 21, 0.56)');
    root.style.setProperty('--bg-glass-strong', 'rgba(28, 13, 21, 0.82)');
    root.style.setProperty('--bg-glass-control', 'rgba(42, 19, 31, 0.56)');
    root.style.setProperty('--text-primary', '#fff1f2');
    root.style.setProperty('--text-secondary', '#fecdd3');
    root.style.setProperty('--text-muted', '#fb7185');
    root.style.setProperty('--border-subtle', 'rgba(244, 63, 94, 0.24)');
    root.style.setProperty('--border-strong', 'rgba(251, 113, 133, 0.44)');
    root.style.setProperty('--glass-highlight', 'rgba(254, 205, 211, 0.25)');
    root.style.setProperty('--glass-border-glow', 'rgba(244, 63, 94, 0.34)');
    root.style.setProperty('--glass-shadow', '0 20px 46px -14px rgba(0,0,0,0.82), 0 0 34px -12px rgba(244,63,94,0.4)');
    root.style.setProperty('--orb-1', 'rgba(244, 63, 94, 0.38)');
    root.style.setProperty('--orb-2', 'rgba(236, 72, 153, 0.3)');
    root.style.setProperty('--orb-3', 'rgba(251, 113, 133, 0.22)');
    root.style.setProperty('--accent', '#fb7185');
    root.style.setProperty('--accent-secondary', '#ec4899');
    root.style.setProperty('--accent-tertiary', '#fda4af');
    root.style.setProperty('--accent-hover', '#fda4af');
    root.style.setProperty('--accent-grad', 'linear-gradient(135deg, #fb7185 0%, #db2777 100%)');
    root.style.setProperty('--accent-soft', 'rgba(251, 113, 133, 0.2)');
    root.style.setProperty('--accent-soft-strong', 'rgba(251, 113, 133, 0.34)');
    root.style.setProperty('--accent-glow', 'rgba(251, 113, 133, 0.52)');
    root.style.setProperty('--accent-contrast', '#ffffff');
    root.style.setProperty('--night-bg-1', '#0e070b');
    root.style.setProperty('--night-bg-2', '#1f0e17');
    root.style.setProperty('--night-bg-3', '#2e1422');
    root.style.setProperty('--night-glow', 'rgba(251, 113, 133, 0.45)');
    root.style.setProperty('--night-border', 'rgba(253, 164, 175, 0.32)');
    root.style.setProperty('--night-tint', '#fecdd3');
  } else if (preset === 'prestige_royal_gold') {
    root.style.setProperty('--bg-canvas', '#080705');
    root.style.setProperty('--bg-surface', '#12100b');
    root.style.setProperty('--bg-surface-muted', '#1b170e');
    root.style.setProperty('--bg-glass', 'rgba(22, 18, 10, 0.56)');
    root.style.setProperty('--bg-glass-strong', 'rgba(22, 18, 10, 0.82)');
    root.style.setProperty('--bg-glass-control', 'rgba(34, 27, 14, 0.58)');
    root.style.setProperty('--text-primary', '#fefce8');
    root.style.setProperty('--text-secondary', '#e7dfc6');
    root.style.setProperty('--text-muted', '#a89b78');
    root.style.setProperty('--border-subtle', 'rgba(234, 179, 8, 0.24)');
    root.style.setProperty('--border-strong', 'rgba(250, 204, 21, 0.44)');
    root.style.setProperty('--glass-highlight', 'rgba(254, 240, 138, 0.28)');
    root.style.setProperty('--glass-border-glow', 'rgba(234, 179, 8, 0.34)');
    root.style.setProperty('--glass-shadow', '0 20px 46px -14px rgba(0,0,0,0.82), 0 0 34px -12px rgba(234,179,8,0.34)');
    root.style.setProperty('--orb-1', 'rgba(234, 179, 8, 0.34)');
    root.style.setProperty('--orb-2', 'rgba(217, 119, 6, 0.26)');
    root.style.setProperty('--orb-3', 'rgba(250, 204, 21, 0.2)');
    root.style.setProperty('--accent', '#eab308');
    root.style.setProperty('--accent-secondary', '#f59e0b');
    root.style.setProperty('--accent-tertiary', '#fde047');
    root.style.setProperty('--accent-hover', '#facc15');
    root.style.setProperty('--accent-grad', 'linear-gradient(135deg, #facc15 0%, #d97706 100%)');
    root.style.setProperty('--accent-soft', 'rgba(234, 179, 8, 0.2)');
    root.style.setProperty('--accent-soft-strong', 'rgba(234, 179, 8, 0.34)');
    root.style.setProperty('--accent-glow', 'rgba(234, 179, 8, 0.52)');
    root.style.setProperty('--accent-contrast', '#111827');
    root.style.setProperty('--night-bg-1', '#0c0a05');
    root.style.setProperty('--night-bg-2', '#1a1408');
    root.style.setProperty('--night-bg-3', '#271c09');
    root.style.setProperty('--night-glow', 'rgba(234, 179, 8, 0.45)');
    root.style.setProperty('--night-border', 'rgba(250, 204, 21, 0.32)');
    root.style.setProperty('--night-tint', '#fef08a');
  } else if (preset === 'prestige_cyberpunk') {
    root.style.setProperty('--bg-canvas', '#080617');
    root.style.setProperty('--bg-surface', '#110d28');
    root.style.setProperty('--bg-surface-muted', '#1b143b');
    root.style.setProperty('--bg-glass', 'rgba(18, 13, 44, 0.54)');
    root.style.setProperty('--bg-glass-strong', 'rgba(18, 13, 44, 0.8)');
    root.style.setProperty('--bg-glass-control', 'rgba(30, 22, 66, 0.56)');
    root.style.setProperty('--text-primary', '#fdf4ff');
    root.style.setProperty('--text-secondary', '#e9d5ff');
    root.style.setProperty('--text-muted', '#a78bfa');
    root.style.setProperty('--border-subtle', 'rgba(236, 72, 153, 0.26)');
    root.style.setProperty('--border-strong', 'rgba(6, 182, 212, 0.44)');
    root.style.setProperty('--glass-highlight', 'rgba(103, 232, 249, 0.28)');
    root.style.setProperty('--glass-border-glow', 'rgba(236, 72, 153, 0.32)');
    root.style.setProperty('--glass-shadow', '0 20px 46px -14px rgba(0,0,0,0.78), 0 0 36px -12px rgba(236,72,153,0.4)');
    root.style.setProperty('--orb-1', 'rgba(236, 72, 153, 0.4)');
    root.style.setProperty('--orb-2', 'rgba(6, 182, 212, 0.34)');
    root.style.setProperty('--orb-3', 'rgba(168, 85, 247, 0.3)');
    root.style.setProperty('--accent', '#ec4899');
    root.style.setProperty('--accent-secondary', '#06b6d4');
    root.style.setProperty('--accent-tertiary', '#a855f7');
    root.style.setProperty('--accent-hover', '#f472b6');
    root.style.setProperty('--accent-grad', 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 52%, #06b6d4 100%)');
    root.style.setProperty('--accent-soft', 'rgba(236, 72, 153, 0.22)');
    root.style.setProperty('--accent-soft-strong', 'rgba(236, 72, 153, 0.36)');
    root.style.setProperty('--accent-glow', 'rgba(236, 72, 153, 0.56)');
    root.style.setProperty('--accent-contrast', '#ffffff');
    root.style.setProperty('--night-bg-1', '#09061a');
    root.style.setProperty('--night-bg-2', '#1a0c36');
    root.style.setProperty('--night-bg-3', '#0a2540');
    root.style.setProperty('--night-glow', 'rgba(236, 72, 153, 0.5)');
    root.style.setProperty('--night-border', 'rgba(34, 211, 238, 0.34)');
    root.style.setProperty('--night-tint', '#a5f3fc');
  } else if (preset === 'prestige_night_emerald') {
    root.style.setProperty('--bg-canvas', '#03110d');
    root.style.setProperty('--bg-surface', '#071d17');
    root.style.setProperty('--bg-surface-muted', '#0c2921');
    root.style.setProperty('--bg-glass', 'rgba(8, 30, 24, 0.54)');
    root.style.setProperty('--bg-glass-strong', 'rgba(8, 30, 24, 0.8)');
    root.style.setProperty('--bg-glass-control', 'rgba(13, 45, 36, 0.54)');
    root.style.setProperty('--text-primary', '#ecfdf5');
    root.style.setProperty('--text-secondary', '#bbf7d0');
    root.style.setProperty('--text-muted', '#6ee7b7');
    root.style.setProperty('--border-subtle', 'rgba(16, 185, 129, 0.24)');
    root.style.setProperty('--border-strong', 'rgba(52, 211, 153, 0.42)');
    root.style.setProperty('--glass-highlight', 'rgba(167, 243, 208, 0.24)');
    root.style.setProperty('--glass-border-glow', 'rgba(16, 185, 129, 0.3)');
    root.style.setProperty('--glass-shadow', '0 20px 46px -14px rgba(0,0,0,0.8), 0 0 34px -12px rgba(16,185,129,0.36)');
    root.style.setProperty('--orb-1', 'rgba(16, 185, 129, 0.38)');
    root.style.setProperty('--orb-2', 'rgba(20, 184, 166, 0.3)');
    root.style.setProperty('--orb-3', 'rgba(5, 150, 105, 0.26)');
    root.style.setProperty('--accent', '#10b981');
    root.style.setProperty('--accent-secondary', '#14b8a6');
    root.style.setProperty('--accent-tertiary', '#34d399');
    root.style.setProperty('--accent-hover', '#34d399');
    root.style.setProperty('--accent-grad', 'linear-gradient(135deg, #10b981 0%, #0d9488 100%)');
    root.style.setProperty('--accent-soft', 'rgba(16, 185, 129, 0.22)');
    root.style.setProperty('--accent-soft-strong', 'rgba(16, 185, 129, 0.36)');
    root.style.setProperty('--accent-glow', 'rgba(16, 185, 129, 0.52)');
    root.style.setProperty('--accent-contrast', '#ffffff');
    root.style.setProperty('--night-bg-1', '#03120e');
    root.style.setProperty('--night-bg-2', '#06261d');
    root.style.setProperty('--night-bg-3', '#09342a');
    root.style.setProperty('--night-glow', 'rgba(16, 185, 129, 0.45)');
    root.style.setProperty('--night-border', 'rgba(52, 211, 153, 0.32)');
    root.style.setProperty('--night-tint', '#a7f3d0');
  } else {
    // prestige_dark_ruby
    root.style.setProperty('--bg-canvas', '#120408');
    root.style.setProperty('--bg-surface', '#1e0810');
    root.style.setProperty('--bg-surface-muted', '#2b0d17');
    root.style.setProperty('--bg-glass', 'rgba(34, 10, 19, 0.56)');
    root.style.setProperty('--bg-glass-strong', 'rgba(34, 10, 19, 0.82)');
    root.style.setProperty('--bg-glass-control', 'rgba(48, 14, 27, 0.56)');
    root.style.setProperty('--text-primary', '#fff1f2');
    root.style.setProperty('--text-secondary', '#fecdd3');
    root.style.setProperty('--text-muted', '#fda4af');
    root.style.setProperty('--border-subtle', 'rgba(225, 29, 72, 0.26)');
    root.style.setProperty('--border-strong', 'rgba(251, 113, 133, 0.42)');
    root.style.setProperty('--glass-highlight', 'rgba(254, 205, 211, 0.24)');
    root.style.setProperty('--glass-border-glow', 'rgba(225, 29, 72, 0.34)');
    root.style.setProperty('--glass-shadow', '0 20px 46px -14px rgba(0,0,0,0.82), 0 0 36px -12px rgba(225,29,72,0.42)');
    root.style.setProperty('--orb-1', 'rgba(225, 29, 72, 0.42)');
    root.style.setProperty('--orb-2', 'rgba(190, 18, 60, 0.32)');
    root.style.setProperty('--orb-3', 'rgba(244, 63, 94, 0.24)');
    root.style.setProperty('--accent', '#f43f5e');
    root.style.setProperty('--accent-secondary', '#e11d48');
    root.style.setProperty('--accent-tertiary', '#fb7185');
    root.style.setProperty('--accent-hover', '#fb7185');
    root.style.setProperty('--accent-grad', 'linear-gradient(135deg, #f43f5e 0%, #be123c 100%)');
    root.style.setProperty('--accent-soft', 'rgba(244, 63, 94, 0.22)');
    root.style.setProperty('--accent-soft-strong', 'rgba(244, 63, 94, 0.36)');
    root.style.setProperty('--accent-glow', 'rgba(244, 63, 94, 0.56)');
    root.style.setProperty('--accent-contrast', '#ffffff');
    root.style.setProperty('--night-bg-1', '#14040a');
    root.style.setProperty('--night-bg-2', '#280915');
    root.style.setProperty('--night-bg-3', '#3b0d1f');
    root.style.setProperty('--night-glow', 'rgba(244, 63, 94, 0.48)');
    root.style.setProperty('--night-border', 'rgba(251, 113, 133, 0.32)');
    root.style.setProperty('--night-tint', '#fecdd3');
  }

  const bgHex = root.style.getPropertyValue('--bg-canvas') || '#080705';
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', bgHex);
  }
  return bgHex;
}

const BOOT_THEME_STORAGE_KEY = 'roozdar_boot_theme_v1';

function cacheBootThemeSnapshot(
  settings: AppSettings,
  root: HTMLElement,
  bgCanvas: string,
  isDark: boolean,
  isAmoled: boolean
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      BOOT_THEME_STORAGE_KEY,
      JSON.stringify({
        mode: settings.themeMode,
        preset: settings.accentPreset,
        bgCanvas,
        bgSurface: root.style.getPropertyValue('--bg-surface'),
        textPrimary: root.style.getPropertyValue('--text-primary'),
        accent: root.style.getPropertyValue('--accent'),
        isDark,
        isAmoled,
        fullscreen: settings.fullscreen !== false,
        fontSize: settings.fontSize,
        performanceMode: true,
      })
    );
  } catch {
    // Ignore storage errors
  }
}

export function applyThemeSettings(settings: AppSettings): void {
  const root = document.documentElement;

  root.setAttribute('data-font-size', settings.fontSize);
  // Always-fast hybrid glassmorphism: optical zero-blur scrolling cards + lightweight real blur on fixed overlays
  root.setAttribute('data-glass', 'true');
  root.setAttribute('data-performance', 'true');
  root.setAttribute('data-density', 'standard');

  root.style.setProperty('--app-font', "'Ray', system-ui, -apple-system, sans-serif");
  root.style.setProperty('--card-radius', '1.125rem');
  root.style.setProperty('--control-radius', '0.78rem');
  root.style.setProperty('--density-card-pad', '1rem');
  root.style.setProperty('--density-gap', '0.75rem');

  // Prestige UI Themes from Collectible Shop override canvas + palette cleanly
  if (isPrestigePreset(settings.accentPreset)) {
    const prestigeBgHex = applyPrestigeTheme(root, settings.accentPreset);
    root.style.backgroundColor = prestigeBgHex;
    if (document.body) {
      document.body.style.backgroundColor = prestigeBgHex;
    }
    cacheBootThemeSnapshot(settings, root, prestigeBgHex, true, false);
    void syncNativeSystemBars(settings.fullscreen !== false, prestigeBgHex, false);
    return;
  }

  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

  const isDark =
    settings.themeMode === 'dark' ||
    settings.themeMode === 'amoled' ||
    (settings.themeMode === 'system' && prefersDark);
  const isAmoled = settings.themeMode === 'amoled';

  root.classList.toggle('dark', isDark);
  root.classList.toggle('amoled', isAmoled);

  const accentHex = resolveAccentHex(settings);
  const rgb = hexToRgb(accentHex);
  const {h, s, l} = rgbToHsl(rgb);
  const isNeutral = s < 12;

  const isBluePreset =
    settings.accentPreset === 'ocean' ||
    settings.accentPreset === 'custom' ||
    (h >= 195 && h <= 235);

  const hSecondary = isNeutral
    ? h
    : isBluePreset
    ? 226
    : (h + 24) % 360;
  const hTertiary = isNeutral
    ? h
    : isBluePreset
    ? 212
    : (h - 24 + 360) % 360;

  const effectiveAccentHex =
    isDark && l < 46
      ? rgbToHex(hslToRgb(h, isNeutral ? s : Math.min(94, s + 8), Math.max(56, l + 16)))
      : accentHex;
  const effRgb = hexToRgb(effectiveAccentHex);

  const accentSecondary = isNeutral
    ? hslStr(h, 5, isDark ? 72 : 46)
    : hslStr(
        hSecondary,
        Math.min(95, s + 6),
        isDark ? Math.max(60, Math.min(72, l + 10)) : Math.max(48, Math.min(62, l + 5))
      );

  const accentTertiary = isNeutral
    ? hslStr(h, 4, isDark ? 56 : 58)
    : hslStr(hTertiary, Math.min(92, s), isDark ? 64 : 54);

  const accentHover = isNeutral
    ? hslStr(h, 5, isDark ? 78 : 30)
    : hslStr(h, Math.min(96, s + 4), isDark ? Math.min(74, Math.max(60, l + 12)) : Math.max(32, l - 8));

  const canvasSat = isNeutral ? 3 : isDark ? 36 : 52;
  const surfaceSat = isNeutral ? 3 : isDark ? 32 : 46;
  const borderSat = isNeutral ? 5 : isDark ? 56 : 44;

  let bgCanvas: string;
  let bgSurface: string;
  let bgSurfaceMuted: string;
  let bgGlass: string;
  let bgGlassStrong: string;
  let bgGlassControl: string;
  let textPrimary: string;
  let textSecondary: string;
  let textMuted: string;
  let borderSubtle: string;
  let borderStrong: string;
  let glassHighlight: string;
  let glassBorderGlow: string;
  let glassShadow: string;
  let orb1: string;
  let orb2: string;
  let orb3: string;

  if (isAmoled) {
    bgCanvas = '#000000';
    bgSurface = hslStr(h, isNeutral ? 2 : 24, 6.5);
    bgSurfaceMuted = hslStr(h, isNeutral ? 3 : 26, 11.5);
    bgGlass = hslStr(h, isNeutral ? 4 : 34, 8.5, 0.54);
    bgGlassStrong = hslStr(h, isNeutral ? 4 : 32, 9.5, 0.78);
    bgGlassControl = hslStr(h, isNeutral ? 4 : 28, 15, 0.54);
    textPrimary = hslStr(h, isNeutral ? 3 : 20, 97);
    textSecondary = hslStr(h, isNeutral ? 3 : 18, 80);
    textMuted = hslStr(h, isNeutral ? 3 : 15, 60);
    borderSubtle = hslStr(h, borderSat, 70, 0.19);
    borderStrong = hslStr(h, borderSat, 74, 0.34);
    glassHighlight = hslStr(h, isNeutral ? 8 : 75, 88, 0.24);
    glassBorderGlow = hslStr(h, isNeutral ? 8 : 80, 68, 0.26);
    glassShadow = `0 18px 42px -14px rgba(0, 0, 0, 0.9), 0 0 34px -12px rgba(${effRgb.r}, ${effRgb.g}, ${effRgb.b}, 0.34)`;
    orb1 = hslStr(h, isNeutral ? 10 : Math.min(96, s + 8), 54, 0.34);
    orb2 = hslStr(hSecondary, isNeutral ? 8 : Math.min(94, s), 50, 0.26);
    orb3 = hslStr(hTertiary, isNeutral ? 8 : Math.min(90, s), 48, 0.22);
  } else if (isDark) {
    bgCanvas = hslStr(h, canvasSat, 6.5);
    bgSurface = hslStr(h, surfaceSat, 11.5);
    bgSurfaceMuted = hslStr(h, surfaceSat, 16);
    bgGlass = hslStr(h, surfaceSat + 6, 13, 0.44);
    bgGlassStrong = hslStr(h, surfaceSat + 4, 13, 0.74);
    bgGlassControl = hslStr(h, surfaceSat + 4, 19, 0.46);
    textPrimary = hslStr(h, isNeutral ? 3 : 24, 97);
    textSecondary = hslStr(h, isNeutral ? 4 : 20, 81);
    textMuted = hslStr(h, isNeutral ? 4 : 16, 62);
    borderSubtle = hslStr(h, borderSat, 76, 0.2);
    borderStrong = hslStr(h, borderSat, 80, 0.35);
    glassHighlight = hslStr(h, isNeutral ? 8 : 76, 90, 0.26);
    glassBorderGlow = hslStr(h, isNeutral ? 8 : 82, 70, 0.28);
    glassShadow = `0 20px 48px -16px rgba(0, 0, 0, 0.65), 0 0 36px -12px rgba(${effRgb.r}, ${effRgb.g}, ${effRgb.b}, 0.36)`;
    orb1 = hslStr(h, isNeutral ? 12 : Math.min(98, s + 10), 56, 0.44);
    orb2 = hslStr(hSecondary, isNeutral ? 10 : Math.min(94, s + 4), 52, 0.34);
    orb3 = hslStr(hTertiary, isNeutral ? 8 : Math.min(90, s), 50, 0.28);
  } else {
    bgCanvas = hslStr(h, canvasSat, 95);
    bgSurface = hslStr(h, isNeutral ? 3 : 40, 99.2);
    bgSurfaceMuted = hslStr(h, isNeutral ? 4 : 36, 93);
    bgGlass = hslStr(h, isNeutral ? 4 : 52, 99.5, 0.52);
    bgGlassStrong = hslStr(h, isNeutral ? 4 : 50, 99.5, 0.78);
    bgGlassControl = hslStr(h, isNeutral ? 4 : 42, 96.5, 0.58);
    textPrimary = hslStr(h, isNeutral ? 5 : 28, 12);
    textSecondary = hslStr(h, isNeutral ? 5 : 20, 32);
    textMuted = hslStr(h, isNeutral ? 4 : 16, 46);
    borderSubtle = hslStr(h, borderSat, 48, 0.18);
    borderStrong = hslStr(h, borderSat, 44, 0.32);
    glassHighlight = 'rgba(255, 255, 255, 0.92)';
    glassBorderGlow = hslStr(h, isNeutral ? 8 : 80, 62, 0.22);
    glassShadow = `0 16px 40px -14px rgba(${effRgb.r}, ${effRgb.g}, ${effRgb.b}, 0.28), 0 4px 16px -6px rgba(0, 0, 0, 0.06)`;
    orb1 = hslStr(h, isNeutral ? 14 : Math.min(96, s + 8), 64, 0.48);
    orb2 = hslStr(hSecondary, isNeutral ? 12 : Math.min(92, s + 4), 68, 0.38);
    orb3 = hslStr(hTertiary, isNeutral ? 10 : Math.min(88, s), 70, 0.32);
  }

  const nightSat = isNeutral ? 7 : Math.min(62, Math.max(38, s * 0.72));
  const nightBg1 = hslStr(h, nightSat, 8);
  const nightBg2 = hslStr(h, nightSat + 5, 14);
  const nightBg3 = hslStr(hSecondary, nightSat + 6, 19);
  const nightGlow = hslStr(h, isNeutral ? 12 : Math.min(94, s + 8), 62, 0.48);
  const nightBorder = hslStr(h, isNeutral ? 10 : 72, 78, 0.28);
  const nightTint = hslStr(h, isNeutral ? 8 : 78, 89);

  root.style.setProperty('--bg-canvas', bgCanvas);
  root.style.setProperty('--bg-surface', bgSurface);
  root.style.setProperty('--bg-surface-muted', bgSurfaceMuted);
  root.style.setProperty('--bg-glass', bgGlass);
  root.style.setProperty('--bg-glass-strong', bgGlassStrong);
  root.style.setProperty('--bg-glass-control', bgGlassControl);

  root.style.setProperty('--text-primary', textPrimary);
  root.style.setProperty('--text-secondary', textSecondary);
  root.style.setProperty('--text-muted', textMuted);

  root.style.setProperty('--border-subtle', borderSubtle);
  root.style.setProperty('--border-strong', borderStrong);
  root.style.setProperty('--glass-highlight', glassHighlight);
  root.style.setProperty('--glass-border-glow', glassBorderGlow);
  root.style.setProperty('--glass-shadow', glassShadow);

  root.style.setProperty('--orb-1', orb1);
  root.style.setProperty('--orb-2', orb2);
  root.style.setProperty('--orb-3', orb3);

  root.style.setProperty('--accent', effectiveAccentHex);
  root.style.setProperty('--accent-secondary', accentSecondary);
  root.style.setProperty('--accent-tertiary', accentTertiary);
  root.style.setProperty('--accent-hover', accentHover);
  root.style.setProperty(
    '--accent-grad',
    `linear-gradient(135deg, ${effectiveAccentHex} 0%, ${accentSecondary} 100%)`
  );
  root.style.setProperty('--accent-soft', `rgba(${effRgb.r}, ${effRgb.g}, ${effRgb.b}, ${isDark ? 0.22 : 0.14})`);
  root.style.setProperty('--accent-soft-strong', `rgba(${effRgb.r}, ${effRgb.g}, ${effRgb.b}, ${isDark ? 0.36 : 0.24})`);
  root.style.setProperty('--accent-glow', `rgba(${effRgb.r}, ${effRgb.g}, ${effRgb.b}, ${isDark ? 0.56 : 0.38})`);
  root.style.setProperty('--accent-contrast', getReadableContrast(effectiveAccentHex));

  root.style.setProperty('--night-bg-1', nightBg1);
  root.style.setProperty('--night-bg-2', nightBg2);
  root.style.setProperty('--night-bg-3', nightBg3);
  root.style.setProperty('--night-glow', nightGlow);
  root.style.setProperty('--night-border', nightBorder);
  root.style.setProperty('--night-tint', nightTint);

  const bgCanvasHex = isAmoled
    ? '#000000'
    : isDark
    ? rgbToHex(hslToRgb(h, canvasSat, 6.5))
    : rgbToHex(hslToRgb(h, canvasSat, 95));

  root.style.backgroundColor = bgCanvasHex;
  if (document.body) {
    document.body.style.backgroundColor = bgCanvasHex;
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', bgCanvasHex);
  }

  cacheBootThemeSnapshot(settings, root, bgCanvasHex, isDark, isAmoled);
  void syncNativeSystemBars(settings.fullscreen !== false, bgCanvasHex, !isDark);
}
