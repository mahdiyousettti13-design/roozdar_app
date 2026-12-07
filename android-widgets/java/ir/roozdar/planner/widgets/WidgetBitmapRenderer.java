package ir.roozdar.planner.widgets;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.os.Build;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextDirectionHeuristics;
import android.text.TextPaint;
import android.text.TextUtils;
import android.util.DisplayMetrics;

/**
 * High-DPI Canvas Bitmap renderer for Roozdar Android AppWidgets:
 * - Cached bundled Persian "Ray" font family (Regular / Medium / Bold / ExtraBold)
 * - Crisp RTL Persian typography bitmaps with HarfBuzz shaping & density calibration
 * - Theme-matched rounded card backgrounds with gradient + opacity + border
 * - 40-step segmented Chelle circular progress ring (4 exact 10-day quadrants)
 * - Daily summary circular progress ring
 * - RTL rounded horizontal progress bars, pills, and badges
 */
public final class WidgetBitmapRenderer {
    public static final String WEIGHT_REGULAR = "regular";
    public static final String WEIGHT_MEDIUM = "medium";
    public static final String WEIGHT_BOLD = "bold";
    public static final String WEIGHT_EXTRABOLD = "extrabold";

    private static volatile Typeface rayRegular;
    private static volatile Typeface rayMedium;
    private static volatile Typeface rayBold;
    private static volatile Typeface rayExtraBold;

    private WidgetBitmapRenderer() {
    }

    public static Typeface getRayTypeface(Context context, String weight) {
        if (context != null) {
            try {
                Context app = context.getApplicationContext();
                if (WEIGHT_EXTRABOLD.equals(weight)) {
                    if (rayExtraBold == null) {
                        rayExtraBold = Typeface.createFromAsset(app.getAssets(), "fonts/Ray-ExtraBold.ttf");
                    }
                    return rayExtraBold;
                }
                if (WEIGHT_BOLD.equals(weight)) {
                    if (rayBold == null) {
                        rayBold = Typeface.createFromAsset(app.getAssets(), "fonts/Ray-Bold.ttf");
                    }
                    return rayBold;
                }
                if (WEIGHT_MEDIUM.equals(weight)) {
                    if (rayMedium == null) {
                        rayMedium = Typeface.createFromAsset(app.getAssets(), "fonts/Ray-Medium.ttf");
                    }
                    return rayMedium;
                }
                if (rayRegular == null) {
                    rayRegular = Typeface.createFromAsset(app.getAssets(), "fonts/Ray.ttf");
                }
                return rayRegular;
            } catch (Throwable ignored) {
            }
        }
        boolean bold = WEIGHT_BOLD.equals(weight) || WEIGHT_EXTRABOLD.equals(weight);
        return Typeface.create(Typeface.DEFAULT, bold ? Typeface.BOLD : Typeface.NORMAL);
    }

    private static float safeTextScale(Context context) {
        return safeTextScale(context, 2.25f);
    }

    private static float safeTextScale(Context context, float maxScale) {
        DisplayMetrics dm = context.getResources().getDisplayMetrics();
        float cap = Math.max(1.25f, maxScale);
        return Math.min(Math.max(1.25f, dm.density), cap);
    }

    public static Bitmap renderTextLine(
        Context context,
        String text,
        float spSize,
        int textColor,
        String weight,
        int maxWidthDp,
        boolean centerAlign,
        boolean strikeThrough
    ) {
        return renderTextLine(
            context,
            text,
            spSize,
            textColor,
            weight,
            maxWidthDp,
            centerAlign,
            strikeThrough,
            2.25f
        );
    }

