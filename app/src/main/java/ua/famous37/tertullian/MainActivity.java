package ua.famous37.tertullian;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.widget.Toast;
import android.content.res.Configuration;
import android.webkit.JavascriptInterface;
import android.os.Bundle;
import android.os.Build;
import android.graphics.Color;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.widget.FrameLayout;

public final class MainActivity extends Activity {
    private WebView web;
    private FrameLayout root;
    private boolean handlingBack;
    private boolean immersive;
    private volatile boolean english;
    private int safeTop, safeBottom;
    private boolean updateRunning;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        if (Build.VERSION.SDK_INT >= 28) {
            android.view.WindowManager.LayoutParams attrs = getWindow().getAttributes();
            attrs.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                    ? android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(attrs);
        }
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        root = new FrameLayout(this);
        web = new ReaderWebView(this);
        applyTheme((getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES ? "dark" : "light");
        root.addView(web, new FrameLayout.LayoutParams(-1,-1));
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            int left, right, keyboard = 0;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                safeTop = immersive ? 0 : bars.top;
                safeBottom = immersive ? 0 : bars.bottom;
                left = bars.left;
                right = bars.right;
                if (insets.isVisible(WindowInsets.Type.ime())) {
                    keyboard = insets.getInsets(WindowInsets.Type.ime()).bottom;
                    if (keyboard > safeBottom) safeBottom = 0;
                }
            } else {
                left = insets.getSystemWindowInsetLeft();
                right = insets.getSystemWindowInsetRight();
                safeTop = immersive ? 0 : insets.getSystemWindowInsetTop();
                safeBottom = immersive ? 0 : insets.getStableInsetBottom();
                int bottom = insets.getSystemWindowInsetBottom();
                if (bottom > insets.getStableInsetBottom()) { keyboard = bottom; safeBottom = 0; }
            }
            v.setPadding(left, 0, right, keyboard);
            sendInsets();
            return Build.VERSION.SDK_INT >= 30 ? WindowInsets.CONSUMED : insets.consumeSystemWindowInsets();
        });
        setContentView(root);
        root.requestApplyInsets();
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setBlockNetworkLoads(true);
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView v, String url) { sendInsets(); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return true; }
        });
        web.addJavascriptInterface(new ThemeBridge(), "FathersAndroid");
        web.loadUrl("file:///android_asset/index.html");
        if (!BuildConfig.PLAY_DISTRIBUTION) UpdateChecker.schedule(this);
    }
    private final class ReaderWebView extends WebView {
        ReaderWebView(Context context) { super(context); }
        @Override public android.view.ActionMode startActionMode(android.view.ActionMode.Callback callback) {
            return super.startActionMode(wrap(callback));
        }
        @Override public android.view.ActionMode startActionMode(android.view.ActionMode.Callback callback, int type) {
            return super.startActionMode(wrap(callback), type);
        }
        private android.view.ActionMode.Callback wrap(android.view.ActionMode.Callback callback) {
            return callback instanceof SelectionCallback ? callback : new SelectionCallback(callback);
        }
        private final class SelectionCallback extends android.view.ActionMode.Callback2 {
            private final android.view.ActionMode.Callback delegate;
            private boolean pending, destroyed;
            SelectionCallback(android.view.ActionMode.Callback delegate) { this.delegate=delegate; }
            @Override public boolean onCreateActionMode(android.view.ActionMode mode, android.view.Menu menu) { return delegate.onCreateActionMode(mode,menu); }
            @Override public boolean onPrepareActionMode(android.view.ActionMode mode, android.view.Menu menu) { return delegate.onPrepareActionMode(mode,menu); }
            @Override public boolean onActionItemClicked(android.view.ActionMode mode, android.view.MenuItem item) {
                int id=item.getItemId();
                if(id!=android.R.id.copy && id!=android.R.id.shareText) return delegate.onActionItemClicked(mode,item);
                if(pending)return true;
                pending=true;
                String action=id==android.R.id.copy?"copy":"share";
                evaluateJavascript("window.copySelectedPassage ? window.copySelectedPassage('"+action+"') : false", value -> {
                    pending=false;
                    if(destroyed||isFinishing()||isDestroyed())return;
                    if("true".equals(value))mode.finish();
                    else delegate.onActionItemClicked(mode,item);
                });
                return true;
            }
            @Override public void onDestroyActionMode(android.view.ActionMode mode) { destroyed=true;delegate.onDestroyActionMode(mode); }
            @Override public void onGetContentRect(android.view.ActionMode mode, View view, android.graphics.Rect rect) {
                if(delegate instanceof android.view.ActionMode.Callback2)((android.view.ActionMode.Callback2)delegate).onGetContentRect(mode,view,rect);
                else super.onGetContentRect(mode,view,rect);
            }
        }
    }
    private void sendInsets() {
        if (web == null) return;
        float density = getResources().getDisplayMetrics().density;
        web.evaluateJavascript("window.updateSafeInsets && window.updateSafeInsets(" + (safeTop / density) + "," + (safeBottom / density) + ");", null);
    }
    @SuppressWarnings("deprecation")
    private void applyFullscreen(boolean enabled) {
        immersive = enabled;
        View decor = getWindow().getDecorView();
        if (Build.VERSION.SDK_INT >= 30) {
            android.view.WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                if (enabled) controller.hide(WindowInsets.Type.systemBars());
                else controller.show(WindowInsets.Type.systemBars());
            }
        } else {
            int flags = decor.getSystemUiVisibility();
            int mask = View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY;
            decor.setSystemUiVisibility(enabled ? flags | mask : flags & ~mask);
        }
        if (enabled) { safeTop = 0; safeBottom = 0; sendInsets(); }
        root.requestApplyInsets();
    }
    private void applyTheme(String theme) {
        boolean dark = "dark".equals(theme);
        int color = Color.parseColor(dark ? "#241c17" : "sepia".equals(theme) ? "#e9d7b8" : "#f3ead8");
        root.setBackgroundColor(color);
        if (web != null) web.setBackgroundColor(color);
        if (Build.VERSION.SDK_INT >= 29) {
            getWindow().setStatusBarContrastEnforced(false);
            getWindow().setNavigationBarContrastEnforced(false);
        }
        View decor = getWindow().getDecorView();
        int mask = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (Build.VERSION.SDK_INT >= 26) mask |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        int flags = decor.getSystemUiVisibility();
        decor.setSystemUiVisibility(dark ? flags & ~mask : flags | mask);
    }
    public final class ThemeBridge {
        @JavascriptInterface public String getLanguage() {
            return getSharedPreferences("reader_language", MODE_PRIVATE).getString("language", "");
        }
        @JavascriptInterface public void setLanguage(String language) {
            if (!"en".equals(language) && !"uk".equals(language)) return;
            english = "en".equals(language);
            getSharedPreferences("reader_language", MODE_PRIVATE).edit().putString("language", language).apply();
        }
        @JavascriptInterface public boolean updatesEnabled() { return !BuildConfig.PLAY_DISTRIBUTION; }
        @JavascriptInterface public String getUpdateState() { return UpdateChecker.state(MainActivity.this).toString(); }
        @JavascriptInterface public void checkForUpdates() { runOnUiThread(() -> checkUpdates(true)); }
        @JavascriptInterface public void openSource(String source) {
            final String url;
            if ("uk".equals(source)) url = "https://github.com/famous37/tertullian-ua";
            else if ("en".equals(source)) url = "https://www.tertullian.org/anf/index.htm";
            else if ("pdf".equals(source)) url = "https://t.me/orthodox_ukr/82/126";
            else if ("web".equals(source)) url = "https://famous37.github.io/tertullian-ua/reader/";
            else if ("android".equals(source)) url = "https://github.com/famous37/tertullian-android/releases/latest";
            else if ("edition".equals(source)) url = "https://famous37.github.io/tertullian-ua/";
            else return;
            runOnUiThread(() -> {
                try { startActivity(new Intent(Intent.ACTION_VIEW, android.net.Uri.parse(url))); }
                catch (android.content.ActivityNotFoundException ignored) { }
            });
        }
        @JavascriptInterface public void openPrivacyPolicy() {
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                try { startActivity(new Intent(Intent.ACTION_VIEW, android.net.Uri.parse("https://github.com/famous37/tertullian-android/blob/main/PRIVACY.md"))); }
                catch (android.content.ActivityNotFoundException ignored) { Toast.makeText(MainActivity.this, english ? "No browser available" : "Немає браузера", Toast.LENGTH_SHORT).show(); }
            });
        }
        @JavascriptInterface public void openUpdate() {
            if (BuildConfig.PLAY_DISTRIBUTION) return;
            runOnUiThread(() -> {
                String url = UpdateChecker.state(MainActivity.this).optString("url");
                if (!UpdateChecker.validDownload(url)) return;
                try { startActivity(new Intent(Intent.ACTION_VIEW, android.net.Uri.parse(url))); }
                catch (android.content.ActivityNotFoundException ignored) { Toast.makeText(MainActivity.this, english ? "No browser available" : "Немає браузера", Toast.LENGTH_SHORT).show(); }
            });
        }
        @JavascriptInterface public void copy(String text) {
            if (text == null || text.isEmpty()) return;
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                ClipboardManager clipboard = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (clipboard == null) return;
                clipboard.setPrimaryClip(ClipData.newPlainText(english ? "Tertullian" : "Тертуліан", text));
                if (Build.VERSION.SDK_INT < 33) Toast.makeText(MainActivity.this, english ? "Copied" : "Скопійовано", Toast.LENGTH_SHORT).show();
            });
        }
        @JavascriptInterface public void share(String text) {
            if (text == null || text.isEmpty()) return;
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
                startActivity(Intent.createChooser(send, english ? "Share passage" : "Поділитися уривком"));
            });
        }
        @JavascriptInterface public void fullscreen(boolean enabled) { runOnUiThread(() -> applyFullscreen(enabled)); }
        @JavascriptInterface public boolean systemDark() { return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES; }
        @JavascriptInterface public void theme(String theme) {
            if ("light".equals(theme) || "dark".equals(theme) || "sepia".equals(theme))
                runOnUiThread(() -> applyTheme(theme));
        }
    }
    @Override public void onBackPressed() {
        if (web == null) { finish(); return; }
        if (handlingBack) return;
        handlingBack = true;
        web.evaluateJavascript("window.appBack ? window.appBack() : false", result -> {
            handlingBack = false;
            if (!"true".equals(result) && !isFinishing()) finish();
        });
    }
    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && immersive && root != null) applyFullscreen(true);
    }
    private void publishUpdateState() {
        if (web != null && !isDestroyed()) web.evaluateJavascript("window.onUpdateState && window.onUpdateState(" + UpdateChecker.state(this).toString() + ")", null);
    }
    private void checkUpdates(boolean manual) {
        if (BuildConfig.PLAY_DISTRIBUTION || updateRunning) return;
        updateRunning = true;
        new Thread(() -> {
            UpdateChecker.check(getApplicationContext(), manual);
            runOnUiThread(() -> {
                updateRunning = false;
                if (isDestroyed()) return;
                publishUpdateState();
                org.json.JSONObject result = UpdateChecker.state(this);
                if ("available".equals(result.optString("status"))) {
                    android.content.SharedPreferences prefs = getSharedPreferences("update_ui", MODE_PRIVATE);
                    String version = result.optString("version");
                    if (!version.equals(prefs.getString("notified", ""))) {
                        prefs.edit().putString("notified", version).apply();
                        Toast.makeText(this, english ? "Update available: " + version : "Доступне оновлення: " + version, Toast.LENGTH_LONG).show();
                    }
                }
            });
        }, "release-check").start();
    }
    @Override protected void onResume() { super.onResume(); checkUpdates(false); }
    @Override protected void onPause() { web.evaluateJavascript("window.saveReading && window.saveReading()", null); super.onPause(); }
    @Override protected void onDestroy() { if(web!=null) { web.removeJavascriptInterface("FathersAndroid"); web.destroy(); web=null; } super.onDestroy(); }
}
