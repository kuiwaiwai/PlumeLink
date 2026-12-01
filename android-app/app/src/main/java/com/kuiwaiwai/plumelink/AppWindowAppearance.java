package com.kuiwaiwai.plumelink;

import android.graphics.drawable.ColorDrawable;
import android.os.Build;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;

final class AppWindowAppearance {
    static void prepare(Window window) {
        if (Build.VERSION.SDK_INT >= 30) window.setDecorFitsSystemWindows(false);
        else window.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams attributes = window.getAttributes();
            attributes.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(attributes);
        }
    }

    static void apply(Window window, View root, int canvas, int navigation) {
        if (!(window.getDecorView().getBackground() instanceof ColorDrawable color) || color.getColor() != canvas)
            window.setBackgroundDrawable(new ColorDrawable(canvas));
        if (root != null && (!(root.getBackground() instanceof ColorDrawable color) || color.getColor() != canvas))
            root.setBackgroundColor(canvas);
        int flags = window.getDecorView().getSystemUiVisibility();
        int next = flags & ~(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        if (light(canvas)) next |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (light(navigation)) next |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        if (next != flags) window.getDecorView().setSystemUiVisibility(next);
        if (window.getStatusBarColor() != canvas) window.setStatusBarColor(canvas);
        if (window.getNavigationBarColor() != navigation) window.setNavigationBarColor(navigation);
        if (Build.VERSION.SDK_INT >= 29) {
            window.setStatusBarContrastEnforced(false);
            window.setNavigationBarContrastEnforced(false);
        }
    }

    static void immersive(Window window, boolean navigation, boolean status) {
        if (Build.VERSION.SDK_INT >= 30) {
            android.view.WindowInsetsController bars = window.getInsetsController();
            if (bars == null) return;
            bars.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            if (navigation) bars.hide(android.view.WindowInsets.Type.navigationBars());
            else bars.show(android.view.WindowInsets.Type.navigationBars());
            if (status) bars.hide(android.view.WindowInsets.Type.statusBars());
            else bars.show(android.view.WindowInsets.Type.statusBars());
        } else {
            View decor = window.getDecorView();
            int flags = decor.getSystemUiVisibility();
            flags = navigation ? flags | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION : flags & ~View.SYSTEM_UI_FLAG_HIDE_NAVIGATION;
            flags = status ? flags | View.SYSTEM_UI_FLAG_FULLSCREEN : flags & ~View.SYSTEM_UI_FLAG_FULLSCREEN;
            flags = navigation || status ? flags | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY : flags & ~View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY;
            decor.setSystemUiVisibility(flags);
        }
    }

    private static boolean light(int color) {
        return HubBoardStyle.contrast(color, 0xff111111) > HubBoardStyle.contrast(color, 0xffffffff);
    }
}