    public static Bitmap renderTextLine(
        Context context,
        String text,
        float spSize,
        int textColor,
        String weight,
        int maxWidthDp,
        boolean centerAlign,
        boolean strikeThrough,
        float maxScale
    ) {
        float scale = safeTextScale(context, maxScale);
        String safe = text == null ? "" : text.trim();
        if (safe.isEmpty()) safe = " ";

        TextPaint tp = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        tp.setTypeface(getRayTypeface(context, weight));
        tp.setTextSize(spSize * scale);
        tp.setColor(textColor);
        if (strikeThrough) {
            tp.setFlags(tp.getFlags() | Paint.STRIKE_THRU_TEXT_FLAG);
        }

        float maxPx = maxWidthDp > 0 ? maxWidthDp * scale : 240f * scale;
        CharSequence ellipsized = TextUtils.ellipsize(safe, tp, maxPx, TextUtils.TruncateAt.END);
        float desiredW = StaticLayout.getDesiredWidth(ellipsized, tp);
        int w = Math.max(4, Math.min((int) Math.ceil(desiredW + 3f * scale), (int) Math.ceil(maxPx)));

        Paint.FontMetrics fm = tp.getFontMetrics();
        int padV = Math.max(2, Math.round(1.5f * scale));
        int h = Math.max(10, (int) Math.ceil(fm.bottom - fm.top) + padV * 2);

        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        bmp.setDensity(Math.round(DisplayMetrics.DENSITY_DEFAULT * scale));
        Canvas canvas = new Canvas(bmp);

        Layout.Alignment align = centerAlign ? Layout.Alignment.ALIGN_CENTER : Layout.Alignment.ALIGN_NORMAL;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            StaticLayout layout = StaticLayout.Builder
                .obtain(ellipsized, 0, ellipsized.length(), tp, w)
                .setAlignment(align)
                .setIncludePad(false)
                .setMaxLines(1)
                .setTextDirection(TextDirectionHeuristics.FIRSTSTRONG_RTL)
                .build();
            float yOff = Math.max(0f, (h - layout.getHeight()) * 0.5f);
            canvas.save();
            canvas.translate(0f, yOff);
            layout.draw(canvas);
            canvas.restore();
        } else {
            tp.setTextAlign(centerAlign ? Paint.Align.CENTER : Paint.Align.RIGHT);
            float x = centerAlign ? w * 0.5f : w - scale;
            float y = h * 0.5f - (fm.ascent + fm.descent) * 0.5f;
            canvas.drawText(ellipsized, 0, ellipsized.length(), x, y, tp);
        }
        return bmp;
    }

    public static Bitmap renderBadge(
        Context context,
        String label,
        float spSize,
        int textColor,
        int bgColor,
        int borderColor
    ) {
        float scale = safeTextScale(context);
        String safe = label == null ? "" : label.trim();
        if (safe.isEmpty()) safe = " ";

        TextPaint tp = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        tp.setTypeface(getRayTypeface(context, WEIGHT_BOLD));
        tp.setTextSize(spSize * scale);
        tp.setColor(textColor);

        float textW = StaticLayout.getDesiredWidth(safe, tp);
        Paint.FontMetrics fm = tp.getFontMetrics();
        int padX = Math.round(6f * scale);
        int padY = Math.round(2.5f * scale);
        int w = Math.max(16, (int) Math.ceil(textW) + padX * 2);
        int h = Math.max(14, (int) Math.ceil(fm.bottom - fm.top) + padY * 2);

        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        bmp.setDensity(Math.round(DisplayMetrics.DENSITY_DEFAULT * scale));
        Canvas canvas = new Canvas(bmp);

        float strokeW = Math.max(1f, 1f * scale);
        float inset = strokeW * 0.5f;
        RectF rect = new RectF(inset, inset, w - inset, h - inset);
        float radius = h * 0.36f;

        Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
        fill.setStyle(Paint.Style.FILL);
        fill.setColor(bgColor);
        canvas.drawRoundRect(rect, radius, radius, fill);

        if ((borderColor >>> 24) > 0) {
            Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
            stroke.setStyle(Paint.Style.STROKE);
            stroke.setStrokeWidth(strokeW);
            stroke.setColor(borderColor);
            canvas.drawRoundRect(rect, radius, radius, stroke);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            StaticLayout layout = StaticLayout.Builder
                .obtain(safe, 0, safe.length(), tp, w)
                .setAlignment(Layout.Alignment.ALIGN_CENTER)
                .setIncludePad(false)
                .setMaxLines(1)
                .setTextDirection(TextDirectionHeuristics.FIRSTSTRONG_RTL)
                .build();
            float yOff = Math.max(0f, (h - layout.getHeight()) * 0.5f);
            canvas.save();
            canvas.translate(0f, yOff);
            layout.draw(canvas);
            canvas.restore();
        } else {
            tp.setTextAlign(Paint.Align.CENTER);
            float y = h * 0.5f - (fm.ascent + fm.descent) * 0.5f;
            canvas.drawText(safe, w * 0.5f, y, tp);
        }
        return bmp;
    }

    public static Bitmap renderPillButton(
        Context context,
        int widthDp,
        int heightDp,
        float radiusDp,
        int bgColor,
        int borderColor,
        float borderWidthDp,
        String label,
        float spSize,
        int textColor,
        String weight
    ) {
        float scale = safeTextScale(context);
        int w = Math.max(24, Math.round(widthDp * scale));
        int h = Math.max(20, Math.round(heightDp * scale));
        float r = radiusDp * scale;
        float bw = borderWidthDp * scale;

        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        bmp.setDensity(Math.round(DisplayMetrics.DENSITY_DEFAULT * scale));
        Canvas canvas = new Canvas(bmp);

        float inset = bw * 0.5f + 0.5f;
        RectF rect = new RectF(inset, inset, w - inset, h - inset);

        Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
        fill.setStyle(Paint.Style.FILL);
        fill.setColor(bgColor);
        canvas.drawRoundRect(rect, r, r, fill);

        if (bw > 0f && (borderColor >>> 24) > 0) {
            Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
            stroke.setStyle(Paint.Style.STROKE);
            stroke.setStrokeWidth(bw);
            stroke.setColor(borderColor);
            canvas.drawRoundRect(rect, r, r, stroke);
        }

        if (label != null && !label.isEmpty()) {
            TextPaint tp = new TextPaint(Paint.ANTI_ALIAS_FLAG);
            tp.setTypeface(getRayTypeface(context, weight));
            tp.setTextSize(spSize * scale);
            tp.setColor(textColor);

            float maxTextW = Math.max(8f, w - 8f * scale);
            CharSequence ellipsized = TextUtils.ellipsize(label, tp, maxTextW, TextUtils.TruncateAt.END);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                StaticLayout layout = StaticLayout.Builder
                    .obtain(ellipsized, 0, ellipsized.length(), tp, w)
                    .setAlignment(Layout.Alignment.ALIGN_CENTER)
                    .setIncludePad(false)
                    .setMaxLines(1)
                    .setTextDirection(TextDirectionHeuristics.FIRSTSTRONG_RTL)
                    .build();
                float yOff = Math.max(0f, (h - layout.getHeight()) * 0.5f);
                canvas.save();
                canvas.translate(0f, yOff);
                layout.draw(canvas);
                canvas.restore();
            } else {
                tp.setTextAlign(Paint.Align.CENTER);
                Paint.FontMetrics fm = tp.getFontMetrics();
                float y = h * 0.5f - (fm.ascent + fm.descent) * 0.5f;
                canvas.drawText(ellipsized, 0, ellipsized.length(), w * 0.5f, y, tp);
            }
        }
        return bmp;
    }

    public static Bitmap renderCardBackground(
        int widthPx,
        int heightPx,
        float radiusPx,
        int topColor,
        int bottomColor,
        int borderColor,
        float borderWidthPx
    ) {
        int w = Math.max(32, widthPx);
        int h = Math.max(32, heightPx);
        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);

        float inset = borderWidthPx * 0.5f + 0.5f;
        RectF rect = new RectF(inset, inset, w - inset, h - inset);

        Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
        fill.setStyle(Paint.Style.FILL);
        if (topColor == bottomColor) {
            fill.setColor(topColor);
        } else {
            fill.setShader(new LinearGradient(
                w, 0f, 0f, h,
                topColor, bottomColor,
                Shader.TileMode.CLAMP
            ));
        }
        canvas.drawRoundRect(rect, radiusPx, radiusPx, fill);

        if (borderWidthPx > 0f) {
            Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
            stroke.setStyle(Paint.Style.STROKE);
            stroke.setStrokeWidth(borderWidthPx);
            stroke.setColor(borderColor);
            canvas.drawRoundRect(rect, radiusPx, radiusPx, stroke);
        }
        return bmp;
    }

    public static Bitmap renderDailyRing(
        Context context,
        int sizePx,
        int percent,
        float strokeWidthPx,
        int accentColor,
        int trackColor,
        int primaryTextColor,
        int mutedTextColor,
        String topLabel,
        String subLabel
    ) {
        int s = Math.max(48, sizePx);
        Bitmap bmp = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);

        float pad = strokeWidthPx * 0.65f + 2f;
        RectF oval = new RectF(pad, pad, s - pad, s - pad);

        Paint track = new Paint(Paint.ANTI_ALIAS_FLAG);
        track.setStyle(Paint.Style.STROKE);
        track.setStrokeWidth(strokeWidthPx);
        track.setColor(trackColor);
        canvas.drawArc(oval, 0f, 360f, false, track);

        int clamped = WidgetStore.clamp(percent, 0, 100);
        if (clamped > 0) {
            Paint prog = new Paint(Paint.ANTI_ALIAS_FLAG);
            prog.setStyle(Paint.Style.STROKE);
            prog.setStrokeWidth(strokeWidthPx);
            prog.setStrokeCap(Paint.Cap.ROUND);
            prog.setColor(clamped >= 100 ? 0xFF10B981 : accentColor);
            float sweep = (clamped / 100f) * 360f;
            canvas.drawArc(oval, -90f, sweep, false, prog);
        }

        if (topLabel != null && !topLabel.isEmpty()) {
            Paint pTop = new Paint(Paint.ANTI_ALIAS_FLAG);
            pTop.setColor(primaryTextColor);
            pTop.setTextAlign(Paint.Align.CENTER);
            pTop.setTypeface(getRayTypeface(context, WEIGHT_EXTRABOLD));
            boolean hasSub = subLabel != null && !subLabel.isEmpty();
            pTop.setTextSize(hasSub ? s * 0.23f : s * 0.27f);

            Paint.FontMetrics fm = pTop.getFontMetrics();
            float centerY = hasSub ? s * 0.44f : s * 0.5f;
            float baseY = centerY - (fm.ascent + fm.descent) * 0.5f;
            canvas.drawText(topLabel, s * 0.5f, baseY, pTop);

            if (hasSub) {
                Paint pSub = new Paint(Paint.ANTI_ALIAS_FLAG);
                pSub.setColor(mutedTextColor);
                pSub.setTextAlign(Paint.Align.CENTER);
                pSub.setTypeface(getRayTypeface(context, WEIGHT_BOLD));
                pSub.setTextSize(s * 0.135f);
                Paint.FontMetrics fmSub = pSub.getFontMetrics();
                float subY = s * 0.68f - (fmSub.ascent + fmSub.descent) * 0.5f;
                canvas.drawText(subLabel, s * 0.5f, subY, pSub);
            }
        }
        return bmp;
    }

    /**
     * Renders the 40-step segmented Chelle circular progress ring divided into four 10-day quadrants,
     * with outer decade ticks, active-day highlight, and centered Ray typography.
     */
    public static Bitmap renderChelleRing(
        Context context,
        int sizePx,
        int completed,
        int target,
        int activeDayNumber,
        boolean doneToday,
        boolean isCycleCompleted,
        int percent,
        int accentColor,
        int trackColor,
        int primaryTextColor,
        int mutedTextColor,
        boolean persianDigits
    ) {
        int s = Math.max(96, sizePx);
        int totalSteps = Math.max(1, target);
        int doneSteps = WidgetStore.clamp(completed, 0, totalSteps);
        int effectiveColor = isCycleCompleted ? 0xFF10B981 : accentColor;

        Bitmap bmp = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);

        float cx = s * 0.5f;
        float cy = s * 0.5f;
        float strokeW = s * 0.088f;
        float radius = s * 0.405f;
        RectF ringOval = new RectF(cx - radius, cy - radius, cx + radius, cy + radius);

        float stepAngle = 360f / totalSteps;
        float baseGap = totalSteps >= 30 ? 2.6f : 4.0f;
        float decadeExtraGap = totalSteps == 40 ? 2.6f : 0f;

        Paint segPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        segPaint.setStyle(Paint.Style.STROKE);
        segPaint.setStrokeCap(Paint.Cap.BUTT);

        for (int i = 0; i < totalSteps; i++) {
            int dayNum = i + 1;
            boolean isDone = dayNum <= doneSteps;
            boolean isActive = !doneToday && !isCycleCompleted && dayNum == activeDayNumber;

            float gapBefore = (totalSteps == 40 && i % 10 == 0) ? (baseGap + decadeExtraGap) * 0.5f : baseGap * 0.5f;
            float gapAfter = (totalSteps == 40 && dayNum % 10 == 0) ? (baseGap + decadeExtraGap) * 0.5f : baseGap * 0.5f;
            float startDeg = -90f + (i * stepAngle) + gapBefore;
            float sweepDeg = Math.max(1.8f, stepAngle - gapBefore - gapAfter);

            if (isDone) {
                segPaint.setColor(effectiveColor);
                segPaint.setStrokeWidth(strokeW);
                canvas.drawArc(ringOval, startDeg, sweepDeg, false, segPaint);
            } else if (isActive) {
                segPaint.setColor(WidgetStore.withAlpha(effectiveColor, 120));
                segPaint.setStrokeWidth(strokeW * 1.12f);
                canvas.drawArc(ringOval, startDeg, sweepDeg, false, segPaint);

                float outerR = radius + strokeW * 0.72f;
                RectF outerOval = new RectF(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
                Paint activeTip = new Paint(Paint.ANTI_ALIAS_FLAG);
                activeTip.setStyle(Paint.Style.STROKE);
                activeTip.setStrokeWidth(strokeW * 0.28f);
                activeTip.setStrokeCap(Paint.Cap.ROUND);
                activeTip.setColor(effectiveColor);
                canvas.drawArc(outerOval, startDeg, sweepDeg, false, activeTip);
            } else {
                segPaint.setColor(trackColor);
                segPaint.setStrokeWidth(strokeW * 0.88f);
                canvas.drawArc(ringOval, startDeg, sweepDeg, false, segPaint);
            }
        }

        if (totalSteps == 40) {
            Paint dotPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            dotPaint.setStyle(Paint.Style.FILL);
            float dotR = radius + strokeW * 0.88f;
            float dotSize = Math.max(2f, s * 0.017f);
            for (int q = 1; q <= 4; q++) {
                double rad = Math.toRadians(-90.0 + q * 90.0);
                float dx = cx + (float) (Math.cos(rad) * dotR);
                float dy = cy + (float) (Math.sin(rad) * dotR);
                dotPaint.setColor(doneSteps >= q * 10 ? effectiveColor : WidgetStore.withAlpha(mutedTextColor, 125));
                canvas.drawCircle(dx, dy, dotSize, dotPaint);
            }
        }

        Paint bigPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        bigPaint.setColor(primaryTextColor);
        bigPaint.setTextAlign(Paint.Align.CENTER);
        bigPaint.setTypeface(getRayTypeface(context, WEIGHT_EXTRABOLD));
        bigPaint.setTextSize(s * 0.255f);
        Paint.FontMetrics fmBig = bigPaint.getFontMetrics();
        String bigText = WidgetStore.digits(doneSteps, persianDigits);
        canvas.drawText(bigText, cx, cy - s * 0.06f - (fmBig.ascent + fmBig.descent) * 0.5f, bigPaint);

        Paint subPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        subPaint.setColor(mutedTextColor);
        subPaint.setTextAlign(Paint.Align.CENTER);
        subPaint.setTypeface(getRayTypeface(context, WEIGHT_BOLD));
        subPaint.setTextSize(s * 0.105f);
        Paint.FontMetrics fmSub = subPaint.getFontMetrics();
        String subText = "از " + WidgetStore.digits(totalSteps, persianDigits);
        canvas.drawText(subText, cx, cy + s * 0.115f - (fmSub.ascent + fmSub.descent) * 0.5f, subPaint);

        Paint pctPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        pctPaint.setColor(effectiveColor);
        pctPaint.setTextAlign(Paint.Align.CENTER);
        pctPaint.setTypeface(getRayTypeface(context, WEIGHT_BOLD));
        pctPaint.setTextSize(s * 0.098f);
        Paint.FontMetrics fmPct = pctPaint.getFontMetrics();
        String pctText = WidgetStore.digits(WidgetStore.clamp(percent, 0, 100), persianDigits) + "٪";
        canvas.drawText(pctText, cx, cy + s * 0.235f - (fmPct.ascent + fmPct.descent) * 0.5f, pctPaint);

        return bmp;
    }

    /**
     * Renders an RTL rounded horizontal progress bar (fills from right to left).
     */
    public static Bitmap renderRtlProgressBar(
        int widthPx,
        int heightPx,
        int percent,
        int fillColor,
        int trackColor
    ) {
        int w = Math.max(40, widthPx);
        int h = Math.max(6, heightPx);
        float r = h * 0.5f;
        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);

        Paint pTrack = new Paint(Paint.ANTI_ALIAS_FLAG);
        pTrack.setColor(trackColor);
        canvas.drawRoundRect(new RectF(0, 0, w, h), r, r, pTrack);

        int clamped = WidgetStore.clamp(percent, 0, 100);
        if (clamped > 0) {
            float fillW = Math.max(h, w * (clamped / 100f));
            Paint pFill = new Paint(Paint.ANTI_ALIAS_FLAG);
            pFill.setColor(fillColor);
            canvas.drawRoundRect(new RectF(w - fillW, 0, w, h), r, r, pFill);
        }
        return bmp;
    }

    public static Bitmap renderCircleDot(int sizePx, int color) {
        int s = Math.max(8, sizePx);
        Bitmap bmp = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(color);
        canvas.drawCircle(s * 0.5f, s * 0.5f, s * 0.45f, p);
        return bmp;
    }
}
