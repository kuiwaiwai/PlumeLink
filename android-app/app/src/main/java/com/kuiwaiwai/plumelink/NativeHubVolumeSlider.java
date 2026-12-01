package com.kuiwaiwai.plumelink;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.os.Bundle;
import android.view.MotionEvent;
import android.view.View;
import android.view.accessibility.AccessibilityNodeInfo;
import org.json.JSONObject;
import java.util.function.BiConsumer;

final class NativeHubVolumeSlider extends View {
    private final BiConsumer<String,Object> action;
    private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
    private final android.graphics.Path outline=new android.graphics.Path();
    private String shown="0%";
    private String actionId="",endpoint="",label="";
    private boolean showValue=true,known;private int maximum=100;
    private int level,reportedLevel,accent,ink,fill,pointer=-1;
    private long gesture;
    boolean vertical;private android.graphics.Typeface face=android.graphics.Typeface.DEFAULT_BOLD;private float fontSize=14;
    void typography(android.graphics.Typeface value,float scale){face=value;fontSize=14*scale;invalidate();}
    @Override public boolean onKeyDown(int key,android.view.KeyEvent event){
        if(key==(vertical?android.view.KeyEvent.KEYCODE_DPAD_UP:android.view.KeyEvent.KEYCODE_DPAD_RIGHT))
            return performAccessibilityAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD,null);
        if(key==(vertical?android.view.KeyEvent.KEYCODE_DPAD_DOWN:android.view.KeyEvent.KEYCODE_DPAD_LEFT))
            return performAccessibilityAction(AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD,null);
        return super.onKeyDown(key,event);
    }
    private int dp(float n){return UiStyle.dp(getContext(),n);}
    NativeHubVolumeSlider(Context context,BiConsumer<String,Object> action){super(context);this.action=action;setFocusable(true);setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_YES);}
    void update(JSONObject data,int accent,int ink,int fill){
        String nextEndpoint=data==null?"":data.optString("detail");
        String nextAction=data==null?"":data.optString("actionId");
        int nextMaximum=data==null?100:Math.max(20,Math.min(100,data.optInt("max",100)));
        boolean nextKnown=data!=null&&data.has("value");
        boolean enabled=nextKnown&&data.optBoolean("enabled")&&!nextAction.isEmpty();
        if(!enabled||!nextEndpoint.equals(endpoint)||maximum!=nextMaximum||!nextAction.equals(actionId))cancel();
        known=nextKnown;
        maximum=nextMaximum;endpoint=nextEndpoint;actionId=nextAction;
        label=data==null?"":data.optString("label");
        showValue=data==null||data.optBoolean("showLabel",true);
        this.accent=accent;this.ink=ink;this.fill=fill;
        reportedLevel=known?Math.max(0,Math.min(100,data.optInt("reportedValue",data.optInt("value")))):0;
        if(pointer<0&&known)level=Math.max(0,Math.min(100,data.optInt("value")));
        shown=known?level+"%":"—";
        setEnabled(enabled);setFocusable(enabled);setAlpha(enabled?1:.4f);setContentDescription(label+" "+shown);invalidate();
    }
    private void emit(String phase){if(!actionId.isEmpty())try{action.accept(actionId,new JSONObject().put("phase",phase).put("gesture",gesture).put("endpoint",endpoint).put("level",level));}catch(Exception ignored){}}
    private void sample(float x,float y){level=Math.round(Math.max(0,Math.min(1,vertical?1-y/Math.max(1,getHeight()):x/Math.max(1,getWidth())))*maximum);shown=level+"%";setContentDescription(label+" "+shown);invalidate();}
    private void cancel(){
        if(pointer<0)return;
        emit("cancel");
        pointer=-1;
        if(getParent()!=null)getParent().requestDisallowInterceptTouchEvent(false);
        level=reportedLevel;
        shown=known?level+"%":"—";
        setContentDescription(label+" "+shown);
        invalidate();
    }
    void orientation(boolean next){if(vertical!=next){cancel();vertical=next;}}
    @Override public boolean onTouchEvent(MotionEvent event){
        if(!isEnabled())return false;int phase=event.getActionMasked();
        if(phase==MotionEvent.ACTION_DOWN){cancel();pointer=event.getPointerId(0);gesture++;sample(event.getX(),event.getY());getParent().requestDisallowInterceptTouchEvent(true);emit("begin");return true;}
        if(pointer<0)return false;int index=event.findPointerIndex(pointer);
        if(index<0||phase==MotionEvent.ACTION_CANCEL||phase==MotionEvent.ACTION_POINTER_DOWN){cancel();return true;}
        if(event.getX(index)<-dp(24)||event.getY(index)<-dp(24)||event.getX(index)>getWidth()+dp(24)||event.getY(index)>getHeight()+dp(24)){cancel();return true;}
        if(phase==MotionEvent.ACTION_MOVE){int before=level;sample(event.getX(index),event.getY(index));if(before!=level)emit("move");return true;}
        if(phase==MotionEvent.ACTION_UP){sample(event.getX(index),event.getY(index));emit("end");pointer=-1;getParent().requestDisallowInterceptTouchEvent(false);performClick();return true;}
        return true;
    }
    @Override public boolean performClick(){super.performClick();return true;}
    @Override protected void onDetachedFromWindow(){cancel();super.onDetachedFromWindow();}
    @Override protected void onSizeChanged(int w,int h,int oldw,int oldh){super.onSizeChanged(w,h,oldw,oldh);if(oldw>0||oldh>0)cancel();float radius=Math.min(dp(24),Math.min(w,h)/2f);outline.reset();outline.addRoundRect(0,0,w,h,radius,radius,android.graphics.Path.Direction.CW);}
    @Override protected void onDraw(Canvas canvas){
        super.onDraw(canvas);float radius=Math.min(dp(24),Math.min(getWidth(),getHeight())/2f);paint.setColor(fill);canvas.drawRoundRect(0,0,getWidth(),getHeight(),radius,radius,paint);
        float fraction=known?Math.min(1,level/(float)maximum):0;
        int save=canvas.save();canvas.clipPath(outline);paint.setColor(accent);if(vertical)canvas.drawRect(0,getHeight()*(1-fraction),getWidth(),getHeight(),paint);else canvas.drawRect(0,0,getWidth()*fraction,getHeight(),paint);canvas.restoreToCount(save);
        if(!showValue)return;
        paint.setTextSize(fontSize*getResources().getDisplayMetrics().scaledDensity);paint.setTypeface(face);paint.setTextAlign(Paint.Align.CENTER);paint.setColor(ink);float baseline=(getHeight()-paint.ascent()-paint.descent())/2f;String value=shown;
        paint.setColor(HubBoardStyle.readable(fill,ink));canvas.drawText(value,getWidth()/2f,baseline,paint);save=canvas.save();if(vertical)canvas.clipRect(0,getHeight()*(1-fraction),getWidth(),getHeight());else canvas.clipRect(0,0,getWidth()*fraction,getHeight());paint.setColor(HubBoardStyle.readable(accent,ink));canvas.drawText(value,getWidth()/2f,baseline,paint);canvas.restoreToCount(save);
    }
    @Override public void onInitializeAccessibilityNodeInfo(AccessibilityNodeInfo info){
        super.onInitializeAccessibilityNodeInfo(info);
        info.setClassName(android.widget.SeekBar.class.getName());
        if(known)info.setRangeInfo(AccessibilityNodeInfo.RangeInfo.obtain(AccessibilityNodeInfo.RangeInfo.RANGE_TYPE_INT,0,maximum,Math.min(maximum,level)));
        if(!isEnabled())return;
        info.addAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_SET_PROGRESS);
        if(level<maximum)info.addAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_SCROLL_FORWARD);
        if(level>0)info.addAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_SCROLL_BACKWARD);
    }
    @Override public boolean performAccessibilityAction(int code,Bundle arguments){
        boolean increase=code==AccessibilityNodeInfo.ACTION_SCROLL_FORWARD,decrease=code==AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD;
        if(!increase&&!decrease&&code!=AccessibilityNodeInfo.AccessibilityAction.ACTION_SET_PROGRESS.getId())return super.performAccessibilityAction(code,arguments);
        if(!isEnabled()||!known)return false;
        int target;
        if(increase){
            if(level>=maximum)return false;
            target=Math.min(maximum,level+5);
        }else if(decrease){
            target=Math.min(maximum,Math.max(0,level-5));
        }else{
            float value=arguments==null?Float.NaN:arguments.getFloat(AccessibilityNodeInfo.ACTION_ARGUMENT_PROGRESS_VALUE,Float.NaN);
            if(!Float.isFinite(value)||value<0||value>maximum)return false;
            target=Math.round(value);
        }
        if(target==level)return false;
        cancel();gesture++;level=target;shown=level+"%";emit("begin");emit("end");setContentDescription(label+" "+shown);invalidate();return true;
    }
}
