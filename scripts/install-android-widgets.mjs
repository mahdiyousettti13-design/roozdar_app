#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

function parseAndroidDirArg(argv) {
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--android-dir' && argv[i + 1]) {
      return path.resolve(argv[i + 1]);
    }
  }
  return path.join(repoRoot, 'android');
}

const androidDir = parseAndroidDirArg(process.argv.slice(2));
const sourceRoot = path.join(repoRoot, 'android-widgets');
const mainDir = path.join(androidDir, 'app', 'src', 'main');
const manifestPath = path.join(mainDir, 'AndroidManifest.xml');

if (!fs.existsSync(sourceRoot)) {
  console.error('[roozdar-widgets] Missing source folder:', sourceRoot);
  process.exit(1);
}

if (!fs.existsSync(mainDir) || !fs.existsSync(manifestPath)) {
  console.error(
    '[roozdar-widgets] پوشه android/app/src/main پیدا نشد. ابتدا دستور زیر را اجرا کنید:\n  npm i @capacitor/android && npx cap add android'
  );
  process.exit(1);
}

function copyDirRecursive(src, dest, transformText) {
  fs.mkdirSync(dest, {recursive: true});
  for (const entry of fs.readdirSync(src, {withFileTypes: true})) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath, transformText);
    } else if (transformText) {
      const content = fs.readFileSync(srcPath, 'utf8');
      fs.writeFileSync(destPath, transformText(content, srcPath), 'utf8');
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function findMainActivity(javaRoot) {
  if (!fs.existsSync(javaRoot)) return null;
  const stack = [javaRoot];
  while (stack.length > 0) {
    const dir = stack.pop();
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.name === 'MainActivity.java' || entry.name === 'MainActivity.kt') {
        return full;
      }
    }
  }
  return null;
}

