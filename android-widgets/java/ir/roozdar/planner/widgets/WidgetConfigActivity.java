package ir.roozdar.planner.widgets;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.Switch;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Per-widget RTL configuration dialog launched both when placing a widget on the Android home screen
 * and whenever the user taps the gear icon directly on any placed Roozdar widget.
 * Settings are stored strictly per appWidgetId so every widget instance is 100% independent.
 */
public class WidgetConfigActivity extends Activity {

    private int appWidgetId = AppWidgetManager.INVALID_APPWIDGET_ID;
    private String widgetKind = WidgetStore.KIND_TODAY;
    private WidgetStore.WidgetConfig config;
    private WidgetStore.ResolvedTheme uiTheme;
    private JSONObject snapshot;

    private final List<ChipBinding> surfaceChips = new ArrayList<>();
    private final List<ChipBinding> sizeChips = new ArrayList<>();
    private final List<ChipBinding> countChips = new ArrayList<>();
    private final List<ChipBinding> chelleChips = new ArrayList<>();
    private Typeface rayRegular;
    private Typeface rayBold;

    private static final class ChipBinding {
        final String value;
        final TextView view;

        ChipBinding(String value, TextView view) {
            this.value = value;
            this.view = view;
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        setResult(RESULT_CANCELED);

        Intent intent = getIntent();
        if (intent != null && intent.getExtras() != null) {
            appWidgetId = intent.getIntExtra(
                AppWidgetManager.EXTRA_APPWIDGET_ID,
                AppWidgetManager.INVALID_APPWIDGET_ID
            );
            String explicitKind = intent.getStringExtra(BaseWidgetProvider.EXTRA_WIDGET_KIND);
            if (explicitKind != null && !explicitKind.isEmpty()) {
                widgetKind = explicitKind;
            } else {
                AppWidgetProviderInfo info = AppWidgetManager.getInstance(this).getAppWidgetInfo(appWidgetId);
                if (info != null && info.provider != null) {
                    widgetKind = BaseWidgetProvider.resolveKindFromClassName(info.provider.getClassName());
                }
            }
        }

        if (appWidgetId == AppWidgetManager.INVALID_APPWIDGET_ID) {
            finish();
            return;
        }

        snapshot = WidgetStore.loadSnapshot(this);
        config = WidgetStore.loadWidgetConfig(this, appWidgetId, widgetKind);
        WidgetStore.WidgetConfig dialogCfg = new WidgetStore.WidgetConfig();
        dialogCfg.surface = "theme";
        dialogCfg.opacity = 100;
        uiTheme = WidgetStore.resolveTheme(snapshot, dialogCfg);
        rayRegular = WidgetBitmapRenderer.getRayTypeface(this, WidgetBitmapRenderer.WEIGHT_REGULAR);
        rayBold = WidgetBitmapRenderer.getRayTypeface(this, WidgetBitmapRenderer.WEIGHT_BOLD);

        setContentView(buildUi());

        if (getWindow() != null) {
            getWindow().setBackgroundDrawableResource(android.R.color.transparent);
            int width = Math.round(getResources().getDisplayMetrics().widthPixels * 0.92f);
            getWindow().setLayout(width, ViewGroup.LayoutParams.WRAP_CONTENT);
        }
    }

