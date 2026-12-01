package com.kuiwaiwai.plumelink;

import android.view.GestureDetector;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;

final class HubButtonTouch implements View.OnTouchListener {
    private float downX, downY;
    private boolean cancelled;

    @Override public boolean onTouch(View host, MotionEvent event) {
        return cancelIfDragged(host, event, null);
    }

    boolean cancelIfDragged(View host, MotionEvent event, GestureDetector detector) {
        int phase = event.getActionMasked();
        if (phase == MotionEvent.ACTION_DOWN) {
            downX = event.getRawX();
            downY = event.getRawY();
            cancelled = false;
            return false;
        }
        if (cancelled) return true;
        if (phase != MotionEvent.ACTION_MOVE && phase != MotionEvent.ACTION_UP) return false;

        float dx = event.getRawX() - downX;
        float dy = event.getRawY() - downY;
        int slop = ViewConfiguration.get(host.getContext()).getScaledTouchSlop();
        if (dx * dx + dy * dy <= slop * slop) return false;

        cancelled = true;
        MotionEvent cancel = MotionEvent.obtain(event);
        cancel.setAction(MotionEvent.ACTION_CANCEL);
        try {
            host.onTouchEvent(cancel);
            if (detector != null) detector.onTouchEvent(cancel);
        } finally {
            cancel.recycle();
        }
        return true;
    }
}