function detectAppPackage(mainActivityPath) {
  if (mainActivityPath && fs.existsSync(mainActivityPath)) {
    const src = fs.readFileSync(mainActivityPath, 'utf8');
    const m = src.match(/^\s*package\s+([a-zA-Z0-9_.]+)\s*;?/m);
    if (m && m[1]) return m[1];
  }
  const gradlePath = path.join(androidDir, 'app', 'build.gradle');
  if (fs.existsSync(gradlePath)) {
    const gradle = fs.readFileSync(gradlePath, 'utf8');
    const m = gradle.match(/namespace\s+["']([a-zA-Z0-9_.]+)["']/);
    if (m && m[1]) return m[1];
  }
  return 'ir.roozdar.planner';
}

const javaDest = path.join(mainDir, 'java');
const resDest = path.join(mainDir, 'res');
const mainActivityPath = findMainActivity(javaDest);
const appPackage = detectAppPackage(mainActivityPath);

// 1. Copy native Java widget classes & plugin (updating R import if host namespace differs)
copyDirRecursive(
  path.join(sourceRoot, 'java'),
  javaDest,
  (text) =>
    appPackage === 'ir.roozdar.planner'
      ? text
      : text.replace(/import\s+ir\.roozdar\.planner\.R;/g, `import ${appPackage}.R;`)
);

// 2. Copy Android XML resources (drawables, layouts, strings, appwidget-provider metadata)
copyDirRecursive(path.join(sourceRoot, 'res'), resDest);

// 2b. Copy bundled Persian Ray fonts & native assets (binary copy)
const assetsSrc = path.join(sourceRoot, 'assets');
const assetsDest = path.join(mainDir, 'assets');
if (fs.existsSync(assetsSrc)) {
  copyDirRecursive(assetsSrc, assetsDest);
}

// 3. Idempotently patch AndroidManifest.xml with all 7 separate independent widgets
const START_MARKER = '<!-- ROOZDAR_WIDGETS_START -->';
const END_MARKER = '<!-- ROOZDAR_WIDGETS_END -->';

const MANIFEST_BLOCK = `        ${START_MARKER}
        <!-- 7 Independent Roozdar Home-Screen AppWidgets -->
        <receiver
            android:name="ir.roozdar.planner.widgets.TodayTasksWidgetProvider"
            android:exported="true"
            android:label="@string/widget_label_today">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
                <action android:name="ir.roozdar.planner.widgets.ACTION_TOGGLE_ITEM" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_info_today" />
        </receiver>

        <receiver
            android:name="ir.roozdar.planner.widgets.ChelleWidgetProvider"
            android:exported="true"
            android:label="@string/widget_label_chelle">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
                <action android:name="ir.roozdar.planner.widgets.ACTION_TOGGLE_ITEM" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_info_chelle" />
        </receiver>

        <receiver
            android:name="ir.roozdar.planner.widgets.DailySummaryWidgetProvider"
            android:exported="true"
            android:label="@string/widget_label_summary">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_info_summary" />
        </receiver>

        <receiver
            android:name="ir.roozdar.planner.widgets.SkillsWidgetProvider"
            android:exported="true"
            android:label="@string/widget_label_skills">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_info_skills" />
        </receiver>

        <receiver
            android:name="ir.roozdar.planner.widgets.GoalsWidgetProvider"
            android:exported="true"
            android:label="@string/widget_label_goals">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_info_goals" />
        </receiver>

        <receiver
            android:name="ir.roozdar.planner.widgets.HabitsWidgetProvider"
            android:exported="true"
            android:label="@string/widget_label_habits">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
                <action android:name="ir.roozdar.planner.widgets.ACTION_TRIGGER_HABIT" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_info_habits" />
        </receiver>

        <receiver
            android:name="ir.roozdar.planner.widgets.CountdownsWidgetProvider"
            android:exported="true"
            android:label="@string/widget_label_countdowns">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_info_countdowns" />
        </receiver>

        <service
            android:name="ir.roozdar.planner.widgets.TodayTasksWidgetService"
            android:exported="false"
            android:permission="android.permission.BIND_REMOTEVIEWS" />

        <activity
            android:name="ir.roozdar.planner.widgets.WidgetConfigActivity"
            android:excludeFromRecents="true"
            android:exported="true"
            android:label="@string/widget_config_title"
            android:taskAffinity=""
            android:theme="@android:style/Theme.DeviceDefault.Dialog.NoActionBar">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_CONFIGURE" />
            </intent-filter>
        </activity>
        ${END_MARKER}`;

let manifest = fs.readFileSync(manifestPath, 'utf8');

// 3a. Idempotently add microphone + Android 12-15 notification/exact-alarm permissions
const PERMS_START = '<!-- ROOZDAR_PERMISSIONS_START -->';
const PERMS_END = '<!-- ROOZDAR_PERMISSIONS_END -->';
const permsRegex = new RegExp(
  `[ \\t]*${PERMS_START.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?${PERMS_END.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`,
  'm'
);
const manifestWithoutPerms = manifest.replace(permsRegex, '');
const permLines = [];
if (!manifestWithoutPerms.includes('android.permission.POST_NOTIFICATIONS')) {
  permLines.push('    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />');
}
if (!manifestWithoutPerms.includes('android.permission.SCHEDULE_EXACT_ALARM')) {
  permLines.push('    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />');
}
if (!manifestWithoutPerms.includes('android.permission.RECEIVE_BOOT_COMPLETED')) {
  permLines.push('    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />');
}
if (!manifestWithoutPerms.includes('android.permission.WAKE_LOCK')) {
  permLines.push('    <uses-permission android:name="android.permission.WAKE_LOCK" />');
}
if (!manifestWithoutPerms.includes('android.permission.RECORD_AUDIO')) {
  permLines.push('    <uses-permission android:name="android.permission.RECORD_AUDIO" />');
}
if (!manifestWithoutPerms.includes('android.permission.MODIFY_AUDIO_SETTINGS')) {
  permLines.push('    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />');
}
if (!manifestWithoutPerms.includes('android.hardware.microphone')) {
  permLines.push('    <uses-feature android:name="android.hardware.microphone" android:required="false" />');
}
if (permLines.length > 0) {
  const PERMS_BLOCK = `    ${PERMS_START}\n${permLines.join('\n')}\n    ${PERMS_END}`;
  if (permsRegex.test(manifest)) {
    manifest = manifest.replace(permsRegex, PERMS_BLOCK);
  } else {
    const appOpenIdx = manifest.indexOf('<application');
    if (appOpenIdx !== -1) {
      const beforeApp = manifest.slice(0, appOpenIdx).replace(/[ \t]*$/, '');
      manifest = `${beforeApp}${PERMS_BLOCK}\n    ${manifest.slice(appOpenIdx)}`;
    }
  }
}

// 3b. Idempotently inject all 7 independent AppWidgets + service + config activity + 11 dynamic App Icon aliases
const markerRegex = new RegExp(
  `[ \\t]*${START_MARKER.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?${END_MARKER.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`,
  'm'
);
if (markerRegex.test(manifest)) {
  manifest = manifest.replace(markerRegex, MANIFEST_BLOCK);
} else {
  const closeIdx = manifest.lastIndexOf('</application>');
  if (closeIdx === -1) {
    console.error('[roozdar-widgets] Could not locate </application> in AndroidManifest.xml');
    process.exit(1);
  }
  const before = manifest.slice(0, closeIdx).replace(/[ \t]*$/, '');
  manifest = `${before}${MANIFEST_BLOCK}\n    ${manifest.slice(closeIdx)}`;
}

// 3c. Move MAIN/LAUNCHER filter off MainActivity into 11 switchable <activity-alias> entries
const APP_ICON_DEFS = [
  {key: 'royal_blue', cls: 'AppIconRoyalBlue', enabled: true},
  {key: 'teal', cls: 'AppIconTeal', enabled: false},
  {key: 'emerald', cls: 'AppIconEmerald', enabled: false},
  {key: 'coral', cls: 'AppIconCoral', enabled: false},
  {key: 'amber', cls: 'AppIconAmber', enabled: false},
  {key: 'flame', cls: 'AppIconFlame', enabled: false},
  {key: 'violet', cls: 'AppIconViolet', enabled: false},
  {key: 'magenta', cls: 'AppIconMagenta', enabled: false},
  {key: 'crimson', cls: 'AppIconCrimson', enabled: false},
  {key: 'gold', cls: 'AppIconGold', enabled: false},
];

let targetMainActivity = '.MainActivity';
manifest = manifest.replace(
  /<activity\b[^>]*android:name="([^"]*MainActivity)"[^>]*>([\s\S]*?)<\/activity>/m,
  (fullMatch, activityName, innerXml) => {
    targetMainActivity = activityName || '.MainActivity';
    const cleanedInner = innerXml.replace(
      /[ \t]*<intent-filter\b[^>]*>[\s\S]*?android\.intent\.action\.MAIN[\s\S]*?android\.intent\.category\.LAUNCHER[\s\S]*?<\/intent-filter>\s*/m,
      '\n        '
    );
    return fullMatch.replace(innerXml, cleanedInner);
  }
);

