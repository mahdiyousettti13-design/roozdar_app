package ir.roozdar.planner.widgets;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Thread-safe SharedPreferences store for Roozdar native Android AppWidgets.
 * Holds:
 * - Latest app snapshot JSON (data + exact active theme hex palette)
 * - Strictly independent per-appWidgetId settings (surface, opacity, size, filter, chelleId, maxItems)
 * - Bidirectional pending action queue (optimistically applied to snapshot when toggled from home screen)
 */
public final class WidgetStore {
    private static final String PREFS_NAME = "roozdar_widgets_prefs";
    private static final String KEY_SNAPSHOT = "snapshot_json";
    private static final String KEY_PENDING_ACTIONS = "pending_actions";
    private static final String KEY_CONFIG_PREFIX = "cfg_";

    private static final Object LOCK = new Object();

    private static final char[] PERSIAN_DIGITS = {
        '۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'
    };

    public static final String KIND_TODAY = "today_tasks";
    public static final String KIND_CHELLE = "chelle_ring";
    public static final String KIND_SUMMARY = "daily_summary";
    public static final String KIND_SKILLS = "skills_progress";
    public static final String KIND_GOALS = "goals_progress";
    public static final String KIND_HABITS = "instant_habits";
    public static final String KIND_COUNTDOWNS = "countdowns";

    public static final class WidgetConfig {
        public String surface = "theme"; // theme | glass | accent | contrast
        public int opacity = 100;        // 65..100
        public String size = "expanded"; // compact | expanded
        public boolean onlyPending = false;
        public String chelleId = "";
        public int maxItems = 5;

        public JSONObject toJson() {
            JSONObject obj = new JSONObject();
            try {
                obj.put("surface", surface);
                obj.put("opacity", clamp(opacity, 65, 100));
                obj.put("size", "compact".equals(size) ? "compact" : "expanded");
                obj.put("onlyPending", onlyPending);
                obj.put("chelleId", chelleId == null ? "" : chelleId);
                obj.put("maxItems", clamp(maxItems, 1, 15));
            } catch (JSONException ignored) {
            }
            return obj;
        }
    }

    public static final class ResolvedTheme {
        public int accent;
        public int bgTop;
        public int bgBottom;
        public int border;
        public int rowSurface;
        public int textPrimary;
        public int textSecondary;
        public int textMuted;
        public int track;
        public boolean isDark;
        public boolean persianDigits;
    }

    private WidgetStore() {
    }

    private static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static int defaultMaxItems(String kind) {
        if (KIND_TODAY.equals(kind)) return 8;
        if (KIND_SKILLS.equals(kind)) return 4;
        if (KIND_GOALS.equals(kind)) return 4;
        if (KIND_HABITS.equals(kind)) return 4;
        if (KIND_COUNTDOWNS.equals(kind)) return 3;
        return 1;
    }

    public static String defaultSize(String kind) {
        if (KIND_SUMMARY.equals(kind)) return "compact";
        return "expanded";
    }

    public static void saveSnapshot(Context context, String json) {
        if (json == null || json.trim().isEmpty()) return;
        synchronized (LOCK) {
            prefs(context).edit().putString(KEY_SNAPSHOT, json).apply();
        }
    }

    public static JSONObject loadSnapshot(Context context) {
        synchronized (LOCK) {
            String raw = prefs(context).getString(KEY_SNAPSHOT, null);
            if (raw == null || raw.isEmpty()) return null;
            try {
                return new JSONObject(raw);
            } catch (JSONException e) {
                return null;
            }
        }
    }

