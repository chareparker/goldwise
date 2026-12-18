package com.goldwise.app;

import android.graphics.Rect;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsetsController;
import android.view.inputmethod.InputMethodManager;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static final String TAG = "SB";
    private final Handler h = new Handler(Looper.getMainLooper());
    private String lastTheme = "";
    private String lastInsetMetrics = "";
    private String lastViewportMetrics = "";
    private boolean keyboardVisible = false;
    // 调试日志开关：仅 debug 包输出。release 包连字符串拼接都跳过，避免无谓开销
    private boolean debugLogs = false;

    private void logd(String msg) {
        if (debugLogs) Log.d(TAG, msg);
    }

    /**
     * 布局/视口指标采集仅用于调试。release 包直接返回，避免每次布局变化、
     * 以及每 1.2s 轮询都跨 JS 桥读取十几个 DOM 矩形（会触发样式/布局重算）
     */
    private void logLayoutMetricsIfDebug(WebView wv) {
        if (!debugLogs) return;
        logNativeLayoutMetrics(wv);
        logViewportMetrics(wv);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // 必须在 super.onCreate() 之前注册：BridgeActivity 会在 super.onCreate() 中
        // 创建 Bridge，晚于此时注册的插件不会被加载（会报 "plugin is not implemented"）
        registerPlugin(VoiceRecognitionPlugin.class);
        registerPlugin(AllFilesAccessPlugin.class);
        super.onCreate(savedInstanceState);
        debugLogs = (getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        logd("onCreate SDK=" + Build.VERSION.SDK_INT + " model=" + Build.MODEL);

        setIconsDark(false);
        disableFitsSystemWindows();

        Window w = getWindow();
        if (w != null) {
            w.clearFlags(android.view.WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS);
            w.addFlags(android.view.WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
            w.setStatusBarColor(0xFF0F172A);
            // 导航栏设为透明，让 WebView 内容延伸到导航栏下方，由 CSS env(safe-area-inset-bottom) 处理间距
            w.setNavigationBarColor(android.graphics.Color.TRANSPARENT);
            logd("StatusBarColor set to 0F172A, NavigationBar transparent");
        }

        int dp = getResources().getConfiguration().smallestScreenWidthDp;
        if (dp < 600) {
            setRequestedOrientation(android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        }

        startPolling();
        // exclusion 在 MIUI 上会导致右边缘触摸被 CANCEL（view_touch_disabled），
        // 且无法解决键盘打开时的返回问题，已移除
        setupKeyboardMonitor();
        registerBackCallback();
        registerOnBackInvoked();
    }

    /**
     * Android 13+ 手势返回走 OnBackInvokedDispatcher（predictive back）。
     * Android 15（targetSdk 35+）系统默认启用 predictive back，但 Capacitor
     * 只监听 OnBackPressedDispatcher。注册本回调可以接管手势返回：
     * 无论键盘是否打开，一次手势直接完成"收起键盘 + 返回"。
     */
    private void registerOnBackInvoked() {
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                () -> {
                    logd("OnBackInvoked fired kb=" + keyboardVisible);
                    if (keyboardVisible) {
                        hideKeyboard();
                    }
                    // 键盘状态不阻断返回，一次手势直接返回
                    getOnBackPressedDispatcher().onBackPressed();
                }
            );
        }
    }

    /**
     * 监听软键盘显示/隐藏状态（基于窗口可视区域变化，不依赖 IME 动画回调，
     * 保证在 MIUI/HyperOS 等 ROM 上可靠）。
     * 用于拦截返回键：键盘打开时第一次返回只收起键盘。
     */
    private void setupKeyboardMonitor() {
        final View root = getWindow().getDecorView().getRootView();
        final float density = getResources().getDisplayMetrics().density;
        root.getViewTreeObserver().addOnGlobalLayoutListener(() -> {
            Rect r = new Rect();
            root.getWindowVisibleDisplayFrame(r);
            int diff = root.getHeight() - (r.bottom - r.top);
            boolean visible = diff > Math.round(150 * density);
            if (visible != keyboardVisible) {
                keyboardVisible = visible;
                logd("keyboard " + (visible ? "SHOW" : "HIDE") + " diff=" + diff);
            }
        });
    }

    /**
     * 注册返回键拦截，优先级高于 Capacitor 的 backButton 处理：
     * - 键盘打开时 → 先收起键盘，然后继续执行返回（一次完成）
     * - 键盘关闭时 → 直接放行给 Capacitor（JS backButton 事件 → 路由逻辑）
     * OnBackPressedDispatcher 逆序调用 callback，本回调后注册所以优先执行。
     */
    private void registerBackCallback() {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (keyboardVisible) {
                    hideKeyboard();
                    logd("back: keyboard open, hide then pass");
                } else {
                    logd("back passed to capacitor");
                }
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
                setEnabled(true);
            }
        });
    }

    private void hideKeyboard() {
        InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
        View v = getCurrentFocus();
        if (imm != null && v != null) {
            imm.hideSoftInputFromWindow(v.getWindowToken(), 0);
        }
    }

    private void disableFitsSystemWindows() {
        View root = findViewById(android.R.id.content);
        if (root instanceof ViewGroup) {
            setFitsRecursive((ViewGroup) root, false);
            logd("fitsSystemWindows disabled on content view tree");
        }
    }

    private void setFitsRecursive(ViewGroup parent, boolean fits) {
        for (int i = 0; i < parent.getChildCount(); i++) {
            View child = parent.getChildAt(i);
            child.setFitsSystemWindows(fits);
            if (child instanceof ViewGroup) {
                setFitsRecursive((ViewGroup) child, fits);
            }
        }
    }

    private void startPolling() {
        h.postDelayed(new Runnable() {
            int attempt = 0;
            @Override
            public void run() {
                attempt++;
                WebView wv = null;
                try { wv = getBridge().getWebView(); } catch (Exception ignored) {}
                if (wv != null) {
                    final WebView webView = wv;
                    logd("WebView at " + attempt);
                    webView.setOnKeyListener((v, keyCode, event) -> {
                        if (keyCode == KeyEvent.KEYCODE_BACK && event.getAction() == KeyEvent.ACTION_UP) {
                            logd("WebView KEYCODE_BACK intercepted");
                            return true;
                        }
                        return false;
                    });
                    webView.getViewTreeObserver().addOnGlobalLayoutListener(new android.view.ViewTreeObserver.OnGlobalLayoutListener() {
                        @Override
                        public void onGlobalLayout() {
                            injectNavBarHeight(webView);
                            logLayoutMetricsIfDebug(webView);
                        }
                    });
                    // 立即注入一次，避免等待首次 layout
                    webView.post(() -> {
                        injectNavBarHeight(webView);
                        logLayoutMetricsIfDebug(webView);
                    });
                    pollLoop(webView);
                } else if (attempt < 60) {
                    h.postDelayed(this, 200);
                }
            }
        }, 300);
    }

    private void pollLoop(WebView wv) {
        h.postDelayed(new Runnable() {
            @Override
            public void run() {
                try {
                    wv.evaluateJavascript(
                        "(function(){return document.body.classList.contains('dark')?'dark':'light'})()",
                        value -> {
                            String t = (value != null && value.contains("dark")) ? "dark" : "light";
                            if (!t.equals(lastTheme)) {
                                lastTheme = t;
                                boolean isDark = "dark".equals(t);
                                setIconsDark(!isDark);
                                logd("theme->" + t + " darkIcons=" + !isDark);
                            }
                        }
                    );
                    logLayoutMetricsIfDebug(wv);
                } catch (Exception ignored) {}
                h.postDelayed(this, 1200);
            }
        }, 500);
    }

    private void setIconsDark(boolean darkIcons) {
        Window w = getWindow();
        if (w == null) return;

        int barColor = darkIcons ? 0xFFF9FAFB : 0xFF0F172A;
        w.clearFlags(android.view.WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS);
        w.addFlags(android.view.WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        w.setStatusBarColor(barColor);
        // 导航栏始终透明，让 WebView 延伸到底部，由 CSS safe-area 处理间距
        w.setNavigationBarColor(android.graphics.Color.TRANSPARENT);

        View decor = w.getDecorView();
        int flags = decor.getSystemUiVisibility();
        int statusMask = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        int navMask = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        if (darkIcons) {
            // 浅色主题：状态栏和导航栏都用浅色背景 → 深色图标
            flags = (flags | statusMask) | navMask;
        } else {
            // 深色主题：状态栏和导航栏都用深色背景 → 浅色图标
            flags = (flags & ~statusMask) & ~navMask;
        }
        decor.setSystemUiVisibility(flags);

        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                int statusAppearance = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS;
                int navAppearance = WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                if (darkIcons) {
                    // 浅色主题：状态栏和导航栏图标都设为深色
                    c.setSystemBarsAppearance(statusAppearance | navAppearance, statusAppearance | navAppearance);
                } else {
                    // 深色主题：状态栏和导航栏图标都设为浅色
                    c.setSystemBarsAppearance(0, statusAppearance | navAppearance);
                }
            }
        }

        logd("icons darkIcons=" + darkIcons + " color=" + Integer.toHexString(barColor) + " vis=" + Integer.toHexString(decor.getSystemUiVisibility()));
    }

    /**
     * 获取真实导航栏高度（像素），注入为 CSS 变量 --nav-bar-height
     * 不依赖 CSS env(safe-area-inset-bottom)，因为 Android WebView 可能不准确
     */
    private void injectNavBarHeight(WebView wv) {
        if (wv == null) return;

        float density = getResources().getDisplayMetrics().density;
        int cssPx = 0;

        if (Build.VERSION.SDK_INT >= 30) {
            // API 30+: 使用 WindowInsets.Type.navigationBars()
            android.view.WindowInsets insets = getWindow().getDecorView().getRootWindowInsets();
            if (insets != null) {
                int rawPx = insets.getInsets(android.view.WindowInsets.Type.navigationBars()).bottom;
                cssPx = Math.round(rawPx / density);
                logd("navBarHeight(API30+): raw=" + rawPx + "px density=" + density + " css=" + cssPx + "px");
            }
        } else if (Build.VERSION.SDK_INT >= 23) {
            // API 23-29: 从系统资源读取导航栏高度
            int resourceId = getResources().getIdentifier("navigation_bar_height", "dimen", "android");
            if (resourceId > 0) {
                int rawPx = getResources().getDimensionPixelSize(resourceId);
                cssPx = Math.round(rawPx / density);
                logd("navBarHeight(API23-29): raw=" + rawPx + "px density=" + density + " css=" + cssPx + "px");
            }
        }

        // 仅当导航栏确实存在（高度 > 0）时才注入，否则保持 CSS 原有 fallback
        if (cssPx > 0) {
            String js = "document.documentElement.style.setProperty('--nav-bar-height','" + cssPx + "px')";
            wv.evaluateJavascript(js, null);
            logd("navBarHeight injected: " + cssPx + "px");
        } else {
            logd("navBarHeight: no navigation bar detected, keeping CSS fallback");
        }
    }

    private void logNativeLayoutMetrics(WebView wv) {
        if (wv == null) return;
        try {
            View decor = getWindow().getDecorView();
            android.view.WindowInsets insets = decor.getRootWindowInsets();

            int navBottom = 0;
            int systemBottom = 0;
            int tappableBottom = 0;
            int gestureBottom = 0;
            if (Build.VERSION.SDK_INT >= 30 && insets != null) {
                navBottom = insets.getInsets(android.view.WindowInsets.Type.navigationBars()).bottom;
                systemBottom = insets.getInsets(android.view.WindowInsets.Type.systemBars()).bottom;
                tappableBottom = insets.getInsets(android.view.WindowInsets.Type.tappableElement()).bottom;
                gestureBottom = insets.getInsets(android.view.WindowInsets.Type.mandatorySystemGestures()).bottom;
            }

            String metrics =
                "native-metrics" +
                " decor=" + decor.getWidth() + "x" + decor.getHeight() +
                " webview=" + wv.getWidth() + "x" + wv.getHeight() +
                " density=" + getResources().getDisplayMetrics().density +
                " navBottom=" + navBottom +
                " systemBottom=" + systemBottom +
                " tappableBottom=" + tappableBottom +
                " gestureBottom=" + gestureBottom;

            if (!metrics.equals(lastInsetMetrics)) {
                lastInsetMetrics = metrics;
                logd(metrics);
            }
        } catch (Exception e) {
            logd("native-metrics error=" + e.getMessage());
        }
    }

    private void logViewportMetrics(WebView wv) {
        if (wv == null) return;
        try {
            wv.evaluateJavascript(
                "(function(){"
                    + "var root=document.documentElement;"
                    + "var app=document.getElementById('app');"
                    + "var mobile=document.querySelector('.mobile-layout');"
                    + "var main=document.querySelector('.main-content');"
                    + "var tab=document.querySelector('.tab-bar');"
                    + "var categoriesPage=document.querySelector('.categories-page');"
                    + "var accountsPage=document.querySelector('.accounts-page');"
                    + "var categoryList=document.querySelector('.category-list');"
                    + "var accountList=document.querySelector('.account-list');"
                    + "var confirm=document.querySelector('.confirm-dialog');"
                    + "var deleteConfirm=document.querySelector('.delete-confirm-modal');"
                    + "var modal=document.querySelector('.modal-content');"
                    + "var picker=document.querySelector('.picker-content');"
                    + "var vv=window.visualViewport;"
                    + "var cssNav=(getComputedStyle(root).getPropertyValue('--nav-bar-height')||'').trim();"
                    + "function rectData(el){"
                    +   "if(!el){return null;}"
                    +   "var r=el.getBoundingClientRect();"
                    +   "return {top:Math.round(r.top),bottom:Math.round(r.bottom),height:Math.round(r.height),scrollHeight:el.scrollHeight||0,clientHeight:el.clientHeight||0};"
                    + "}"
                    + "return JSON.stringify({"
                    + "route:location.hash||location.pathname,"
                    + "innerHeight:window.innerHeight,"
                    + "clientHeight:root?root.clientHeight:0,"
                    + "visualHeight:vv?Math.round(vv.height):0,"
                    + "visualOffsetTop:vv?Math.round(vv.offsetTop):0,"
                    + "cssNav:cssNav,"
                    + "appH:app?Math.round(app.getBoundingClientRect().height):0,"
                    + "mobileH:mobile?Math.round(mobile.getBoundingClientRect().height):0,"
                    + "mainH:main?Math.round(main.getBoundingClientRect().height):0,"
                    + "tabH:tab?Math.round(tab.getBoundingClientRect().height):0,"
                    + "categoriesPage:rectData(categoriesPage),"
                    + "accountsPage:rectData(accountsPage),"
                    + "categoryList:rectData(categoryList),"
                    + "accountList:rectData(accountList),"
                    + "confirm:rectData(confirm),"
                    + "deleteConfirm:rectData(deleteConfirm),"
                    + "modal:rectData(modal),"
                    + "picker:rectData(picker),"
                    + "screenH:window.screen?window.screen.height:0"
                    + "});"
                + "})()",
                value -> {
                    String metrics = "viewport-metrics " + value;
                    if (!metrics.equals(lastViewportMetrics)) {
                        lastViewportMetrics = metrics;
                        logd(metrics);
                    }
                }
            );
        } catch (Exception e) {
            logd("viewport-metrics error=" + e.getMessage());
        }
    }
}