const ICONS_START = '<!-- ROOZDAR_APP_ICONS_START -->';
const ICONS_END = '<!-- ROOZDAR_APP_ICONS_END -->';
const ICONS_BLOCK = `        ${ICONS_START}
        <!-- 11 Switchable Roozdar Launcher Icons (Shop Cosmetics) -->
${APP_ICON_DEFS.map(
  (item) => `        <activity-alias
            android:name="${appPackage}.${item.cls}"
            android:enabled="${item.enabled ? 'true' : 'false'}"
            android:exported="true"
            android:icon="@mipmap/app_icon_${item.key}"
            android:roundIcon="@mipmap/app_icon_${item.key}"
            android:label="@string/app_name"
            android:targetActivity="${targetMainActivity}">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity-alias>`
).join('\n\n')}
        ${ICONS_END}`;

const iconsRegex = new RegExp(
  `[ \\t]*${ICONS_START.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?${ICONS_END.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`,
  'm'
);
if (iconsRegex.test(manifest)) {
  manifest = manifest.replace(iconsRegex, ICONS_BLOCK);
} else {
  const closeIdx = manifest.lastIndexOf('</application>');
  if (closeIdx === -1) {
    console.error('[roozdar-widgets] Could not locate </application> in AndroidManifest.xml');
    process.exit(1);
  }
  const before = manifest.slice(0, closeIdx).replace(/[ \t]*$/, '');
  manifest = `${before}\n\n${ICONS_BLOCK}\n    ${manifest.slice(closeIdx)}`;
}

fs.writeFileSync(manifestPath, manifest, 'utf8');