    public static WidgetConfig loadWidgetConfig(Context context, int appWidgetId, String kind) {
        WidgetConfig cfg = new WidgetConfig();
        cfg.maxItems = defaultMaxItems(kind);
        cfg.size = defaultSize(kind);
        String raw = prefs(context).getString(KEY_CONFIG_PREFIX + appWidgetId, null);
        if (raw == null || raw.isEmpty()) return cfg;
        try {
            JSONObject obj = new JSONObject(raw);
            String s = obj.optString("surface", "theme");
            if ("glass".equals(s) || "accent".equals(s) || "contrast".equals(s) || "theme".equals(s)) {
                cfg.surface = s;
            }
            cfg.opacity = clamp(obj.optInt("opacity", 100), 65, 100);
            String sz = obj.optString("size", cfg.size);
            cfg.size = "compact".equals(sz) ? "compact" : "expanded";
            cfg.onlyPending = obj.optBoolean("onlyPending", false);
            cfg.chelleId = obj.optString("chelleId", "");
            cfg.maxItems = clamp(obj.optInt("maxItems", cfg.maxItems), 1, 15);
        } catch (JSONException ignored) {
        }
        return cfg;
    }

    public static void saveWidgetConfig(Context context, int appWidgetId, WidgetConfig cfg) {
        if (cfg == null) return;
        prefs(context).edit()
            .putString(KEY_CONFIG_PREFIX + appWidgetId, cfg.toJson().toString())
            .apply();
    }

    public static void deleteWidgetConfig(Context context, int appWidgetId) {
        prefs(context).edit().remove(KEY_CONFIG_PREFIX + appWidgetId).apply();
    }

    public static void queueAndApplyToggle(Context context, String itemKind, String itemId) {
        queueAndApplyToggle(context, itemKind, itemId, null);
    }

