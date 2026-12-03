package com.kuiwaiwai.plumelink;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.Rect;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;
import android.widget.ImageView;
import org.json.JSONObject;
import java.util.HashMap;
import java.util.function.BiConsumer;

abstract class NativeHubPanel extends ViewGroup {
    final BiConsumer<String,Object> action;
    JSONObject data=new JSONObject(),options=new JSONObject();HubBoardStyle design;
    int ink,muted,accent,fill,inset,radius;String kind="",variant="",signature="",backgroundKey="";
    Typeface face=Typeface.DEFAULT;final ImageView titleIcon;final NativeIcon.Cache titleGlyph=new NativeIcon.Cache();
    private final HashMap<View,Rect> boxes=new HashMap<>();
    NativeHubPanel(Context context,BiConsumer<String,Object> action){super(context);this.action=action;setClipToOutline(true);titleIcon=new ImageView(context);titleIcon.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);addView(titleIcon);}
    int dp(float n){return UiStyle.dp(getContext(),n);}
    TextView text(float size){TextView v=new TextView(getContext());v.setTextSize(size);v.setIncludeFontPadding(false);v.setEllipsize(TextUtils.TruncateAt.END);v.setMaxLines(1);v.setGravity(Gravity.CENTER_VERTICAL);v.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);addView(v);return v;}
    void copy(TextView v,String text,int color,int weight){if(!TextUtils.equals(v.getText(),text))v.setText(text);v.setTextColor(color);v.setTypeface(HubTypography.weight(face,weight));}
    int headingHeight(TextView text,int minimum){
        android.graphics.Paint.FontMetrics font=text.getPaint().getFontMetrics();
        return Math.max(minimum,(int)Math.ceil(font.bottom-font.top));
    }
    int resolvedInset(int width,int height){float density=getResources().getDisplayMetrics().density;HubTileMetrics metrics=new HubTileMetrics(width/density,height/density,data.optString("fontSize"),variant,getResources().getConfiguration().fontScale);return dp(options.optInt("padding",Math.round(Math.max(4,Math.min(24,metrics.inset+design.insetOffset)))));}
    void heading(TextView text,int x,int y,int width,int height){
        int safe=y<dp(radius*.5f)?Math.max(0,dp(radius*.6f)-x):0;x+=safe;width=Math.max(0,width-safe*2);
        boolean icon=height>0&&options.optBoolean("showIcon",true),label=data.optBoolean("showLabel",true)||kind.equals("clock")&&!options.optString("clockCaption").isEmpty();int size=icon?Math.min(dp(16),height):0,gap=icon&&label?dp(6):0;
        int textWidth=label?Math.min(Math.max(0,width-size-gap),(int)Math.ceil(text.getPaint().measureText(text.getText().toString()))+dp(1)):0;
        boolean center=data.optString("align").equals("center");int start=x+(center?Math.max(0,(width-size-gap-textWidth)/2):0);
        place(titleIcon,start,y+(height-size)/2,size,size);titleIcon.setImageDrawable(icon?titleGlyph.get(data.optString("icon"),accent,size):null);place(text,start+size+gap,y,center?textWidth:Math.max(0,width-size-gap),label?height:0);
    }
    void place(View child,int x,int y,int w,int h){
        if(w<=0||h<=0){
            Rect previous=boxes.get(child);
            if(previous!=null)previous.setEmpty();
            return;
        }
        Rect box=boxes.get(child);
        if(box==null){box=new Rect();boxes.put(child,box);}
        box.set(x,y,x+w,y+h);
        if(child.getVisibility()!=VISIBLE)child.setVisibility(VISIBLE);
        child.measure(MeasureSpec.makeMeasureSpec(w,MeasureSpec.EXACTLY),MeasureSpec.makeMeasureSpec(h,MeasureSpec.EXACTLY));
    }
    @Override protected final void onMeasure(int width,int height){
        for(Rect box:boxes.values())box.setEmpty();
        measureContent(width,height);
        for(int i=0;i<getChildCount();i++){
            View child=getChildAt(i);Rect box=boxes.get(child);
            if((box==null||box.isEmpty())&&child.getVisibility()!=GONE)child.setVisibility(GONE);
        }
    }
    abstract void measureContent(int width,int height);
    void fit(TextView view,int max){int target=Math.max(13,Math.min(96,max));view.setAutoSizeTextTypeUniformWithConfiguration(12,target,1,android.util.TypedValue.COMPLEX_UNIT_SP);}
    View key(JSONObject child,boolean primary){
        android.widget.LinearLayout v=new android.widget.LinearLayout(getContext());v.setOrientation(android.widget.LinearLayout.VERTICAL);v.setGravity(Gravity.CENTER);v.setMinimumHeight(dp(48));v.setMinimumWidth(dp(48));v.setFocusable(true);
        ImageView glyph=new ImageView(getContext());glyph.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);v.addView(glyph,new android.widget.LinearLayout.LayoutParams(dp(22),dp(22)));TextView caption=new TextView(getContext());caption.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);caption.setIncludeFontPadding(false);caption.setTextSize(11);caption.setGravity(Gravity.CENTER);caption.setMaxLines(1);caption.setEllipsize(TextUtils.TruncateAt.END);android.widget.LinearLayout.LayoutParams cp=new android.widget.LinearLayout.LayoutParams(-1,-2);cp.topMargin=dp(6);v.addView(caption,cp);updateKey(v,child,primary);return v;
    }
    void updateKey(View view,JSONObject child,boolean primary){
        android.widget.LinearLayout v=(android.widget.LinearLayout)view;KeyBinding binding=v.getTag() instanceof KeyBinding saved?saved:new KeyBinding();boolean enabled=child.optBoolean("enabled",true),hold=child.optBoolean("guarded");
        String actionId=child.optString("actionId");
        if(binding.child!=null&&(!binding.actionId.equals(actionId)||hold!=binding.hold||enabled!=v.isEnabled())){
            long now=android.os.SystemClock.uptimeMillis();
            android.view.MotionEvent cancel=android.view.MotionEvent.obtain(now,now,android.view.MotionEvent.ACTION_CANCEL,0,0,0);
            try{v.dispatchTouchEvent(cancel);}finally{cancel.recycle();}
            v.cancelPendingInputEvents();v.setPressed(false);binding.detector=null;binding.touchAction=null;binding.keyAction=null;
        }
        binding.child=child;binding.actionId=actionId;binding.hold=hold;v.setTag(binding);v.setFocusable(enabled);int color=primary?HubBoardStyle.readable(accent,ink):ink;
        ((ImageView)v.getChildAt(0)).setImageDrawable(binding.icon.get(child.optString("icon"),color,dp(24)));TextView text=(TextView)v.getChildAt(1);text.setText(child.optString("label"));text.setTextColor(color);text.setTypeface(face);text.setVisibility(options.optBoolean("showKeyLabels",true)?VISIBLE:GONE);
        String keyStyle=fill+":"+accent+":"+primary+":"+hold+":"+options.optString("buttonShape");if(!keyStyle.equals(binding.style)){binding.style=keyStyle;GradientDrawable shape=UiStyle.shape(getContext(),primary?accent:HubBoardStyle.mix(fill,accent,.065f),options.optString("buttonShape").equals("square")?4:options.optString("buttonShape").equals("pill")?32:14);if(hold)shape.setStroke(dp(1),accent);v.setBackground(new RippleDrawable(ColorStateList.valueOf(HubBoardStyle.mix(fill,accent,.3f)),shape,null));}v.setAlpha(enabled?1:.38f);v.setEnabled(enabled);v.setContentDescription(child.optString("label")+" "+child.optString("detail"));
        boolean row=variant.endsWith("-list")||variant.equals("text-checklist");v.setOrientation(row?android.widget.LinearLayout.HORIZONTAL:android.widget.LinearLayout.VERTICAL);v.setGravity(row?Gravity.CENTER_VERTICAL:Gravity.CENTER);v.setPadding(dp(row?10:4),dp(4),dp(4),dp(4));android.widget.LinearLayout.LayoutParams cp=(android.widget.LinearLayout.LayoutParams)text.getLayoutParams();cp.width=row?0:-1;cp.weight=row?1:0;cp.leftMargin=dp(row?10:0);cp.topMargin=dp(row?0:6);text.setLayoutParams(cp);text.setGravity(row?Gravity.START|Gravity.CENTER_VERTICAL:Gravity.CENTER);text.setMaxLines(row?2:1);
        if(v.getChildCount()<3){TextView hint=new TextView(getContext());hint.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);hint.setTextSize(9);hint.setIncludeFontPadding(false);hint.setGravity(Gravity.CENTER);hint.setMaxLines(1);hint.setEllipsize(TextUtils.TruncateAt.END);android.widget.LinearLayout.LayoutParams hp=new android.widget.LinearLayout.LayoutParams(-1,-2);hp.topMargin=dp(3);v.addView(hint,hp);}
        TextView hint=(TextView)v.getChildAt(2);hint.setText(child.optString("detail"));hint.setTextColor(muted);hint.setVisibility(!row&&(hold||options.optBoolean("showKeyShortcuts"))&&!child.optString("detail").isEmpty()?VISIBLE:GONE);v.setOnTouchListener(null);
        v.setOnClickListener(enabled&&!hold?w->action.accept(child.optString("actionId"),null):null);
        v.setOnLongClickListener(enabled&&hold?w->{
            if(w.getParent()!=null)w.getParent().requestDisallowInterceptTouchEvent(true);
            action.accept(child.optString("actionId"),null);return true;
        }:null);
        v.setClickable(enabled&&!hold);v.setLongClickable(enabled&&hold);
        if(kind.equals("media")&&child.optString("id").endsWith("-1")&&options.optString("mediaActivation").equals("double")&&enabled){
            v.setOnClickListener(null);String session=data.optJSONObject("media")==null?"":data.optJSONObject("media").optString("session");
            if(binding.detector==null||!session.equals(binding.session)){
                binding.session=session;
                binding.detector=new android.view.GestureDetector(getContext(),new android.view.GestureDetector.SimpleOnGestureListener(){
                    @Override public boolean onDown(android.view.MotionEvent event){return true;}
                    @Override public boolean onDoubleTapEvent(android.view.MotionEvent event){
                        if(event.getActionMasked()==android.view.MotionEvent.ACTION_UP
                                &&event.getEventTime()-event.getDownTime()<android.view.ViewConfiguration.getLongPressTimeout()){
                            action.accept(binding.actionId,null);
                            v.performClick();
                        }
                        return true;
                    }
                });
            }
        }else binding.detector=null;
        v.setOnTouchListener((host,event)->{
            int phase=event.getActionMasked();
            if(phase==android.view.MotionEvent.ACTION_DOWN){
                binding.touchAction=binding.actionId;
            }else if(phase!=android.view.MotionEvent.ACTION_CANCEL&&!binding.actionId.equals(binding.touchAction))return true;
            if(binding.touch.cancelIfDragged(host,event,binding.detector))return true;
            if(phase==android.view.MotionEvent.ACTION_UP||phase==android.view.MotionEvent.ACTION_CANCEL)binding.touchAction=null;
            if(binding.detector==null)return false;
            binding.detector.onTouchEvent(event);
            return true;
        });
        v.setAccessibilityDelegate(new View.AccessibilityDelegate(){@Override public void onInitializeAccessibilityNodeInfo(View host,android.view.accessibility.AccessibilityNodeInfo info){super.onInitializeAccessibilityNodeInfo(host,info);info.setClassName(kind.equals("text")?android.widget.CheckBox.class.getName():android.widget.Button.class.getName());if(kind.equals("text")){info.setCheckable(true);info.setChecked(binding.child.optBoolean("selected"));}}@Override public boolean performAccessibilityAction(View host,int actionCode,android.os.Bundle args){if(actionCode==android.view.accessibility.AccessibilityNodeInfo.ACTION_CLICK&&host.isEnabled()&&binding.detector!=null){action.accept(binding.child.optString("actionId"),null);return true;}return super.performAccessibilityAction(host,actionCode,args);}});v.setSelected(child.optBoolean("selected"));v.setOnKeyListener((host,code,event)->{
            if(code!=android.view.KeyEvent.KEYCODE_ENTER&&code!=android.view.KeyEvent.KEYCODE_DPAD_CENTER&&code!=android.view.KeyEvent.KEYCODE_SPACE)return false;
            if(event.getAction()==android.view.KeyEvent.ACTION_DOWN&&event.getRepeatCount()==0)binding.keyAction=binding.actionId;
            if(!binding.actionId.equals(binding.keyAction)||event.isCanceled())return true;
            if(event.getAction()==android.view.KeyEvent.ACTION_UP){
                binding.keyAction=null;
                if(binding.detector!=null&&host.isEnabled())action.accept(binding.actionId,null);
            }
            return binding.detector!=null;
        });
    }
    void update(JSONObject value,HubBoardStyle board){
        String next=board.signature+":"+value;if(next.equals(signature))return;signature=next;
        bindValue(value,board);
    }
    final void bindValue(JSONObject value,HubBoardStyle board){
        data=value;design=board;options=value.optJSONObject("options");if(options==null)options=new JSONObject();kind=value.optString("status");variant=options.optString("variant");boolean bare=options.optString("surface","filled").equals("bare");
        fill=HubBoardStyle.color(options,"backgroundColor",board.toneSurface(value.optString("color")));ink=HubBoardStyle.color(options,"textColor",!options.optString("surface","filled").equals("filled")?board.canvasInk:board.ink);muted=HubBoardStyle.color(options,"mutedColor",!options.optString("surface","filled").equals("filled")?board.canvasMuted:board.muted);accent=HubBoardStyle.color(options,"accentColor",board.toneAccent(value.optString("color")));inset=dp(options.optInt("padding",12));radius=options.optInt("cornerRadius",board.radius);
        String family=switch(options.optString("fontFamily",board.fontFamily)){case "serif"->"serif";case "mono"->"monospace";case "rounded"->"sans-serif-rounded";default->"sans-serif";};face=Typeface.create(family,Typeface.NORMAL);
        String surface=options.optString("surface","filled");
        String nextBackground=board.signature+":"+surface+":"+fill+":"+accent+":"+radius+":"+options.has("backgroundColor")+":"+board.hasBorder(surface,options);
        if(!nextBackground.equals(backgroundKey)){
            backgroundKey=nextBackground;
            GradientDrawable background=UiStyle.shape(getContext(),bare||options.optString("surface","filled").equals("outline")?0:fill,radius);if(board.hasBorder(surface,options))background.setStroke(dp(1),accent);if(options.optString("surface","filled").equals("filled")&&!options.has("backgroundColor")&&!board.customSurface&&board.gradient>0){background.setOrientation(GradientDrawable.Orientation.TL_BR);background.setColors(new int[]{fill,HubBoardStyle.mix(fill,board.canvas,board.gradient)});}setBackground(background);
        }
        setContentDescription(value.optString("accessibilityLabel"));bind();requestLayout();invalidate();
    }
    void mediaKeyStyle(View view,boolean primary){KeyBinding binding=(KeyBinding)view.getTag();String shape=options.optString("buttonShape");String style=fill+":"+accent+":"+primary+":"+shape;if(!style.equals(binding.mediaStyle)){binding.mediaStyle=style;view.setBackground(new RippleDrawable(ColorStateList.valueOf(HubBoardStyle.mix(fill,accent,.25f)),UiStyle.shape(getContext(),primary?accent:0,shape.equals("square")?4:shape.equals("pill")?24:14),null));}}
    private static final class KeyBinding{JSONObject child;String actionId="",touchAction,keyAction;boolean hold;final HubButtonTouch touch=new HubButtonTouch();final NativeIcon.Cache icon=new NativeIcon.Cache();String style="",mediaStyle="",session="";android.view.GestureDetector detector;}
    abstract void bind();
    @Override protected void onLayout(boolean changed,int l,int t,int r,int b){for(var e:boxes.entrySet()){Rect rect=e.getValue();if(!rect.isEmpty())e.getKey().layout(rect.left,rect.top,rect.right,rect.bottom);}}
}