// 4. Idempotently register RoozdarWidgetsPlugin and enable notch fullscreen in MainActivity (.java or .kt)
if (mainActivityPath) {
  let code = fs.readFileSync(mainActivityPath, 'utf8');
  let changed = false;

  if (!code.includes('RoozdarWidgetsPlugin')) {
    if (mainActivityPath.endsWith('.java')) {
      const importsToAdd = [];
      if (!code.includes('import android.os.Bundle;')) {
        importsToAdd.push('import android.os.Bundle;');
      }
      importsToAdd.push('import ir.roozdar.planner.widgets.RoozdarWidgetsPlugin;');
      code = code.replace(
        /(package\s+[a-zA-Z0-9_.]+;\s*)/,
        `$1\n${importsToAdd.join('\n')}\n`
      );

      if (/super\.onCreate\s*\(\s*savedInstanceState\s*\)\s*;/.test(code)) {
        code = code.replace(
          /([ \t]*)super\.onCreate\s*\(\s*savedInstanceState\s*\)\s*;/,
          '$1registerPlugin(RoozdarWidgetsPlugin.class);\n$1super.onCreate(savedInstanceState);'
        );
      } else {
        code = code.replace(
          /(class\s+MainActivity\s+extends\s+BridgeActivity\s*\{)/,
          `$1\n    @Override\n    public void onCreate(Bundle savedInstanceState) {\n        registerPlugin(RoozdarWidgetsPlugin.class);\n        super.onCreate(savedInstanceState);\n    }\n`
        );
      }
      changed = true;
    } else if (mainActivityPath.endsWith('.kt')) {
      const importsToAdd = [];
      if (!code.includes('import android.os.Bundle')) {
        importsToAdd.push('import android.os.Bundle');
      }
      importsToAdd.push('import ir.roozdar.planner.widgets.RoozdarWidgetsPlugin');
      code = code.replace(
        /(package\s+[a-zA-Z0-9_.]+\s*)/,
        `$1\n${importsToAdd.join('\n')}\n`
      );

      if (/super\.onCreate\s*\(\s*savedInstanceState\s*\)/.test(code)) {
        code = code.replace(
          /([ \t]*)super\.onCreate\s*\(\s*savedInstanceState\s*\)/,
          '$1registerPlugin(RoozdarWidgetsPlugin::class.java)\n$1super.onCreate(savedInstanceState)'
        );
      } else {
        code = code.replace(
          /(class\s+MainActivity\s*:\s*BridgeActivity\(\)\s*\{?)/,
          (match) =>
            match.endsWith('{')
              ? `${match}\n    override fun onCreate(savedInstanceState: Bundle?) {\n        registerPlugin(RoozdarWidgetsPlugin::class.java)\n        super.onCreate(savedInstanceState)\n    }\n`
              : `${match} {\n    override fun onCreate(savedInstanceState: Bundle?) {\n        registerPlugin(RoozdarWidgetsPlugin::class.java)\n        super.onCreate(savedInstanceState)\n    }\n}`
        );
      }
      changed = true;
    }
  }

  if (!code.includes('applyWindowFullscreen')) {
    if (mainActivityPath.endsWith('.java') && /super\.onCreate\s*\(\s*savedInstanceState\s*\)\s*;/.test(code)) {
      code = code.replace(
        /([ \t]*)super\.onCreate\s*\(\s*savedInstanceState\s*\)\s*;/,
        '$1super.onCreate(savedInstanceState);\n$1RoozdarWidgetsPlugin.applyWindowFullscreen(getWindow(), true);'
      );
      changed = true;
    } else if (mainActivityPath.endsWith('.kt') && /super\.onCreate\s*\(\s*savedInstanceState\s*\)/.test(code)) {
      code = code.replace(
        /([ \t]*)super\.onCreate\s*\(\s*savedInstanceState\s*\)/,
        '$1super.onCreate(savedInstanceState)\n$1RoozdarWidgetsPlugin.applyWindowFullscreen(window, true)'
      );
      changed = true;
    }
  }

  if (changed) {
    fs.writeFileSync(mainActivityPath, code, 'utf8');
  }
} else {
  console.warn(
    '[roozdar-widgets] هشدار: فایل MainActivity پیدا نشد؛ پلاگین RoozdarWidgetsPlugin را دستی ثبت کنید.'
  );
}

console.log(
  `[roozdar-widgets] 7 independent Android home-screen widgets installed cleanly into ${androidDir} (package: ${appPackage}).`
);
