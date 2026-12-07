package ir.roozdar.planner.widgets;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Context;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebView;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Capacitor 6 native bridge plugin synchronizing Roozdar's offline state & theme palette
 * with all 7 independent Android home-screen AppWidgets, draining user actions done directly on them,
 * applying seamless Telegram-style edge-to-edge display with an always-visible status bar,
 * and switching launcher app icons via activity-alias.
 */
@CapacitorPlugin(name = "RoozdarWidgets")
public class RoozdarWidgetsPlugin extends Plugin {

    private static final String DEFAULT_ICON_KEY = "royal_blue";
    private static final String PREFS_NAME = "roozdar_widgets_prefs";
    private static final String KEY_BOOT_CANVAS_COLOR = "boot_canvas_color";
    private static final String KEY_BOOT_IS_LIGHT_BG = "boot_is_light_bg";
    private static final String KEY_BOOT_FULLSCREEN = "boot_fullscreen";
    private static final Map<String, String> ICON_ALIAS_CLASSES = new LinkedHashMap<>();

    private static volatile boolean lastFullscreenEnabled = true;
    private static volatile int lastCanvasColor = Color.parseColor("#0B101A");
    private static volatile boolean lastIsLightBg = false;
    private static volatile boolean bootThemeLoaded = false;

    static {
        ICON_ALIAS_CLASSES.put("royal_blue", "AppIconRoyalBlue");
        ICON_ALIAS_CLASSES.put("teal", "AppIconTeal");
        ICON_ALIAS_CLASSES.put("emerald", "AppIconEmerald");
        ICON_ALIAS_CLASSES.put("coral", "AppIconCoral");
        ICON_ALIAS_CLASSES.put("amber", "AppIconAmber");
        ICON_ALIAS_CLASSES.put("flame", "AppIconFlame");
        ICON_ALIAS_CLASSES.put("violet", "AppIconViolet");
        ICON_ALIAS_CLASSES.put("magenta", "AppIconMagenta");
        ICON_ALIAS_CLASSES.put("crimson", "AppIconCrimson");
        ICON_ALIAS_CLASSES.put("gold", "AppIconGold");
    }

    private static ComponentName aliasComponent(Context context, String aliasSimpleName) {
        String pkg = context.getPackageName();
        return new ComponentName(pkg, pkg + "." + aliasSimpleName);
    }

    private static String resolveCurrentActiveIconKey(Context context) {
        PackageManager pm = context.getPackageManager();
        for (Map.Entry<String, String> entry : ICON_ALIAS_CLASSES.entrySet()) {
            ComponentName cn = aliasComponent(context, entry.getValue());
            int state = pm.getComponentEnabledSetting(cn);
            if (state == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) {
                return entry.getKey();
            }
        }
        return DEFAULT_ICON_KEY;
    }

    private static int parseColorSafe(String hex, int fallback) {
        if (hex == null || hex.trim().isEmpty()) return fallback;
        try {
            return Color.parseColor(hex.trim());
        } catch (IllegalArgumentException ignored) {
            return fallback;
        }
    }

    private static void ensureBootThemeLoaded(Context context) {
        if (bootThemeLoaded || context == null) return;
        bootThemeLoaded = true;
        try {
            android.content.SharedPreferences sp = context.getApplicationContext()
                .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            if (sp.contains(KEY_BOOT_CANVAS_COLOR)) {
                lastCanvasColor = sp.getInt(KEY_BOOT_CANVAS_COLOR, lastCanvasColor);
            }
            if (sp.contains(KEY_BOOT_IS_LIGHT_BG)) {
                lastIsLightBg = sp.getBoolean(KEY_BOOT_IS_LIGHT_BG, lastIsLightBg);
            }
            if (sp.contains(KEY_BOOT_FULLSCREEN)) {
                lastFullscreenEnabled = sp.getBoolean(KEY_BOOT_FULLSCREEN, lastFullscreenEnabled);
            }
        } catch (Throwable ignored) {
        }
    }

    private static void saveBootTheme(Context context) {
        if (context == null) return;
        try {
            context.getApplicationContext()
                .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putInt(KEY_BOOT_CANVAS_COLOR, lastCanvasColor)
                .putBoolean(KEY_BOOT_IS_LIGHT_BG, lastIsLightBg)
                .putBoolean(KEY_BOOT_FULLSCREEN, lastFullscreenEnabled)
                .apply();
        } catch (Throwable ignored) {
        }
    }