    /**
     * Queues a toggle action for task/subtask/routine/chelle and optimistically updates the cached snapshot
     * so all home-screen widgets reflect the change immediately even when the app is closed.
     */
    public static void queueAndApplyToggle(
        Context context,
        String itemKind,
        String itemId,
        String subtaskId
    ) {
        if (itemKind == null || itemId == null || itemId.isEmpty()) return;
        synchronized (LOCK) {
            JSONObject snap = loadSnapshot(context);
            if (snap == null) return;
            String todayKey = snap.optString("todayKey", "");
            if (todayKey.isEmpty()) return;

            boolean matched = false;
            boolean newCompleted = false;
            int progressDelta = 0;

            JSONArray todayItems = snap.optJSONArray("todayItems");

            if ("subtask".equals(itemKind)) {
                if (subtaskId == null || subtaskId.isEmpty() || todayItems == null) return;
                for (int i = 0; i < todayItems.length(); i++) {
                    JSONObject it = todayItems.optJSONObject(i);
                    if (it == null) continue;
                    if (!"task".equals(it.optString("kind")) || !itemId.equals(it.optString("id"))) {
                        continue;
                    }
                    JSONArray subs = it.optJSONArray("subtasks");
                    if (subs == null) return;

                    boolean parentCompleted = it.optBoolean("completed", false);
                    boolean parentLocked = it.optBoolean("locked", false);

                    for (int j = 0; j < subs.length(); j++) {
                        JSONObject sub = subs.optJSONObject(j);
                        if (sub == null || !subtaskId.equals(sub.optString("id"))) continue;
                        boolean subCompleted = sub.optBoolean("completed", false);
                        boolean subLocked = sub.optBoolean("locked", false);
                        if (subCompleted && (subLocked || (parentCompleted && parentLocked))) {
                            return;
                        }
                        boolean nextSubCompleted = !subCompleted;
                        try {
                            sub.put("completed", nextSubCompleted);
                        } catch (JSONException ignored) {
                        }

                        boolean allSubsDone = subs.length() > 0;
                        for (int k = 0; k < subs.length(); k++) {
                            JSONObject sObj = subs.optJSONObject(k);
                            if (sObj != null && !sObj.optBoolean("completed", false)) {
                                allSubsDone = false;
                                break;
                            }
                        }
                        boolean nextParentCompleted = nextSubCompleted
                            ? (parentCompleted || allSubsDone)
                            : false;
                        if (nextParentCompleted != parentCompleted) {
                            try {
                                it.put("completed", nextParentCompleted);
                            } catch (JSONException ignored) {
                            }
                            progressDelta = nextParentCompleted ? 1 : -1;
                        }
                        matched = true;
                        break;
                    }
                    break;
                }
            } else {
                if (todayItems != null) {
                    for (int i = 0; i < todayItems.length(); i++) {
                        JSONObject it = todayItems.optJSONObject(i);
                        if (it == null) continue;
                        if (itemKind.equals(it.optString("kind")) && itemId.equals(it.optString("id"))) {
                            if (it.optBoolean("completed", false) && it.optBoolean("locked", false)) {
                                return;
                            }
                            newCompleted = !it.optBoolean("completed", false);
                            try {
                                it.put("completed", newCompleted);
                                if ("task".equals(itemKind)) {
                                    JSONArray subs = it.optJSONArray("subtasks");
                                    if (subs != null) {
                                        for (int j = 0; j < subs.length(); j++) {
                                            JSONObject sub = subs.optJSONObject(j);
                                            if (sub == null) continue;
                                            if (newCompleted || !sub.optBoolean("locked", false)) {
                                                sub.put("completed", newCompleted);
                                            }
                                        }
                                    }
                                }
                            } catch (JSONException ignored) {
                            }
                            matched = true;
                            progressDelta = newCompleted ? 1 : -1;
                            break;
                        }
                    }
                }

                if ("chelle".equals(itemKind)) {
                    JSONArray chelles = snap.optJSONArray("chelles");
                    if (chelles != null) {
                        for (int i = 0; i < chelles.length(); i++) {
                            JSONObject ch = chelles.optJSONObject(i);
                            if (ch == null || !itemId.equals(ch.optString("id"))) continue;
                            boolean wasDone = ch.optBoolean("doneToday", false);
                            if (wasDone && ch.optBoolean("lockedToday", false)) {
                                return;
                            }
                            if (!matched) {
                                newCompleted = !wasDone;
                                matched = true;
                                progressDelta = newCompleted ? 1 : -1;
                            }
                            if (newCompleted != wasDone) {
                                int target = Math.max(1, ch.optInt("targetDays", 40));
                                int completedDays = ch.optInt("completedDays", 0);
                                completedDays = newCompleted
                                    ? Math.min(target, completedDays + 1)
                                    : Math.max(0, completedDays - 1);
                                int remaining = Math.max(0, target - completedDays);
                                int pct = Math.min(100, Math.round((completedDays * 100f) / target));
                                int activeDay = Math.min(target, completedDays + (newCompleted ? 0 : 1));
                                if (activeDay < 1) activeDay = 1;
                                try {
                                    ch.put("doneToday", newCompleted);
                                    ch.put("completedDays", completedDays);
                                    ch.put("daysRemaining", remaining);
                                    ch.put("percent", pct);
                                    ch.put("activeDayNumber", activeDay);
                                    ch.put("isCycleCompleted", completedDays >= target);
                                } catch (JSONException ignored) {
                                }
                                if (todayItems != null) {
                                    for (int j = 0; j < todayItems.length(); j++) {
                                        JSONObject it = todayItems.optJSONObject(j);
                                        if (it != null && "chelle".equals(it.optString("kind")) && itemId.equals(it.optString("id"))) {
                                            try {
                                                it.put("completed", newCompleted);
                                                it.put("meta", "روز " + (newCompleted ? completedDays : activeDay) + " از " + target);
                                            } catch (JSONException ignored) {
                                            }
                                        }
                                    }
                                }
                            }
                            break;
                        }
                    }
                }
            }

            if (!matched) return;

            // Update daily progress summary optimistically
            if (progressDelta != 0) {
                JSONObject progress = snap.optJSONObject("progress");
                if (progress != null) {
                    int total = progress.optInt("total", 0);
                    int done = progress.optInt("done", 0);
                    done = clamp(done + progressDelta, 0, Math.max(total, 0));
                    int pct = total > 0 ? Math.min(100, Math.round((done * 100f) / total)) : 0;
                    try {
                        progress.put("done", done);
                        progress.put("percent", pct);
                    } catch (JSONException ignored) {
                    }
                }
            }

            String actionType = "toggle_task";
            if ("subtask".equals(itemKind)) actionType = "toggle_subtask";
            else if ("routine".equals(itemKind)) actionType = "toggle_routine";
            else if ("chelle".equals(itemKind)) actionType = "toggle_chelle";

            JSONObject action = new JSONObject();
            try {
                action.put("type", actionType);
                action.put("id", itemId);
                if ("subtask".equals(itemKind) && subtaskId != null) {
                    action.put("subtaskId", subtaskId);
                }
                action.put("dateKey", todayKey);
                action.put("timestamp", System.currentTimeMillis());
            } catch (JSONException ignored) {
            }

            appendActionLocked(context, action);
            prefs(context).edit().putString(KEY_SNAPSHOT, snap.toString()).apply();
        }
    }

