package com.kuiwaiwai.plumelink;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.view.View;
import org.json.JSONObject;

final class NativeHubImage extends View {
    private final HubImageLayer image=new HubImageLayer(this);
    private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
    private JSONObject data=new JSONObject(),options=new JSONObject();private int ink,muted,background,accent,radius;private boolean border;
    NativeHubImage(Context context){super(context);setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_YES);}
    void update(JSONObject data,HubBoardStyle design){
        this.data=data;options=data.optJSONObject("options");if(options==null)options=new JSONObject();
        String surface=options.optString("surface","filled");
        background=HubBoardStyle.color(options,"backgroundColor",design.toneSurface(data.optString("color")));
        ink=HubBoardStyle.color(options,"textColor",surface.equals("filled")?design.ink:design.canvasInk);muted=HubBoardStyle.color(options,"mutedColor",surface.equals("filled")?design.muted:design.canvasMuted);accent=HubBoardStyle.color(options,"accentColor",design.toneAccent(data.optString("color")));radius=options.optInt("cornerRadius",design.radius);border=design.hasBorder(surface,options);
        android.graphics.drawable.GradientDrawable fill=UiStyle.shape(getContext(),surface.equals("filled")?background:0,radius);
        if(surface.equals("filled")&&!options.has("backgroundColor")&&!design.customSurface&&design.gradient>0){fill.setOrientation(android.graphics.drawable.GradientDrawable.Orientation.TL_BR);fill.setColors(new int[]{background,HubBoardStyle.mix(background,design.canvas,design.gradient)});}
        String family=switch(options.optString("fontFamily","system")){case "rounded"->"sans-serif-rounded";case "serif"->"serif";case "mono"->"monospace";default->"sans-serif";};paint.setTypeface(HubTypography.weight(android.graphics.Typeface.create(family,android.graphics.Typeface.NORMAL),options.optInt("fontWeight",500)));
        setBackground(fill);setContentDescription(data.optString("label"));image.update(options);invalidate();
    }
    @Override protected void onDraw(Canvas canvas){
        super.onDraw(canvas);image.draw(canvas,getWidth(),getHeight());
        paint.setTextSize(UiStyle.dp(getContext(),options.optInt("titleFontSize",12)));paint.setColor(muted);
        if(!image.ready()){
            String message=data.optString(image.failed()?"hint":"secondary");if(!message.isEmpty()){
                android.text.TextPaint text=new android.text.TextPaint(paint);int w=Math.max(1,getWidth()-UiStyle.dp(getContext(),24));android.text.StaticLayout layout=android.text.StaticLayout.Builder.obtain(message,0,message.length(),text,w).setAlignment(android.text.Layout.Alignment.ALIGN_CENTER).setMaxLines(3).setEllipsize(android.text.TextUtils.TruncateAt.END).build();canvas.save();canvas.translate(UiStyle.dp(getContext(),12),(getHeight()-layout.getHeight())/2f);layout.draw(canvas);canvas.restore();
            }
        }
        if(data.optBoolean("showLabel")){
            float inset=UiStyle.dp(getContext(),12),pad=UiStyle.dp(getContext(),7),vertical=UiStyle.dp(getContext(),4),height=paint.getTextSize()*1.4f+vertical*2;
            paint.setColor((background&0x00ffffff)|0xd9000000);canvas.drawRoundRect(inset,inset,getWidth()-inset,inset+height,UiStyle.dp(getContext(),6),UiStyle.dp(getContext(),6),paint);paint.setColor(ink);
            String label=android.text.TextUtils.ellipsize(data.optString("label"),new android.text.TextPaint(paint),Math.max(1,getWidth()-inset*2-pad*2),android.text.TextUtils.TruncateAt.END).toString();canvas.drawText(label,data.optString("align").equals("center")?(getWidth()-paint.measureText(label))/2:inset+pad,inset+(height-paint.descent()-paint.ascent())/2,paint);
        }
        if(border){paint.setColor(accent);paint.setStyle(Paint.Style.STROKE);float stroke=UiStyle.dp(getContext(),1);paint.setStrokeWidth(stroke);canvas.drawRoundRect(stroke/2,stroke/2,getWidth()-stroke/2,getHeight()-stroke/2,UiStyle.dp(getContext(),radius),UiStyle.dp(getContext(),radius),paint);paint.setStyle(Paint.Style.FILL);}
    }
    @Override protected void onAttachedToWindow(){super.onAttachedToWindow();image.attach();}
    @Override public void onInitializeAccessibilityNodeInfo(android.view.accessibility.AccessibilityNodeInfo info){super.onInitializeAccessibilityNodeInfo(info);info.setClassName("android.widget.ImageView");}
    @Override protected void onDetachedFromWindow(){image.detach();super.onDetachedFromWindow();}
    @Override protected void onWindowVisibilityChanged(int visibility){super.onWindowVisibilityChanged(visibility);if(image!=null)image.visibility();}
    @Override protected void onVisibilityChanged(View changed,int visibility){super.onVisibilityChanged(changed,visibility);if(image!=null)image.visibility();}
}
