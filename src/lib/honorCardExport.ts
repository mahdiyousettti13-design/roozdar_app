import {Directory, Filesystem} from '@capacitor/filesystem';
import {GamificationState, NumeralSystem} from '../types';
import {
  ALL_COSMETICS,
  AVATAR_CATALOG,
  BANNER_CATALOG,
  LEVEL_TITLE_CATALOG,
  RARITY_META,
  getFrameStyle,
} from './cosmetics';
import {
  LevelProgressInfo,
  StreakSummary,
  resolveEquippedLevelDef,
} from './gamification';
import {formatDigits, formatShortPersianDate, getTodayDateKey, pad2} from './jalali';
import {isNativePlatform} from './native';

export interface HonorCardExportInput {
  gamification: GamificationState;
  levelInfo: LevelProgressInfo;
  summary: StreakSummary;
  numeralSystem: NumeralSystem;
}

export interface HonorCardExportResult {
  ok: boolean;
  filename: string;
  location: string;
}

const SIMPLE_BANNER_PALETTES: Record<string, [string, string, string]> = {
  bn_minimal: ['#0b1120', '#1e293b', '#334155'],
  bn_grad_silver: ['#1e293b', '#475569', '#94a3b8'],
  bn_grad_blue: ['#082f49', '#0369a1', '#1d4ed8'],
  bn_grad_purple: ['#1e0738', '#5b21b6', '#9333ea'],
};

const FRAME_COLORS: Record<string, {c1: string; c2: string; c3: string; hasCrown?: boolean}> = {
  fr_silver: {c1: '#f8fafc', c2: '#94a3b8', c3: '#cbd5e1'},
  fr_cream_ivory: {c1: '#faf6ee', c2: '#e7dec8', c3: '#cbb994'},
  fr_graphite: {c1: '#52525b', c2: '#18181b', c3: '#3f3f46'},
  fr_olive_tactical: {c1: '#778a53', c2: '#3d4829', c3: '#607040'},
  fr_navy_matte: {c1: '#2c4f7c', c2: '#0b172a', c3: '#1e3a5f'},
  fr_emerald_pulse: {c1: '#657543', c2: '#2b3519', c3: '#b89446'},
  fr_neon_blue: {c1: '#93c5fd', c2: '#2563eb', c3: '#1e3a8a'},
  fr_cream_gold: {c1: '#fdfaf2', c2: '#e5d5b0', c3: '#c9a24d'},
  fr_black_silver: {c1: '#e2e8f0', c2: '#0f172a', c3: '#cbd5e1'},
  fr_cyber_dual: {c1: '#60a5fa', c2: '#0f243d', c3: '#94a3b8'},
  fr_crystal_violet: {c1: '#93c5fd', c2: '#1d3557', c3: '#e2e8f0'},
  fr_olive_command: {c1: '#657543', c2: '#242b16', c3: '#d4af37'},
  fr_golden_halo: {c1: '#fef3c7', c2: '#d4a63a', c3: '#785513', hasCrown: true},
  fr_black_gold: {c1: '#fef08a', c2: '#18181b', c3: '#d4af37', hasCrown: true},
  fr_solar_flare: {c1: '#fdf8ec', c2: '#e5be5c', c3: '#8c651a', hasCrown: true},
};

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  alignY: 'center' | 'top' = 'center'
): void {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = Math.max(0, (iw - sw) / 2);
  const sy = alignY === 'top' ? 0 : Math.max(0, (ih - sh) / 2);
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fill: string,
  stroke?: string
): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx + size, cy);
  ctx.lineTo(cx, cy + size);
  ctx.lineTo(cx - size, cy);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawCrownIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fill: string
): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy + h * 0.42);
  ctx.lineTo(cx - w * 0.42, cy - h * 0.35);
  ctx.lineTo(cx - w * 0.18, cy + h * 0.05);
  ctx.lineTo(cx, cy - h * 0.45);
  ctx.lineTo(cx + w * 0.18, cy + h * 0.05);
  ctx.lineTo(cx + w * 0.42, cy - h * 0.35);
  ctx.lineTo(cx + w / 2, cy + h * 0.42);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.fillRect(cx - w / 2, cy + h * 0.48, w, Math.max(2, h * 0.12));
  ctx.restore();
}

function drawTrophyIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  color: string
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Left & Right handles
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.34, cy - s * 0.34);
  ctx.bezierCurveTo(
    cx - s * 0.58,
    cy - s * 0.34,
    cx - s * 0.56,
    cy + s * 0.04,
    cx - s * 0.24,
    cy + s * 0.04
  );
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx + s * 0.34, cy - s * 0.34);
  ctx.bezierCurveTo(
    cx + s * 0.58,
    cy - s * 0.34,
    cx + s * 0.56,
    cy + s * 0.04,
    cx + s * 0.24,
    cy + s * 0.04
  );
  ctx.stroke();

  // Main chalice cup
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.34, cy - s * 0.44);
  ctx.lineTo(cx + s * 0.34, cy - s * 0.44);
  ctx.lineTo(cx + s * 0.28, cy - s * 0.02);
  ctx.quadraticCurveTo(cx + s * 0.2, cy + s * 0.22, cx, cy + s * 0.22);
  ctx.quadraticCurveTo(cx - s * 0.2, cy + s * 0.22, cx - s * 0.28, cy - s * 0.02);
  ctx.closePath();
  ctx.fill();

  // Stem & Pedestal Base
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.2);
  ctx.lineTo(cx, cy + s * 0.42);
  ctx.stroke();

  drawRoundedRectPath(ctx, cx - s * 0.26, cy + s * 0.4, s * 0.52, Math.max(3, s * 0.14), 2);
  ctx.fill();
  ctx.restore();
}

function drawFlameIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  color: string
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.05, cy - s * 0.55);
  ctx.bezierCurveTo(
    cx + s * 0.46,
    cy - s * 0.15,
    cx + s * 0.48,
    cy + s * 0.42,
    cx,
    cy + s * 0.52
  );
  ctx.bezierCurveTo(
    cx - s * 0.48,
    cy + s * 0.42,
    cx - s * 0.45,
    cy - s * 0.05,
    cx - s * 0.14,
    cy - s * 0.24
  );
  ctx.quadraticCurveTo(cx - s * 0.1, cy - s * 0.02, cx + s * 0.05, cy - s * 0.55);
  ctx.fill();
  ctx.restore();
}

function readThemeAccents(): {accent: string; accent2: string} {
  if (typeof document === 'undefined') {
    return {accent: '#3b82f6', accent2: '#0ea5e9'};
  }
  const styles = getComputedStyle(document.documentElement);
  const accent = styles.getPropertyValue('--accent').trim() || '#3b82f6';
  const accent2 = styles.getPropertyValue('--accent-2').trim() || '#0ea5e9';
  return {accent, accent2};
}

function truncateTextToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}...`;
}

function buildHonorCardFilename(): string {
  const d = new Date();
  return `roozdar-honor-card-${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}_${pad2(d.getHours())}-${pad2(d.getMinutes())}.jpg`;
}

async function tryWriteBinaryNativeFile(
  directory: Directory,
  folderPath: string,
  filename: string,
  base64Data: string
): Promise<string | null> {
  const tryNames = [
    filename,
    filename.replace(/\.jpg$/i, `_${Date.now().toString(36)}.jpg`),
  ];
  for (const name of tryNames) {
    const relPath = folderPath ? `${folderPath}/${name}` : name;
    try {
      await Filesystem.writeFile({
        path: relPath,
        data: base64Data,
        directory,
        recursive: true,
      });
      return relPath;
    } catch {
      // Retry with unique name or fall back to next directory
    }
  }
  return null;
}

export async function exportHonorCardJpg({
  gamification,
  levelInfo,
  summary,
  numeralSystem: num,
}: HonorCardExportInput): Promise<HonorCardExportResult> {
  const filename = buildHonorCardFilename();
  try {
    if (typeof document === 'undefined') {
      return {ok: false, filename, location: ''};
    }

    if (document.fonts?.ready) {
      await document.fonts.ready.catch(() => {});
    }

    const profile = gamification.profile;
    const avatarItem =
      AVATAR_CATALOG.find((a) => a.id === profile.equippedAvatar) ?? AVATAR_CATALOG[0];
    const bannerItem = BANNER_CATALOG.find((b) => b.id === profile.equippedBanner);
    const resolvedLevelDef = resolveEquippedLevelDef(
      profile.equippedTitle,
      gamification.totalXp
    );
    const titleObj =
      LEVEL_TITLE_CATALOG.find((t) => t.id === resolvedLevelDef.titleId) ??
      LEVEL_TITLE_CATALOG[0];
    const titleRarity = RARITY_META[titleObj.rarity];

    const collectibleOwned = profile.ownedIds.filter((id) => {
      const item = ALL_COSMETICS.find((c) => c.id === id);
      return item && !item.starter;
    });
    const totalCollectibles = ALL_COSMETICS.filter((c) => !c.starter).length;
    const legendaryCount = collectibleOwned.filter(
      (id) => ALL_COSMETICS.find((c) => c.id === id)?.rarity === 'legendary'
    ).length;

    const [avatarImg, bannerImg] = await Promise.all([
      avatarItem?.imageSrc ? loadImage(avatarItem.imageSrc) : Promise.resolve(null),
      bannerItem?.imageSrc ? loadImage(bannerItem.imageSrc) : Promise.resolve(null),
    ]);

    const W = 1200;
    const H = 820;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {ok: false, filename, location: ''};
    }

    const {accent, accent2} = readThemeAccents();
    const fontFamily = '"Ray", "Vazirmatn", system-ui, sans-serif';

    // 1. Deep Obsidian Outer Presentation Backdrop
    const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.35, 60, W * 0.5, H * 0.5, W * 0.72);
    bgGrad.addColorStop(0, '#131d35');
    bgGrad.addColorStop(0.55, '#080d1a');
    bgGrad.addColorStop(1, '#03050b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle Theme Aura Glow
    const auraGrad = ctx.createRadialGradient(W * 0.5, 160, 20, W * 0.5, 220, 620);
    auraGrad.addColorStop(0, `${accent}44`);
    auraGrad.addColorStop(0.5, `${accent2}1a`);
    auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = auraGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle Constellation Star Dots on Outer Margin
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    const starPts: Array<[number, number, number]> = [
      [34, 48, 2],
      [1158, 72, 2.2],
      [42, 764, 1.8],
      [1160, 756, 2],
      [210, 26, 1.5],
      [980, 28, 1.6],
      [320, 792, 1.5],
      [880, 790, 1.7],
    ];
    for (const [sx, sy, sr] of starPts) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Collector Card Frame
    const cx = 62;
    const cy = 54;
    const cw = W - cx * 2; // 1076
    const ch = H - cy * 2; // 712
    const cr = 34;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
    ctx.shadowBlur = 44;
    ctx.shadowOffsetY = 18;
    drawRoundedRectPath(ctx, cx, cy, cw, ch, cr);
    ctx.fillStyle = '#090e1a';
    ctx.fill();
    ctx.restore();

    // Clip card body for banner + atmospheric scrim
    ctx.save();
    drawRoundedRectPath(ctx, cx, cy, cw, ch, cr);
    ctx.clip();

    if (bannerImg) {
      drawImageCover(ctx, bannerImg, cx, cy, cw, ch, 'center');
    } else {
      const stops =
        SIMPLE_BANNER_PALETTES[profile.equippedBanner] ??
        SIMPLE_BANNER_PALETTES.bn_minimal;
      const bGrad = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
      bGrad.addColorStop(0, stops[0]);
      bGrad.addColorStop(0.55, stops[1]);
      bGrad.addColorStop(1, stops[2]);
      ctx.fillStyle = bGrad;
      ctx.fillRect(cx, cy, cw, ch);
    }

    // Readability & Depth Scrim
    const scrimGrad = ctx.createLinearGradient(0, cy, 0, cy + ch);
    scrimGrad.addColorStop(0, 'rgba(6, 10, 20, 0.34)');
    scrimGrad.addColorStop(0.42, 'rgba(6, 10, 20, 0.64)');
    scrimGrad.addColorStop(1, 'rgba(4, 7, 15, 0.92)');
    ctx.fillStyle = scrimGrad;
    ctx.fillRect(cx, cy, cw, ch);

    // Soft specular sheen across top of card
    const sheenGrad = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch * 0.45);
    sheenGrad.addColorStop(0, 'rgba(255,255,255,0.12)');
    sheenGrad.addColorStop(0.45, 'rgba(255,255,255,0.02)');
    sheenGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(cx, cy, cw, ch);

    ctx.restore();

    // Card Outer & Inner Collector Border + Corner Diamonds
    const frameRimGrad = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
    frameRimGrad.addColorStop(0, 'rgba(253, 230, 138, 0.65)');
    frameRimGrad.addColorStop(0.35, accent);
    frameRimGrad.addColorStop(0.7, 'rgba(255, 255, 255, 0.42)');
    frameRimGrad.addColorStop(1, 'rgba(251, 191, 36, 0.65)');
    drawRoundedRectPath(ctx, cx, cy, cw, ch, cr);
    ctx.strokeStyle = frameRimGrad;
    ctx.lineWidth = 3;
    ctx.stroke();

    drawRoundedRectPath(ctx, cx + 14, cy + 14, cw - 28, ch - 28, cr - 10);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    drawDiamond(ctx, cx + 26, cy + 26, 6, '#fde68a', '#78350f');
    drawDiamond(ctx, cx + cw - 26, cy + 26, 6, '#fde68a', '#78350f');
    drawDiamond(ctx, cx + 26, cy + ch - 26, 6, '#fde68a', '#78350f');
    drawDiamond(ctx, cx + cw - 26, cy + ch - 26, 6, '#fde68a', '#78350f');

    // 3. Top Header Row inside Card
    const padX = cx + 52;
    const rightEdge = cx + cw - 52;
    const headerY = cy + 62;

    // Right side: Crown + "کارت افتخار روزدار" + Date
    drawCrownIcon(ctx, rightEdge - 14, headerY, 24, 18, '#fbbf24');
    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = `900 22px ${fontFamily}`;
    ctx.fillStyle = '#fef3c7';
    const headerTitle = 'کارت افتخار روزدار';
    const titleStartX = rightEdge - 36;
    ctx.fillText(headerTitle, titleStartX, headerY);
    const titleW = ctx.measureText(headerTitle).width;

    const dotX = titleStartX - titleW - 14;
    ctx.beginPath();
    ctx.arc(dotX, headerY, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fill();

    const todayStr = formatShortPersianDate(getTodayDateKey(), num);
    ctx.font = `700 16px ${fontFamily}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.fillText(todayStr, dotX - 12, headerY + 1);
    ctx.restore();

    // Left side: Coins + Bosses pills
    const defeatedCount = gamification.bossState?.defeatedHistory?.length ?? 0;
    const coinsText = formatDigits(`${gamification.coins.toLocaleString('en-US')} سکه`, num);
    ctx.save();
    ctx.font = `800 17px ${fontFamily}`;
    const coinTextW = ctx.measureText(coinsText).width;
    const coinPillW = coinTextW + 46;
    const coinPillX = padX;
    const pillY = headerY - 19;
    const pillH = 38;

    drawRoundedRectPath(ctx, coinPillX, pillY, coinPillW, pillH, 12);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.48)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Gold coin dot
    ctx.beginPath();
    ctx.arc(coinPillX + coinPillW - 20, headerY, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#fbbf24';
    ctx.fill();
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fde68a';
    ctx.fillText(coinsText, coinPillX + coinPillW - 35, headerY + 1);

    if (defeatedCount > 0) {
      const bossText = formatDigits(`${defeatedCount} باس شکست‌خورده`, num);
      const bossTextW = ctx.measureText(bossText).width;
      const bossPillW = bossTextW + 32;
      const bossPillX = coinPillX + coinPillW + 12;
      drawRoundedRectPath(ctx, bossPillX, pillY, bossPillW, pillH, 12);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#fef3c7';
      ctx.fillText(bossText, bossPillX + bossPillW / 2, headerY + 1);
    }
    ctx.restore();

    // Subtle divider below header
    ctx.beginPath();
    ctx.moveTo(padX, cy + 106);
    ctx.lineTo(rightEdge, cy + 106);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 4. Main Identity Block (Framed Avatar + Name + Title + Level Crest)
    const avatarSize = 176;
    const avatarX = rightEdge - avatarSize;
    const avatarY = cy + 136;

    const frameSpec = FRAME_COLORS[profile.equippedFrame] ?? {
      c1: accent,
      c2: '#1e293b',
      c3: accent2,
      hasCrown: getFrameStyle(profile.equippedFrame).hasCrown,
    };

    // Frame outer glow + metallic border
    ctx.save();
    ctx.shadowColor = `${frameSpec.c1}55`;
    ctx.shadowBlur = 24;
    drawRoundedRectPath(ctx, avatarX, avatarY, avatarSize, avatarSize, 36);
    const fGrad = ctx.createLinearGradient(
      avatarX,
      avatarY,
      avatarX + avatarSize,
      avatarY + avatarSize
    );
    fGrad.addColorStop(0, frameSpec.c1);
    fGrad.addColorStop(0.5, frameSpec.c2);
    fGrad.addColorStop(1, frameSpec.c3);
    ctx.fillStyle = fGrad;
    ctx.fill();
    ctx.restore();

    // Inner avatar clip
    const innerPad = 8;
    const innerAvSize = avatarSize - innerPad * 2;
    ctx.save();
    drawRoundedRectPath(
      ctx,
      avatarX + innerPad,
      avatarY + innerPad,
      innerAvSize,
      innerAvSize,
      28
    );
    ctx.clip();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(avatarX + innerPad, avatarY + innerPad, innerAvSize, innerAvSize);
    if (avatarImg) {
      drawImageCover(
        ctx,
        avatarImg,
        avatarX + innerPad,
        avatarY + innerPad,
        innerAvSize,
        innerAvSize,
        'top'
      );
    }
    ctx.restore();

    drawRoundedRectPath(
      ctx,
      avatarX + innerPad,
      avatarY + innerPad,
      innerAvSize,
      innerAvSize,
      28
    );
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (frameSpec.hasCrown) {
      drawCrownIcon(
        ctx,
        avatarX + avatarSize / 2,
        avatarY - 4,
        36,
        24,
        '#fde047'
      );
    }

    // Left side: Level Crest
    const crestSize = 114;
    const crestX = padX;
    const crestY = avatarY + (avatarSize - crestSize) / 2;

    ctx.save();
    ctx.shadowColor = `${accent}66`;
    ctx.shadowBlur = 26;
    drawRoundedRectPath(ctx, crestX, crestY, crestSize, crestSize, 28);
    const crestGrad = ctx.createLinearGradient(
      crestX,
      crestY,
      crestX + crestSize,
      crestY + crestSize
    );
    crestGrad.addColorStop(0, accent);
    crestGrad.addColorStop(1, accent2);
    ctx.fillStyle = crestGrad;
    ctx.fill();
    ctx.restore();

    drawRoundedRectPath(ctx, crestX, crestY, crestSize, crestSize, 28);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = `800 16px ${fontFamily}`;
    ctx.fillText('LEVEL', crestX + crestSize / 2, crestY + 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 44px ${fontFamily}`;
    ctx.fillText(formatDigits(levelInfo.level, num), crestX + crestSize / 2, crestY + 74);
    ctx.restore();

    // Middle text block: Display Name + Title Badge + Stage Label
    const nameRight = avatarX - 30;
    const nameMaxW = nameRight - (crestX + crestSize + 28);
    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = `900 40px ${fontFamily}`;
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffffff';
    const safeName = truncateTextToWidth(ctx, profile.displayName || 'کاربر روزدار', nameMaxW);
    ctx.fillText(safeName, nameRight, avatarY + 46);
    ctx.restore();

    // Title Badge Pill
    const titleLabel = titleObj.titleText ?? titleObj.name;
    ctx.save();
    ctx.font = `800 20px ${fontFamily}`;
    const titleTextW = ctx.measureText(titleLabel).width;
    const titlePillW = Math.min(nameMaxW, titleTextW + 42);
    const titlePillX = nameRight - titlePillW;
    const titlePillY = avatarY + 86;
    drawRoundedRectPath(ctx, titlePillX, titlePillY, titlePillW, 42, 12);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
    ctx.fill();
    ctx.strokeStyle = titleRarity.border || 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = titleObj.rarity === 'common' ? '#f1f5f9' : titleRarity.color;
    ctx.fillText(
      truncateTextToWidth(ctx, titleLabel, titlePillW - 30),
      nameRight - 18,
      titlePillY + 21
    );
    ctx.restore();

    // Stage & Total XP Subtitle
    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = `700 17px ${fontFamily}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    const stageStr = formatDigits(
      `${levelInfo.stage.label}  ·  مجموع ${levelInfo.totalXp.toLocaleString('en-US')} XP`,
      num
    );
    ctx.fillText(stageStr, nameRight, avatarY + 154);
    ctx.restore();

    // 5. XP Progress Bar Section
    const xpY = cy + 360;
    const barW = rightEdge - padX;
    const barH = 20;

    drawRoundedRectPath(ctx, padX, xpY, barW, barH, 10);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fill();

    const pct = Math.max(0, Math.min(100, levelInfo.percent));
    const fillW = pct > 0 ? Math.max(barH, (barW * pct) / 100) : 0;
    if (fillW > 0) {
      ctx.save();
      drawRoundedRectPath(ctx, padX, xpY, barW, barH, 10);
      ctx.clip();
      const xpGrad = ctx.createLinearGradient(padX + barW - fillW, xpY, padX + barW, xpY);
      xpGrad.addColorStop(0, accent2);
      xpGrad.addColorStop(1, accent);
      drawRoundedRectPath(ctx, padX + barW - fillW, xpY, fillW, barH, 10);
      ctx.fillStyle = xpGrad;
      ctx.fill();
      ctx.restore();
    }

    // XP Labels below bar
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.font = `800 17px ${fontFamily}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.direction = 'ltr';
    ctx.textAlign = 'left';
    ctx.fillText(
      formatDigits(`${levelInfo.currentXpInLevel} / ${levelInfo.xpNeededForNext} XP`, num),
      padX,
      xpY + 42
    );

    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    const nextRankStr =
      levelInfo.nextLevel && levelInfo.nextLevelTitle
        ? formatDigits(
            `${levelInfo.xpToNextLevel} XP تا «${levelInfo.nextLevelTitle}» (سطح ${levelInfo.nextLevel})`,
            num
          )
        : formatDigits(`سطح ${levelInfo.level} · ${levelInfo.title}`, num);
    ctx.fillText(truncateTextToWidth(ctx, nextRankStr, barW * 0.62), rightEdge, xpY + 42);
    ctx.restore();

    // 6. 3 Competitive Stat Tiles
    const statsY = cy + 448;
    const gap = 22;
    const cardW = (barW - gap * 2) / 3;
    const cardH = 154;

    const statsItems = [
      {
        label: 'بیشترین استریک',
        value: formatDigits(`${summary.bestTaskStreak} روز`, num),
        color: '#fb923c',
        bgAccent: 'rgba(251, 146, 60, 0.20)',
        borderTint: 'rgba(251, 146, 60, 0.38)',
        icon: 'flame' as const,
        ltrValue: false,
      },
      {
        label: 'کلکسیون تجهیزات',
        value: formatDigits(`${collectibleOwned.length}/${totalCollectibles}`, num),
        color: '#38bdf8',
        bgAccent: 'rgba(56, 189, 248, 0.20)',
        borderTint: 'rgba(56, 189, 248, 0.38)',
        icon: 'trophy' as const,
        ltrValue: true,
      },
      {
        label: 'آیتم افسانه‌ای',
        value: formatDigits(`${legendaryCount}`, num),
        color: '#fbbf24',
        bgAccent: 'rgba(251, 191, 36, 0.20)',
        borderTint: 'rgba(251, 191, 36, 0.38)',
        icon: 'crown' as const,
        ltrValue: false,
      },
    ];

    statsItems.forEach((st, idx) => {
      // RTL order: first item on the right
      const sx = rightEdge - cardW - idx * (cardW + gap);
      const midX = sx + cardW / 2;

      // Tile base fill + clipped soft ambient top aura (no harsh horizontal cut)
      ctx.save();
      drawRoundedRectPath(ctx, sx, statsY, cardW, cardH, 22);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.56)';
      ctx.fill();
      ctx.clip();

      const tileGlow = ctx.createRadialGradient(midX, statsY + 12, 8, midX, statsY + 36, cardW * 0.72);
      tileGlow.addColorStop(0, st.bgAccent);
      tileGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = tileGlow;
      ctx.fillRect(sx, statsY, cardW, cardH);

      // Subtle inner specular highlight along top curve
      const topHighlight = ctx.createLinearGradient(sx, statsY, sx + cardW, statsY);
      topHighlight.addColorStop(0, 'rgba(255,255,255,0)');
      topHighlight.addColorStop(0.5, st.color);
      topHighlight.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = topHighlight;
      ctx.globalAlpha = 0.75;
      ctx.fillRect(sx + 20, statsY, cardW - 40, 2.5);
      ctx.restore();

      // Clean unbroken outer border drawn AFTER fills
      drawRoundedRectPath(ctx, sx, statsY, cardW, cardH, 22);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Dedicated rounded icon medallion badge
      const badgeSize = 42;
      const badgeX = midX - badgeSize / 2;
      const badgeY = statsY + 18;
      const badgeCenterY = badgeY + badgeSize / 2;
      drawRoundedRectPath(ctx, badgeX, badgeY, badgeSize, badgeSize, 13);
      ctx.fillStyle = st.bgAccent;
      ctx.fill();
      ctx.strokeStyle = st.borderTint;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      if (st.icon === 'flame') {
        drawFlameIcon(ctx, midX, badgeCenterY + 1, 20, st.color);
      } else if (st.icon === 'trophy') {
        drawTrophyIcon(ctx, midX, badgeCenterY, 21, st.color);
      } else {
        drawCrownIcon(ctx, midX, badgeCenterY, 22, 16, st.color);
      }

      ctx.save();
      ctx.direction = st.ltrValue ? 'ltr' : 'rtl';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 31px ${fontFamily}`;
      ctx.fillStyle = st.color;
      ctx.fillText(st.value, midX, statsY + 92);

      ctx.direction = 'rtl';
      ctx.font = `700 16px ${fontFamily}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.76)';
      ctx.fillText(st.label, midX, statsY + 128);
      ctx.restore();
    });

    // 7. Footer Signature Strip
    const footerY = cy + ch - 46;
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = `700 15px ${fontFamily}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillText(
      'ROOZDAR  ·  کارت افتخار نظم، تمرکز و پیشرفت مستمر',
      cx + cw / 2,
      footerY
    );
    ctx.restore();

    // Encode high quality JPEG
    const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
    const base64Data = dataUrl.replace(/^data:image\/jpeg;base64,/, '');

    if (isNativePlatform()) {
      const picWritten = await tryWriteBinaryNativeFile(
        Directory.ExternalStorage,
        'Pictures/Roozdar',
        filename,
        base64Data
      );
      if (picWritten) {
        return {
          ok: true,
          filename: picWritten.split('/').pop() || filename,
          location: picWritten,
        };
      }

      const docsWritten = await tryWriteBinaryNativeFile(
        Directory.Documents,
        'Roozdar-Honor-Cards',
        filename,
        base64Data
      );
      if (docsWritten) {
        return {
          ok: true,
          filename: docsWritten.split('/').pop() || filename,
          location: `Documents/${docsWritten}`,
        };
      }

      const dlWritten = await tryWriteBinaryNativeFile(
        Directory.ExternalStorage,
        'Download/Roozdar',
        filename,
        base64Data
      );
      if (dlWritten) {
        return {
          ok: true,
          filename: dlWritten.split('/').pop() || filename,
          location: dlWritten,
        };
      }
    }

    // Browser / Fallback Download
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.94)
    );
    const url = blob ? URL.createObjectURL(blob) : dataUrl;
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (blob) {
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    }
    return {ok: true, filename, location: filename};
  } catch {
    return {ok: false, filename, location: ''};
  }
}
