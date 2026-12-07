package ir.roozdar.planner.widgets;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import ir.roozdar.planner.R;

/**
 * Independent Android home-screen widget: «روزدار · چله ۴۰ روزه».
 * Users can add multiple separate instances tracking different Chelles, each configured
 * via its own settings gear button, rendered with bundled Persian Ray font.
 */
public class ChelleWidgetProvider extends BaseWidgetProvider {

    @Override
    protected String getWidgetKind() {
        return WidgetStore.KIND_CHELLE;
    }

    @Override
    protected void renderWidget(
        Context context,
        AppWidgetManager manager,
        int appWidgetId,
        Bundle options
    ) {
        JSONObject snap = WidgetStore.loadSnapshot(context);
        WidgetStore.WidgetConfig cfg = WidgetStore.loadWidgetConfig(context, appWidgetId, WidgetStore.KIND_CHELLE);
        WidgetStore.ResolvedTheme theme = WidgetStore.resolveTheme(snap, cfg);
        boolean fa = theme.persianDigits;

        int wDp = resolveWidthDp(options, "compact".equals(cfg.size) ? 160 : 310);
        int hDp = resolveHeightDp(options, 165);
        boolean compact = "compact".equals(cfg.size) || wDp < 220;

        int layoutId = compact ? R.layout.widget_chelle_compact : R.layout.widget_chelle_expanded;
        RemoteViews views = new RemoteViews(context.getPackageName(), layoutId);

        applyThemedCardBackground(context, views, R.id.widget_bg, theme, wDp, hDp);
        views.setImageViewBitmap(
            R.id.widget_badge,
            WidgetBitmapRenderer.renderBadge(
                context,
                "چله",
                compact ? 9f : 9.5f,
                0xFFF59E0B,
                0x29F59E0B,
                0x66F59E0B
            )
        );
        views.setInt(R.id.widget_settings_btn, "setColorFilter", theme.textMuted);
        views.setOnClickPendingIntent(
            R.id.widget_settings_btn,
            buildConfigureIntent(context, appWidgetId, WidgetStore.KIND_CHELLE)
        );
        views.setOnClickPendingIntent(
            R.id.widget_header_click,
            buildOpenAppIntent(context, 200 + appWidgetId)
        );

        JSONObject selected = findSelectedChelle(snap, cfg.chelleId);
        if (selected == null) {
            views.setViewVisibility(R.id.widget_content_box, View.GONE);
            views.setViewVisibility(R.id.widget_empty_text, View.VISIBLE);
            views.setImageViewBitmap(
                R.id.widget_title,
                WidgetBitmapRenderer.renderTextLine(
                    context,
                    "چله ۴۰ روزه",
                    compact ? 11f : 12.5f,
                    theme.textPrimary,
                    WidgetBitmapRenderer.WEIGHT_EXTRABOLD,
                    compact ? 130 : 200,
                    compact,
                    false
                )
            );
            views.setImageViewBitmap(
                R.id.widget_empty_text,
                WidgetBitmapRenderer.renderTextLine(
                    context,
                    snap == null ? "برای همگام‌سازی روزدار را باز کنید" : "چله فعالی ثبت نشده",
                    10.5f,
                    theme.textMuted,
                    WidgetBitmapRenderer.WEIGHT_BOLD,
                    compact ? 136 : 240,
                    true,
                    false
                )
            );
            views.setOnClickPendingIntent(
                R.id.widget_empty_text,
                buildOpenAppIntent(context, 250 + appWidgetId)
            );
            if (compact) {
                views.setViewVisibility(R.id.widget_shield_1, View.GONE);
                views.setViewVisibility(R.id.widget_shield_2, View.GONE);
            }
            manager.updateAppWidget(appWidgetId, views);
            return;
        }

        views.setViewVisibility(R.id.widget_content_box, View.VISIBLE);
        views.setViewVisibility(R.id.widget_empty_text, View.GONE);

        String id = selected.optString("id", "");
        String title = selected.optString("title", "چله");
        int chelleColor = WidgetStore.parseColorSafe(selected.optString("color"), 0xFFD97706);
        int completedDays = selected.optInt("completedDays", 0);
        int activeDay = Math.max(1, selected.optInt("activeDayNumber", 1));
        int daysRemaining = Math.max(0, selected.optInt("daysRemaining", 40));
        int target = Math.max(1, selected.optInt("targetDays", 40));
        int bestStreak = selected.optInt("bestStreak", 0);
        int percent = selected.optInt("percent", 0);
        boolean doneToday = selected.optBoolean("doneToday", false);
        boolean cycleDone = selected.optBoolean("isCycleCompleted", false);
        int shields = WidgetStore.clamp(selected.optInt("shieldsRemaining", 2), 0, 2);
        int maxShields = Math.max(1, selected.optInt("maxShields", 2));

        views.setImageViewBitmap(
            R.id.widget_title,
            WidgetBitmapRenderer.renderTextLine(
                context,
                WidgetStore.digits(title, fa),
                compact ? 11f : 12.5f,
                theme.textPrimary,
                WidgetBitmapRenderer.WEIGHT_EXTRABOLD,
                compact ? 132 : 205,
                compact,
                false
            )
        );

        int ringSizePx = dp(context, compact ? 104 : 114);
        Bitmap ring = WidgetBitmapRenderer.renderChelleRing(
            context,
            ringSizePx,
            completedDays,
            target,
            activeDay,
            doneToday,
            cycleDone,
            percent,
            chelleColor,
            theme.track,
            theme.textPrimary,
            theme.textMuted,
            fa
        );
        views.setImageViewBitmap(R.id.widget_chelle_ring, ring);

        int shieldOnColor = (shields == 0 && completedDays > 0 && !cycleDone) ? 0xFFF43F5E : 0xFF0EA5E9;
        int shieldOffColor = WidgetStore.withAlpha(theme.textMuted, 75);
        views.setViewVisibility(R.id.widget_shield_1, View.VISIBLE);
        views.setViewVisibility(R.id.widget_shield_2, maxShields >= 2 ? View.VISIBLE : View.GONE);
        views.setInt(R.id.widget_shield_1, "setColorFilter", shields >= 1 ? shieldOnColor : shieldOffColor);
        views.setInt(R.id.widget_shield_2, "setColorFilter", shields >= 2 ? shieldOnColor : shieldOffColor);

        if (!compact) {
            String dayLbl = cycleDone
                ? "چله با موفقیت تکمیل شد!"
                : WidgetStore.digits("روز " + (doneToday ? completedDays : activeDay) + " از " + target, fa);
            views.setImageViewBitmap(
                R.id.widget_day_label,
                WidgetBitmapRenderer.renderTextLine(
                    context,
                    dayLbl,
                    13f,
                    theme.textPrimary,
                    WidgetBitmapRenderer.WEIGHT_EXTRABOLD,
                    165,
                    false,
                    false
                )
            );

            String subLbl = WidgetStore.digits(daysRemaining + " روز مانده · رکورد " + bestStreak, fa);
            views.setImageViewBitmap(
                R.id.widget_sub_label,
                WidgetBitmapRenderer.renderTextLine(
                    context,
                    subLbl,
                    10.5f,
                    theme.textMuted,
                    WidgetBitmapRenderer.WEIGHT_MEDIUM,
                    165,
                    false,
                    false
                )
            );

            String shLbl = WidgetStore.digits(shields + "/" + maxShields + " محافظ", fa);
            views.setImageViewBitmap(
                R.id.widget_shield_label,
                WidgetBitmapRenderer.renderTextLine(
                    context,
                    shLbl,
                    10f,
                    shieldOnColor,
                    WidgetBitmapRenderer.WEIGHT_BOLD,
                    115,
                    false,
                    false
                )
            );
        }

        int btnBgColor = doneToday ? 0x2E10B981 : chelleColor;
        int btnBorderColor = doneToday ? 0x6610B981 : 0x00000000;
        int btnTextColor = doneToday ? 0xFF10B981 : Color.WHITE;
        Bitmap btnBmp = WidgetBitmapRenderer.renderCardBackground(
            dp(context, compact ? 132 : 168),
            dp(context, compact ? 34 : 36),
            dp(context, 12),
            btnBgColor,
            btnBgColor,
            btnBorderColor,
            doneToday ? dp(context, 1) : 0f
        );
        views.setImageViewBitmap(R.id.widget_action_bg, btnBmp);

        String btnLabel;
        if (compact) {
            btnLabel = doneToday ? "✓ انجام شد" : WidgetStore.digits("تیک روز " + activeDay, fa);
        } else {
            btnLabel = doneToday
                ? WidgetStore.digits("✓ روز " + completedDays + " تیک خورد", fa)
                : WidgetStore.digits("ثبت انجام روز " + activeDay, fa);
        }
        views.setImageViewBitmap(
            R.id.widget_action_text,
            WidgetBitmapRenderer.renderTextLine(
                context,
                btnLabel,
                compact ? 10f : 11f,
                btnTextColor,
                WidgetBitmapRenderer.WEIGHT_EXTRABOLD,
                compact ? 124 : 156,
                true,
                false
            )
        );

        views.setOnClickPendingIntent(
            R.id.widget_action_btn,
            buildToggleBroadcastIntent(
                context,
                ChelleWidgetProvider.class,
                3000 + appWidgetId,
                "chelle",
                id
            )
        );

        manager.updateAppWidget(appWidgetId, views);
    }

    private static JSONObject findSelectedChelle(JSONObject snap, String preferredId) {
        if (snap == null) return null;
        JSONArray arr = snap.optJSONArray("chelles");
        if (arr == null || arr.length() == 0) return null;
        if (preferredId != null && !preferredId.isEmpty()) {
            for (int i = 0; i < arr.length(); i++) {
                JSONObject ch = arr.optJSONObject(i);
                if (ch != null && preferredId.equals(ch.optString("id"))) {
                    return ch;
                }
            }
        }
        return arr.optJSONObject(0);
    }
}