    private View buildUi() {
        boolean fa = uiTheme.persianDigits;
        int pad = dp(18);

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        card.setPadding(pad, pad, pad, pad);
        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setColor(uiTheme.bgTop);
        cardBg.setCornerRadius(dp(24));
        cardBg.setStroke(dp(1), uiTheme.border);
        card.setBackground(cardBg);

        // Title header
        TextView title = new TextView(this);
        title.setText("تنظیمات ویجت «" + titleForKind(widgetKind) + "»");
        title.setTextColor(uiTheme.textPrimary);
        title.setTextSize(16f);
        title.setTypeface(rayBold);
        card.addView(title);

        TextView subtitle = new TextView(this);
        subtitle.setText("تغییرات فقط روی همین ویجت اعمال می‌شود");
        subtitle.setTextColor(uiTheme.textMuted);
        subtitle.setTextSize(11.5f);
        subtitle.setTypeface(rayRegular);
        LinearLayout.LayoutParams subLp = lpMatchWrap();
        subLp.topMargin = dp(3);
        subLp.bottomMargin = dp(14);
        card.addView(subtitle, subLp);

        // Surface style selector
        card.addView(sectionLabel("ظاهر پس‌زمینه"));
        LinearLayout surfRow1 = chipRow();
        LinearLayout surfRow2 = chipRow();
        addChip(surfRow1, surfaceChips, "theme", "تم برنامه", () -> {
            config.surface = "theme";
            refreshChips(surfaceChips, config.surface);
        });
        addChip(surfRow1, surfaceChips, "glass", "شیشه‌ای", () -> {
            config.surface = "glass";
            refreshChips(surfaceChips, config.surface);
        });
        addChip(surfRow2, surfaceChips, "accent", "رنگی تاکیدی", () -> {
            config.surface = "accent";
            refreshChips(surfaceChips, config.surface);
        });
        addChip(surfRow2, surfaceChips, "contrast", "تیره یکدست", () -> {
            config.surface = "contrast";
            refreshChips(surfaceChips, config.surface);
        });
        card.addView(surfRow1);
        LinearLayout.LayoutParams r2Lp = lpMatchWrap();
        r2Lp.topMargin = dp(6);
        card.addView(surfRow2, r2Lp);
        refreshChips(surfaceChips, config.surface);

        // Opacity seekbar (65..100 step 5 -> 0..7)
        LinearLayout opHeader = new LinearLayout(this);
        opHeader.setOrientation(LinearLayout.HORIZONTAL);
        opHeader.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams opHLp = lpMatchWrap();
        opHLp.topMargin = dp(14);
        TextView opLbl = new TextView(this);
        opLbl.setText("شفافیت پس‌زمینه");
        opLbl.setTextColor(uiTheme.textSecondary);
        opLbl.setTextSize(12f);
        opLbl.setTypeface(rayBold);
        LinearLayout.LayoutParams flex = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        opHeader.addView(opLbl, flex);

        final TextView opVal = new TextView(this);
        opVal.setText(WidgetStore.digits(config.opacity, fa) + "٪");
        opVal.setTextColor(uiTheme.accent);
        opVal.setTextSize(12.5f);
        opVal.setTypeface(rayBold);
        opHeader.addView(opVal);
        card.addView(opHeader, opHLp);

        SeekBar seek = new SeekBar(this);
        seek.setMax(7);
        seek.setProgress(WidgetStore.clamp((config.opacity - 65) / 5, 0, 7));
        seek.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar seekBar, int progress, boolean fromUser) {
                config.opacity = 65 + progress * 5;
                opVal.setText(WidgetStore.digits(config.opacity, fa) + "٪");
            }

            @Override
            public void onStartTrackingTouch(SeekBar seekBar) {
            }

