package com.kuiwaiwai.plumelink;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.widget.FrameLayout;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import java.util.function.Consumer;

final class AppWindowLayout extends FrameLayout {
    private boolean keyboardVisible;
    private Consumer<Boolean> keyboardListener;
    private final Paint navigationInsetPaint = new Paint();
    private boolean navigationRailVisible;

    AppWindowLayout(Context context) {
        super(context);
        setWillNotDraw(false);
        ViewCompat.setOnApplyWindowInsetsListener(this, (view, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets keyboard = insets.getInsets(WindowInsetsCompat.Type.ime());
            boolean visible = insets.isVisible(WindowInsetsCompat.Type.ime());
            if (keyboardVisible != visible) {
                keyboardVisible = visible;
                if (keyboardListener != null) keyboardListener.accept(visible);
            }
            view.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, keyboard.bottom));
            return WindowInsetsCompat.CONSUMED;
        });
    }

    @Override protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        ViewCompat.requestApplyInsets(this);
    }

    boolean keyboardVisible() { return keyboardVisible; }

    void setNavigationRailInset(boolean visible, int color) {
        if (navigationRailVisible == visible && navigationInsetPaint.getColor() == color) return;
        navigationRailVisible = visible;
        navigationInsetPaint.setColor(color);
        invalidate();
    }

    @Override protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        if (navigationRailVisible && getPaddingLeft() > 0) {
            canvas.drawRect(0, getPaddingTop(), getPaddingLeft(),
                    getHeight() - getPaddingBottom(), navigationInsetPaint);
        }
    }

    void setKeyboardListener(Consumer<Boolean> listener) {
        keyboardListener = listener;
        if (listener != null) listener.accept(keyboardVisible);
    }
}