    /**
     * Queues a quick-tap instant habit action (+ / -) and updates today's count optimistically.
     */
    public static void queueAndApplyHabit(Context context, String habitId, String direction) {
        if (habitId == null || habitId.isEmpty()) return;
        String dir = "neg".equals(direction) ? "neg" : "pos";
        synchronized (LOCK) {
            JSONObject snap = loadSnapshot(context);
            if (snap == null) return;
            String todayKey = snap.optString("todayKey", "");
            if (todayKey.isEmpty()) return;

            JSONArray habits = snap.optJSONArray("habits");
            boolean matched = false;
            if (habits != null) {
                for (int i = 0; i < habits.length(); i++) {
                    JSONObject h = habits.optJSONObject(i);
                    if (h != null && habitId.equals(h.optString("id"))) {
                        try {
                            if ("neg".equals(dir)) {
                                h.put("negCount", h.optInt("negCount", 0) + 1);
                            } else {
                                h.put("posCount", h.optInt("posCount", 0) + 1);
                            }
                        } catch (JSONException ignored) {
                        }
                        matched = true;
                        break;
                    }
                }
            }
            if (!matched) return;

            JSONObject action = new JSONObject();
            try {
                action.put("type", "trigger_habit");
                action.put("id", habitId);
                action.put("dateKey", todayKey);
                action.put("direction", dir);
                action.put("timestamp", System.currentTimeMillis());
            } catch (JSONException ignored) {
            }
            appendActionLocked(context, action);
            prefs(context).edit().putString(KEY_SNAPSHOT, snap.toString()).apply();
        }
    }

    private static void appendActionLocked(Context context, JSONObject action) {
        String raw = prefs(context).getString(KEY_PENDING_ACTIONS, "[]");
        JSONArray arr;
        try {
            arr = new JSONArray(raw);
        } catch (JSONException e) {
            arr = new JSONArray();
        }
        arr.put(action);
        prefs(context).edit().putString(KEY_PENDING_ACTIONS, arr.toString()).apply();
    }

    public static String drainPendingActions(Context context) {
        synchronized (LOCK) {
            String raw = prefs(context).getString(KEY_PENDING_ACTIONS, "[]");
            prefs(context).edit().putString(KEY_PENDING_ACTIONS, "[]").apply();
            return raw == null || raw.isEmpty() ? "[]" : raw;
        }
    }