    @Override
    public void load() {
        super.load();
        final Activity activity = getActivity();
        if (activity == null) return;
        ensureBootThemeLoaded(activity);
        activity.runOnUiThread(() -> {
            Window window = activity.getWindow();
            if (window == null) return;
            View decor = window.getDecorView();
            ViewCompat.setOnApplyWindowInsetsListener(decor, (v, insets) -> {
                if (bridge != null && bridge.getWebView() != null) {
                    pushNativeSafeInsetsToWebView(activity, bridge.getWebView(), insets);
                }
                return ViewCompat.onApplyWindowInsets(v, insets);
            });
            if (bridge != null && bridge.getWebView() != null) {
                WebView webView = bridge.getWebView();
                webView.setBackgroundColor(lastCanvasColor);
                disableWebViewForceDark(webView);
            }
            applyWindowSystemBars(window, lastFullscreenEnabled, null, null);
        });
    }

    @SuppressWarnings("deprecation")
    private static void disableWebViewForceDark(WebView webView) {
        if (webView == null) return;
        try {
            android.webkit.WebSettings ws = webView.getSettings();
            if (ws == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                ws.setAlgorithmicDarkeningAllowed(false);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ws.setForceDark(android.webkit.WebSettings.FORCE_DARK_OFF);
            }
        } catch (Throwable ignored) {
        }
    }