            @Override
            public void onStopTrackingTouch(SeekBar seekBar) {
            }
        });
        LinearLayout.LayoutParams seekLp = lpMatchWrap();
        seekLp.topMargin = dp(4);
        card.addView(seek, seekLp);

        // Layout mode for Chelle & Daily Summary
        if (WidgetStore.KIND_CHELLE.equals(widgetKind) || WidgetStore.KIND_SUMMARY.equals(widgetKind)) {
            card.addView(sectionLabelWithTop("چیدمان ویجت", 12));
            LinearLayout sizeRow = chipRow();
            addChip(sizeRow, sizeChips, "compact", "فشرده (۲×۲)", () -> {
                config.size = "compact";
                refreshChips(sizeChips, config.size);
            });
            addChip(sizeRow, sizeChips, "expanded", "بزرگ (۴×۲)", () -> {
                config.size = "expanded";
                refreshChips(sizeChips, config.size);
            });
            card.addView(sizeRow);
            refreshChips(sizeChips, config.size);
        }

        // Only pending toggle for Today Tasks
        if (WidgetStore.KIND_TODAY.equals(widgetKind)) {
            LinearLayout swRow = new LinearLayout(this);
            swRow.setOrientation(LinearLayout.HORIZONTAL);
            swRow.setGravity(Gravity.CENTER_VERTICAL);
            swRow.setPadding(dp(12), dp(8), dp(12), dp(8));
            GradientDrawable swBg = new GradientDrawable();
            swBg.setColor(uiTheme.rowSurface);
            swBg.setCornerRadius(dp(14));
            swBg.setStroke(dp(1), uiTheme.border);
            swRow.setBackground(swBg);
            LinearLayout.LayoutParams swLp = lpMatchWrap();
            swLp.topMargin = dp(14);

            TextView swText = new TextView(this);
            swText.setText("فقط نمایش کارهای باقی‌مانده");
            swText.setTextColor(uiTheme.textPrimary);
            swText.setTextSize(12.5f);
            swText.setTypeface(rayBold);
            swRow.addView(swText, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

            Switch sw = new Switch(this);
            sw.setChecked(config.onlyPending);
            sw.setOnCheckedChangeListener((buttonView, isChecked) -> config.onlyPending = isChecked);
            swRow.addView(sw);
            card.addView(swRow, swLp);
        }

        // Max items selector for non-scrollable list widgets (Today Tasks scrolls through all items)
        if (WidgetStore.KIND_SKILLS.equals(widgetKind)
            || WidgetStore.KIND_GOALS.equals(widgetKind)
            || WidgetStore.KIND_HABITS.equals(widgetKind)
            || WidgetStore.KIND_COUNTDOWNS.equals(widgetKind)) {
            card.addView(sectionLabelWithTop("حداکثر تعداد ردیف", 14));
            int[] choices;
            if (WidgetStore.KIND_HABITS.equals(widgetKind) || WidgetStore.KIND_COUNTDOWNS.equals(widgetKind)) {
                choices = new int[] {2, 3, 4, 5};
            } else {
                choices = new int[] {2, 3, 4, 6};
            }
            LinearLayout cntRow = chipRow();
            for (int n : choices) {
                final int val = n;
                addChip(cntRow, countChips, String.valueOf(val), WidgetStore.digits(val, fa), () -> {
                    config.maxItems = val;
                    refreshChips(countChips, String.valueOf(config.maxItems));
                });
            }
            card.addView(cntRow);
            refreshChips(countChips, String.valueOf(config.maxItems));
        }

        // Chelle picker for independent Chelle widgets
        if (WidgetStore.KIND_CHELLE.equals(widgetKind) && snapshot != null) {
            JSONArray chelles = snapshot.optJSONArray("chelles");
            if (chelles != null && chelles.length() > 0) {
                card.addView(sectionLabelWithTop("انتخاب چله برای این ویجت", 14));
                if (config.chelleId == null || config.chelleId.isEmpty()) {
                    JSONObject first = chelles.optJSONObject(0);
                    if (first != null) config.chelleId = first.optString("id", "");
                }
                LinearLayout list = new LinearLayout(this);
                list.setOrientation(LinearLayout.VERTICAL);
                for (int i = 0; i < chelles.length(); i++) {
                    JSONObject ch = chelles.optJSONObject(i);
                    if (ch == null) continue;
                    final String chId = ch.optString("id", "");
                    String chTitle = ch.optString("title", "چله");
                    int done = ch.optInt("completedDays", 0);
                    int target = ch.optInt("targetDays", 40);
                    String label = chTitle + "  (" + WidgetStore.digits(done, fa) + "/" + WidgetStore.digits(target, fa) + ")";

                    TextView item = new TextView(this);
                    item.setText(label);
                    item.setTextSize(12.5f);
                    item.setTypeface(rayBold);
                    item.setPadding(dp(12), dp(10), dp(12), dp(10));
                    item.setGravity(Gravity.CENTER_VERTICAL | Gravity.START);
                    item.setOnClickListener(v -> {
                        config.chelleId = chId;
                        refreshChips(chelleChips, config.chelleId);
                    });
                    LinearLayout.LayoutParams ilp = lpMatchWrap();
                    if (i > 0) ilp.topMargin = dp(6);
                    list.addView(item, ilp);
                    chelleChips.add(new ChipBinding(chId, item));
                }
                card.addView(list);
                refreshChips(chelleChips, config.chelleId);
            }
        }

        // Action buttons
        LinearLayout actions = new LinearLayout(this);
        actions.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams actLp = lpMatchWrap();
        actLp.topMargin = dp(18);

        TextView saveBtn = new TextView(this);
        saveBtn.setText("ذخیره و اعمال");
        saveBtn.setTextColor(Color.WHITE);
        saveBtn.setTextSize(13f);
        saveBtn.setTypeface(rayBold);
        saveBtn.setGravity(Gravity.CENTER);
        saveBtn.setPadding(dp(14), dp(11), dp(14), dp(11));
        GradientDrawable saveBg = new GradientDrawable();
        saveBg.setColor(uiTheme.accent);
        saveBg.setCornerRadius(dp(14));
        saveBtn.setBackground(saveBg);
        saveBtn.setOnClickListener(v -> saveAndFinish());
        LinearLayout.LayoutParams saveLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1.4f);
        saveLp.setMarginEnd(dp(8));
        actions.addView(saveBtn, saveLp);

        TextView cancelBtn = new TextView(this);
        cancelBtn.setText("انصراف");
        cancelBtn.setTextColor(uiTheme.textSecondary);
        cancelBtn.setTextSize(13f);
        cancelBtn.setTypeface(rayBold);
        cancelBtn.setGravity(Gravity.CENTER);
        cancelBtn.setPadding(dp(12), dp(11), dp(12), dp(11));
        GradientDrawable cancelBg = new GradientDrawable();
        cancelBg.setColor(uiTheme.rowSurface);
        cancelBg.setCornerRadius(dp(14));
        cancelBg.setStroke(dp(1), uiTheme.border);
        cancelBtn.setBackground(cancelBg);
        cancelBtn.setOnClickListener(v -> finish());
        LinearLayout.LayoutParams cancelLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        actions.addView(cancelBtn, cancelLp);

        card.addView(actions, actLp);

        ScrollView scroll = new ScrollView(this);
        scroll.setOverScrollMode(View.OVER_SCROLL_NEVER);
        scroll.addView(card, lpMatchWrap());
        return scroll;
    }

    private void saveAndFinish() {
        WidgetStore.saveWidgetConfig(this, appWidgetId, config);
        BaseWidgetProvider.updateSingleWidget(this, appWidgetId);

        Intent result = new Intent();
        result.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
        setResult(RESULT_OK, result);
        finish();
    }

    private TextView sectionLabel(String text) {
        TextView tv = new TextView(this);
        tv.setText(text);
        tv.setTextColor(uiTheme.textSecondary);
        tv.setTextSize(12f);
        tv.setTypeface(rayBold);
        LinearLayout.LayoutParams lp = lpMatchWrap();
        lp.bottomMargin = dp(6);
        tv.setLayoutParams(lp);
        return tv;
    }

    private TextView sectionLabelWithTop(String text, int topDp) {
        TextView tv = sectionLabel(text);
        LinearLayout.LayoutParams lp = (LinearLayout.LayoutParams) tv.getLayoutParams();
        lp.topMargin = dp(topDp);
        tv.setLayoutParams(lp);
        return tv;
    }

    private LinearLayout chipRow() {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        return row;
    }

    private void addChip(
        LinearLayout row,
        List<ChipBinding> group,
        String value,
        String label,
        Runnable onTap
    ) {
        TextView chip = new TextView(this);
        chip.setText(label);
        chip.setTextSize(12f);
        chip.setTypeface(rayBold);
        chip.setGravity(Gravity.CENTER);
        chip.setPadding(dp(8), dp(9), dp(8), dp(9));
        chip.setOnClickListener(v -> onTap.run());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        if (row.getChildCount() > 0) {
            lp.setMarginStart(dp(6));
        }
        row.addView(chip, lp);
        group.add(new ChipBinding(value, chip));
    }

    private void refreshChips(List<ChipBinding> group, String selected) {
        for (ChipBinding b : group) {
            boolean active = b.value.equals(selected);
            GradientDrawable bg = new GradientDrawable();
            bg.setCornerRadius(dp(12));
            if (active) {
                bg.setColor(uiTheme.accent);
                b.view.setTextColor(Color.WHITE);
            } else {
                bg.setColor(uiTheme.rowSurface);
                bg.setStroke(dp(1), uiTheme.border);
                b.view.setTextColor(uiTheme.textSecondary);
            }
            b.view.setBackground(bg);
        }
    }

    private String titleForKind(String kind) {
        if (WidgetStore.KIND_CHELLE.equals(kind)) return "چله ۴۰ روزه";
        if (WidgetStore.KIND_SUMMARY.equals(kind)) return "خلاصه روز";
        if (WidgetStore.KIND_SKILLS.equals(kind)) return "مهارت‌ها";
        if (WidgetStore.KIND_GOALS.equals(kind)) return "اهداف";
        if (WidgetStore.KIND_HABITS.equals(kind)) return "عادت‌های لحظه‌ای";
        if (WidgetStore.KIND_COUNTDOWNS.equals(kind)) return "شمارش معکوس";
        return "کارهای امروز";
    }

    private LinearLayout.LayoutParams lpMatchWrap() {
        return new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
    }

    private int dp(float v) {
        return BaseWidgetProvider.dp(this, v);
    }
}
