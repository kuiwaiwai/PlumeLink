package com.kuiwaiwai.plumelink;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;
import android.text.TextUtils;
import org.json.JSONObject;

final class NativeHubReadingField extends ViewGroup {
    final TextView name,value,unit,context;
    final Progress bar;
    boolean unitBefore,compactRow,world,labelAboveValue;float sizeScale=1;int weight=500,alignment=Gravity.START;String vertical="center";
    int clockMaximum,top,numberH,unitW,numberX,barY;
    NativeHubReadingField(Context context){
        super(context);name=text(10);value=text(26);unit=text(10);this.context=text(10);value.setFontFeatureSettings("tnum");bar=new Progress(context);addView(bar);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_YES);
    }
    int dp(float n){return UiStyle.dp(getContext(),n);}
    void configure(JSONObject data,JSONObject options){clockMaximum=options.optInt("valueFontSize",0);sizeScale=data.optString("fontSize").equals("small")?.82f:data.optString("fontSize").equals("large")?1.18f:1;weight=options.optInt("fontWeight",500);alignment=data.optString("align").equals("center")?Gravity.CENTER_HORIZONTAL:Gravity.START;vertical=options.optString("verticalAlign","center");}
    TextView text(float size){TextView v=new TextView(getContext());v.setTextSize(size);v.setIncludeFontPadding(false);v.setMaxLines(1);v.setGravity(Gravity.CENTER_VERTICAL);v.setEllipsize(TextUtils.TruncateAt.END);v.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);addView(v);return v;}
    void update(JSONObject item,int ink,int muted,int accent,Typeface face){
        name.setText(item==null?"":item.optString("label"));value.setText(item==null?"":item.optString("value"));unit.setText(item==null?"":item.optString("unit"));unitBefore=item!=null&&item.optBoolean("unitBefore");
        name.setTextColor(muted);unit.setTextColor(muted);value.setTextColor(ink);value.setTypeface(HubTypography.weight(face,weight));name.setTypeface(face);unit.setTypeface(face);name.setGravity(alignment|Gravity.CENTER_VERTICAL);context.setGravity(alignment|Gravity.CENTER_VERTICAL);
        context.setText(item==null?"":item.optString("secondary"));context.setTextColor(muted);context.setTypeface(face);
        bar.fraction=item==null?Double.NaN:item.optDouble("percent",Double.NaN);bar.color=accent;bar.invalidate();
        setContentDescription(name.getText()+" "+(unitBefore?unit.getText()+" "+value.getText():value.getText()+" "+unit.getText())+" "+context.getText());requestLayout();
    }
    void fit(View v,int w,int h){v.measure(MeasureSpec.makeMeasureSpec(Math.max(0,w),MeasureSpec.EXACTLY),MeasureSpec.makeMeasureSpec(Math.max(0,h),MeasureSpec.EXACTLY));}
    @Override protected void onMeasure(int ws,int hs){
        int w=MeasureSpec.getSize(ws),h=MeasureSpec.getSize(hs);setMeasuredDimension(w,h);
        float scale=getResources().getDisplayMetrics().scaledDensity/getResources().getDisplayMetrics().density;
        if(world){
            int dayWidth=context.length()==0?0:Math.min(w/2,(int)Math.ceil(context.getPaint().measureText(context.getText().toString()))+dp(4));
            int labelH=Math.min(h/3,(int)Math.ceil(name.getTextSize()*1.35f));
            context.setVisibility(dayWidth>0?VISIBLE:GONE);context.setGravity(Gravity.END|Gravity.CENTER_VERTICAL);
            fit(name,w-dayWidth,labelH);fit(context,dayWidth,labelH);
            int gap=Math.min(dp(4),Math.max(0,h-labelH)/6);
            float maximum=clockMaximum>0?clockMaximum:40*sizeScale;
            unitW=unit.length()==0?0:Math.min(w/3,(int)Math.ceil(unit.getPaint().measureText(unit.getText().toString()))+dp(3));
            numberH=Math.min(Math.max(0,h-labelH-gap),(int)Math.ceil(getResources().getDisplayMetrics().scaledDensity*(maximum+4)));
            HubTypography.fit(value,w-unitW,numberH,maximum);
            int digits=Math.min(w-unitW,(int)Math.ceil(value.getPaint().measureText(value.getText().toString()))+dp(1));
            numberX=(alignment==Gravity.CENTER_HORIZONTAL?Math.max(0,(w-digits-unitW)/2):0)+(unitBefore?unitW:0);
            fit(value,digits,numberH);fit(unit,unitW,Math.min(numberH,(int)Math.ceil(unit.getTextSize()*1.35f)));fit(bar,0,0);
            int unused=Math.max(0,h-labelH-gap-numberH);top=vertical.equals("top")?0:vertical.equals("bottom")?unused:unused/2;
            barY=top+labelH+gap;return;
        }
        compactRow=!labelAboveValue&&h<dp(42*scale)&&w>=dp(100);
        if(compactRow){
            int nameWidth=Math.round(w*.48f);top=0;numberH=h;unitW=unit.length()==0?0:Math.min(w/4,(int)Math.ceil(unit.getPaint().measureText(unit.getText().toString()))+dp(4));
            if("—".contentEquals(value.getText())&&context.length()>0){
                unitW=0;
                context.setVisibility(VISIBLE);context.setGravity(Gravity.END|Gravity.CENTER_VERTICAL);
                fit(name,nameWidth,h);fit(context,Math.max(0,w-nameWidth-dp(6)),h);
                fit(value,0,0);fit(unit,0,0);fit(bar,0,0);return;
            }
            context.setVisibility(GONE);
            value.setGravity((unitBefore ? Gravity.START : Gravity.END) | Gravity.CENTER_VERTICAL);
            int numberWidth=Math.max(0,w-nameWidth-unitW-dp(6));
            HubTypography.fit(value,numberWidth,h,22*sizeScale);
            int fitted=Math.min(numberWidth,(int)Math.ceil(value.getPaint().measureText(value.getText().toString()))+dp(1));
            nameWidth=Math.max(0,w-fitted-unitW-dp(6));fit(name,nameWidth,h);
            fit(value,fitted,h);
            fit(unit,unitW,Math.min(h,(int)Math.ceil(unit.getTextSize()*1.3f)));
            fit(context,0,0);fit(bar,0,0);return;
        }
        context.setGravity(alignment|Gravity.CENTER_VERTICAL);
        value.setGravity(Gravity.START|Gravity.CENTER_VERTICAL);
        int labelH=Math.min(h/3,(int)Math.ceil(name.getTextSize()*1.2f)),gap=dp(4),barH=Double.isFinite(bar.fraction)&&bar.fraction>=0&&h>=dp(58*scale)?dp(3):0;
        int contextH=context.length()>0&&h>=dp(80*scale)&&w>=dp(96)?(int)Math.ceil(context.getTextSize()*1.3f):0;context.setVisibility(contextH>0?VISIBLE:GONE);
        numberH=Math.min(Math.max(0,h-labelH-gap-(barH>0?dp(6)+barH:0)-(contextH>0?gap+contextH:0)),(int)Math.ceil(getResources().getDisplayMetrics().scaledDensity*36*sizeScale));
        int clusterH=labelH+gap+numberH+(contextH>0?gap+contextH:0)+(barH>0?dp(6)+barH:0);top=vertical.equals("top")?0:Math.max(0,h-clusterH)/(vertical.equals("bottom")?1:2);
        unitW=unit.getText().length()==0?0:Math.min(w/2,Math.round(unit.getPaint().measureText(unit.getText().toString()))+dp(4));numberX=unitBefore?unitW:0;
        HubTypography.fit(value,w-unitW,numberH,32*sizeScale);int numberWidth=Math.min(w-unitW,(int)Math.ceil(value.getPaint().measureText(value.getText().toString()))+dp(1));numberX=(alignment==Gravity.CENTER_HORIZONTAL?Math.max(0,(w-numberWidth-unitW)/2):0)+(unitBefore?unitW:0);
        if(labelAboveValue){numberX=0;numberWidth=w;value.setGravity(alignment|Gravity.CENTER_VERTICAL);}
        fit(name,w,labelH);fit(value,numberWidth,numberH);fit(unit,unitW,Math.min((int)Math.ceil(unit.getTextSize()*1.3f),numberH));fit(context,w,contextH);fit(bar,w,barH);barY=top+labelH+gap+numberH+(contextH>0?gap+contextH:0)+dp(6);
    }
    @Override protected void onLayout(boolean changed,int l,int t,int r,int b){
        if(world){
            name.layout(0,top,name.getMeasuredWidth(),top+name.getMeasuredHeight());context.layout(getWidth()-context.getMeasuredWidth(),top,getWidth(),top+context.getMeasuredHeight());
            value.layout(numberX,barY,numberX+value.getMeasuredWidth(),barY+numberH);
            int x=unitBefore?numberX-unitW:numberX+value.getMeasuredWidth(),y=barY+Math.min(Math.max(0,numberH-unit.getMeasuredHeight()),Math.max(0,value.getBaseline()-unit.getBaseline()));
            unit.layout(x,y,x+unitW,y+unit.getMeasuredHeight());bar.layout(0,0,0,0);return;
        }
        if(compactRow){int nameWidth=name.getMeasuredWidth(),numberWidth=value.getMeasuredWidth(),start=getWidth()-numberWidth-unitW;name.layout(0,0,nameWidth,getHeight());value.layout(start+(unitBefore?unitW:0),0,start+(unitBefore?unitW:0)+numberWidth,getHeight());int x=unitBefore?start:getWidth()-unitW,y=Math.min(Math.max(0,getHeight()-unit.getMeasuredHeight()),Math.max(0,value.getBaseline()-unit.getBaseline()));unit.layout(x,y,x+unitW,y+unit.getMeasuredHeight());bar.layout(0,0,0,0);context.layout(getWidth()-context.getMeasuredWidth(),0,getWidth(),context.getMeasuredHeight());return;}
        name.layout(0,top,getWidth(),top+name.getMeasuredHeight());int numberY=top+name.getMeasuredHeight()+dp(4);value.layout(numberX,numberY,numberX+value.getMeasuredWidth(),numberY+numberH);
        int x=unitBefore?numberX-unitW:Math.min(getWidth()-unitW,numberX+value.getMeasuredWidth()+dp(3));
        int y=numberY+Math.min(Math.max(0,numberH-unit.getMeasuredHeight()),Math.max(0,value.getBaseline()-unit.getBaseline()));unit.layout(x,y,x+unitW,y+unit.getMeasuredHeight());context.layout(0,numberY+numberH+dp(4),getWidth(),numberY+numberH+dp(4)+context.getMeasuredHeight());bar.layout(0,barY,getWidth(),barY+bar.getMeasuredHeight());
    }
    static final class Progress extends View {
        final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);double fraction=Double.NaN;int color;
        Progress(Context context){super(context);setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);}
        @Override protected void onDraw(Canvas canvas){super.onDraw(canvas);float radius=getHeight()/2f;paint.setColor(color);paint.setAlpha(30);canvas.drawRoundRect(0,0,getWidth(),getHeight(),radius,radius,paint);paint.setAlpha(255);if(Double.isFinite(fraction)&&fraction>=0)canvas.drawRoundRect(0,0,(float)(getWidth()*Math.min(100,fraction)/100),getHeight(),radius,radius,paint);}
    }
}