    public static ResolvedTheme resolveTheme(JSONObject snap, WidgetConfig cfg) {
        ResolvedTheme t = new ResolvedTheme();
        JSONObject th = snap != null ? snap.optJSONObject("theme") : null;
        boolean appDark = th == null || th.optBoolean("isDark", true);
        t.persianDigits = th == null || !"en".equals(th.optString("numeralSystem", "fa"));

        int accent = parseColorSafe(th != null ? th.optString("accentColor") : null, 0xFF2563EB);
        int bgCard = parseColorSafe(th != null ? th.optString("bgCard") : null, appDark ? 0xFF0F172A : 0xFFFFFFFF);
        int bgSurface = parseColorSafe(th != null ? th.optString("bgSurface") : null, appDark ? 0xFF1E293B : 0xFFF8FAFC);
        int borderColor = parseColorSafe(th != null ? th.optString("borderColor") : null, appDark ? 0xFF334155 : 0xFFCBD5E1);
        int textPrimary = parseColorSafe(th != null ? th.optString("textPrimary") : null, appDark ? 0xFFF8FAFC : 0xFF0F172A);
        int textSecondary = parseColorSafe(th != null ? th.optString("textSecondary") : null, appDark ? 0xFFCBD5E1 : 0xFF334155);
        int textMuted = parseColorSafe(th != null ? th.optString("textMuted") : null, appDark ? 0xFF94A3B8 : 0xFF64748B);

        int opacity = cfg != null ? clamp(cfg.opacity, 65, 100) : 100;
        String surface = cfg != null ? cfg.surface : "theme";
        int alpha = Math.round(opacity * 2.55f);

        t.accent = accent;
        if ("contrast".equals(surface)) {
            t.isDark = true;
            t.bgTop = withAlpha(0xFF0A101E, alpha);
            t.bgBottom = withAlpha(0xFF050912, alpha);
            t.border = 0x28FFFFFF;
            t.rowSurface = 0x12FFFFFF;
            t.textPrimary = 0xFFF8FAFC;
            t.textSecondary = 0xFFCBD5E1;
            t.textMuted = 0xFF94A3B8;
            t.track = 0x33FFFFFF;
        } else if ("glass".equals(surface)) {
            t.isDark = appDark;
            int topA = clamp(Math.round(alpha * 0.78f), 110, 235);
            int botA = clamp(Math.round(alpha * 0.62f), 90, 215);
            t.bgTop = withAlpha(bgCard, topA);
            t.bgBottom = withAlpha(bgSurface, botA);
            t.border = withAlpha(textPrimary, appDark ? 48 : 40);
            t.rowSurface = withAlpha(textPrimary, appDark ? 16 : 12);
            t.textPrimary = textPrimary;
            t.textSecondary = textSecondary;
            t.textMuted = textMuted;
            t.track = withAlpha(borderColor, 140);
        } else if ("accent".equals(surface)) {
            t.isDark = appDark;
            int mixedTop = blendColors(bgCard, accent, appDark ? 0.28f : 0.16f);
            t.bgTop = withAlpha(mixedTop, alpha);
            t.bgBottom = withAlpha(bgCard, alpha);
            t.border = withAlpha(blendColors(borderColor, accent, 0.45f), 200);
            t.rowSurface = withAlpha(bgSurface, appDark ? 120 : 180);
            t.textPrimary = textPrimary;
            t.textSecondary = textSecondary;
            t.textMuted = textMuted;
            t.track = withAlpha(borderColor, 120);
        } else {
            t.isDark = appDark;
            t.bgTop = withAlpha(bgCard, alpha);
            t.bgBottom = withAlpha(bgCard, alpha);
            t.border = withAlpha(borderColor, appDark ? 190 : 210);
            t.rowSurface = withAlpha(bgSurface, appDark ? 140 : 210);
            t.textPrimary = textPrimary;
            t.textSecondary = textSecondary;
            t.textMuted = textMuted;
            t.track = withAlpha(borderColor, 115);
        }
        return t;
    }

    public static String digits(String input, boolean persian) {
        if (input == null || !persian) return input == null ? "" : input;
        StringBuilder sb = new StringBuilder(input.length());
        for (int i = 0; i < input.length(); i++) {
            char c = input.charAt(i);
            if (c >= '0' && c <= '9') {
                sb.append(PERSIAN_DIGITS[c - '0']);
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }

    public static String digits(int value, boolean persian) {
        return digits(String.valueOf(value), persian);
    }

    public static int parseColorSafe(String hex, int fallback) {
        if (hex == null) return fallback;
        String trimmed = hex.trim();
        if (trimmed.isEmpty()) return fallback;
        try {
            return Color.parseColor(trimmed);
        } catch (IllegalArgumentException e) {
            return fallback;
        }
    }

    public static int withAlpha(int color, int alpha) {
        return Color.argb(clamp(alpha, 0, 255), Color.red(color), Color.green(color), Color.blue(color));
    }

    public static int blendColors(int base, int overlay, float ratio) {
        float r = Math.max(0f, Math.min(1f, ratio));
        float inv = 1f - r;
        int red = Math.round(Color.red(base) * inv + Color.red(overlay) * r);
        int green = Math.round(Color.green(base) * inv + Color.green(overlay) * r);
        int blue = Math.round(Color.blue(base) * inv + Color.blue(overlay) * r);
        return Color.rgb(clamp(red, 0, 255), clamp(green, 0, 255), clamp(blue, 0, 255));
    }

    public static int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }
}