    private static void pushNativeSafeInsetsToWebView(
        Context context,
        WebView webView,
        WindowInsetsCompat insets
    ) {
        if (context == null || webView == null) return;
        float density = context.getResources().getDisplayMetrics().density;
        if (density <= 0f) density = 1f;

        int topCssPx = 0;
        int bottomCssPx = 0;
        if (lastFullscreenEnabled && insets != null) {
            Insets topInsets = insets.getInsets(
                WindowInsetsCompat.Type.statusBars() | WindowInsetsCompat.Type.displayCutout()
            );
            Insets navInsets = insets.getInsets(WindowInsetsCompat.Type.navigationBars());
            topCssPx = Math.max(0, Math.round(topInsets.top / density));
            bottomCssPx = Math.max(0, Math.round(navInsets.bottom / density));
        }

        final String js =
            "(function(){var r=document.documentElement;if(r){r.style.setProperty('--native-safe-top','" +
            topCssPx +
            "px');r.style.setProperty('--native-safe-bottom','" +
            bottomCssPx +
            "px');}})();";
        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    public static void applyWindowFullscreen(Window window, boolean enabled) {
        boolean targetFullscreen = enabled;
        if (window != null) {
            ensureBootThemeLoaded(window.getContext());
            try {
                android.content.SharedPreferences sp = window.getContext().getApplicationContext()
                    .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                if (sp.contains(KEY_BOOT_FULLSCREEN)) {
                    targetFullscreen = sp.getBoolean(KEY_BOOT_FULLSCREEN, enabled);
                }
            } catch (Throwable ignored) {
            }
        }
        applyWindowSystemBars(window, targetFullscreen, null, null);
    }

    public static void applyWindowSystemBars(
        Window window,
        boolean enabled,
        String bgHex,
        Boolean isLightBg
    ) {
        if (window == null) return;
        ensureBootThemeLoaded(window.getContext());
        boolean themeUpdated = (lastFullscreenEnabled != enabled);
        lastFullscreenEnabled = enabled;
        if (bgHex != null && !bgHex.trim().isEmpty()) {
            lastCanvasColor = parseColorSafe(bgHex, lastCanvasColor);
            themeUpdated = true;
        }
        if (isLightBg != null) {
            lastIsLightBg = isLightBg;
            themeUpdated = true;
        }
        if (themeUpdated) {
            saveBootTheme(window.getContext());
        }

        View decor = window.getDecorView();
        decor.setBackgroundColor(lastCanvasColor);

        // Always keep status bar visible (clock, battery, signal) and allow drawing custom bar colors
        window.clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.setStatusBarContrastEnforced(false);
            window.setNavigationBarContrastEnforced(false);
        }

        if (enabled) {
            // Telegram-style seamless Edge-to-Edge under an always-visible transparent status bar
            WindowCompat.setDecorFitsSystemWindows(window, false);
            window.setStatusBarColor(Color.TRANSPARENT);
            window.setNavigationBarColor(Color.TRANSPARENT);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                WindowManager.LayoutParams lp = window.getAttributes();
                lp.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                window.setAttributes(lp);
            }
        } else {
            // Non-fullscreen: fit below status bar whose background matches exact app canvas color
            WindowCompat.setDecorFitsSystemWindows(window, true);
            window.setStatusBarColor(lastCanvasColor);
            window.setNavigationBarColor(lastCanvasColor);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                WindowManager.LayoutParams lp = window.getAttributes();
                lp.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_DEFAULT;
                window.setAttributes(lp);
            }
        }

        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, decor);
        if (controller != null) {
            controller.show(WindowInsetsCompat.Type.statusBars());
            controller.show(WindowInsetsCompat.Type.navigationBars());
            controller.setAppearanceLightStatusBars(lastIsLightBg);
            controller.setAppearanceLightNavigationBars(lastIsLightBg);
        }

        ViewCompat.requestApplyInsets(decor);
    }

    @PluginMethod
    public void syncSnapshot(PluginCall call) {
        String json = call.getString("json");
        if (json != null && !json.isEmpty()) {
            WidgetStore.saveSnapshot(getContext(), json);
            BaseWidgetProvider.updateAllWidgets(getContext());
        }
        call.resolve();
    }

    @PluginMethod
    public void drainPendingActions(PluginCall call) {
        String actionsJson = WidgetStore.drainPendingActions(getContext());
        JSObject result = new JSObject();
        result.put("actionsJson", actionsJson);
        call.resolve(result);
    }

    @PluginMethod
    public void refreshAllWidgets(PluginCall call) {
        BaseWidgetProvider.updateAllWidgets(getContext());
        call.resolve();
    }

    @PluginMethod
    public void setFullscreen(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", true));
        String bgHex = call.getString("bgHex", null);
        Boolean isLightBg = call.hasOption("isLightBg") ? call.getBoolean("isLightBg") : null;
        Activity activity = getActivity();
        if (activity != null) {
            activity.runOnUiThread(() -> {
                Window w = activity.getWindow();
                applyWindowSystemBars(w, enabled, bgHex, isLightBg);
                if (bridge != null && bridge.getWebView() != null && w != null) {
                    bridge.getWebView().setBackgroundColor(lastCanvasColor);
                    WindowInsetsCompat rootInsets = ViewCompat.getRootWindowInsets(w.getDecorView());
                    pushNativeSafeInsetsToWebView(activity, bridge.getWebView(), rootInsets);
                }
            });
        }
        call.resolve();
    }

    @PluginMethod
    public void syncSystemBars(PluginCall call) {
        boolean fullscreen = Boolean.TRUE.equals(call.getBoolean("fullscreen", lastFullscreenEnabled));
        String bgHex = call.getString("bgHex", null);
        Boolean isLightBg = call.hasOption("isLightBg") ? call.getBoolean("isLightBg") : null;
        Activity activity = getActivity();
        if (activity != null) {
            activity.runOnUiThread(() -> {
                Window w = activity.getWindow();
                applyWindowSystemBars(w, fullscreen, bgHex, isLightBg);
                if (bridge != null && bridge.getWebView() != null && w != null) {
                    bridge.getWebView().setBackgroundColor(lastCanvasColor);
                    WindowInsetsCompat rootInsets = ViewCompat.getRootWindowInsets(w.getDecorView());
                    pushNativeSafeInsetsToWebView(activity, bridge.getWebView(), rootInsets);
                }
            });
        }
        call.resolve();
    }

    @PluginMethod
    public void getActiveAppIcon(PluginCall call) {
        String activeKey = resolveCurrentActiveIconKey(getContext());
        JSObject result = new JSObject();
        result.put("activeIcon", activeKey);
        call.resolve(result);
    }

    @PluginMethod
    public void setAppIcon(PluginCall call) {
        String requestedKey = call.getString("iconKey", DEFAULT_ICON_KEY);
        if (requestedKey == null || !ICON_ALIAS_CLASSES.containsKey(requestedKey)) {
            requestedKey = DEFAULT_ICON_KEY;
        }

        Context ctx = getContext();
        String currentActive = resolveCurrentActiveIconKey(ctx);
        if (requestedKey.equals(currentActive)) {
            JSObject result = new JSObject();
            result.put("changed", false);
            result.put("activeIcon", currentActive);
            call.resolve(result);
            return;
        }

        PackageManager pm = ctx.getPackageManager();
        String targetAlias = ICON_ALIAS_CLASSES.get(requestedKey);
        if (targetAlias == null) {
            call.reject("Invalid app icon key");
            return;
        }

        try {
            // Enable the newly selected alias first so a LAUNCHER activity is always available
            ComponentName targetComponent = aliasComponent(ctx, targetAlias);
            pm.setComponentEnabledSetting(
                targetComponent,
                PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                PackageManager.DONT_KILL_APP
            );

            // Disable all other launcher aliases
            for (Map.Entry<String, String> entry : ICON_ALIAS_CLASSES.entrySet()) {
                if (!entry.getKey().equals(requestedKey)) {
                    ComponentName other = aliasComponent(ctx, entry.getValue());
                    pm.setComponentEnabledSetting(
                        other,
                        PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                        PackageManager.DONT_KILL_APP
                    );
                }
            }

            JSObject result = new JSObject();
            result.put("changed", true);
            result.put("activeIcon", requestedKey);
            call.resolve(result);
        } catch (Exception ex) {
            call.reject("Failed to switch app icon: " + ex.getMessage(), ex);
        }
    }
}
