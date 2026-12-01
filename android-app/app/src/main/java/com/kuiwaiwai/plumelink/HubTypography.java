package com.kuiwaiwai.plumelink;

import android.graphics.Typeface;
import android.widget.TextView;

final class HubTypography {
    static Typeface weight(Typeface face,int weight){return android.os.Build.VERSION.SDK_INT>=28?Typeface.create(face,weight,false):Typeface.create(face,weight>=600?Typeface.BOLD:Typeface.NORMAL);}
    static float fit(TextView view,int width,int height,float maximum){
        if(view.getAutoSizeTextType()!=TextView.AUTO_SIZE_TEXT_TYPE_NONE)
            view.setAutoSizeTextTypeWithDefaults(TextView.AUTO_SIZE_TEXT_TYPE_NONE);
        float scale=view.getResources().getDisplayMetrics().scaledDensity;
        float minimum=12*scale,largest=Math.max(minimum,maximum*scale);
        android.text.TextPaint paint=new android.text.TextPaint(view.getPaint());
        String text=view.getText().toString();
        String[] lines=text.indexOf('\n')<0?null:text.split("\n",-1);
        int low=0,high=(int)Math.ceil(largest-minimum);
        while(low<high){
            int decrement=low+(high-low)/2;
            paint.setTextSize(Math.max(minimum,largest-decrement));
            if((paint.descent()-paint.ascent())*(lines==null?1:lines.length)<=height&&lineWidth(paint,text,lines)<=width)high=decrement;
            else low=decrement+1;
        }
        float size=Math.max(minimum,largest-low);
        if(view.getTextSize()!=size)view.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX,size);
        return lineWidth(view.getPaint(),text,lines);
    }
    private static float lineWidth(android.text.TextPaint paint,String text,String[] lines){
        if(lines==null)return paint.measureText(text);
        float widest=0;
        for(String line:lines)widest=Math.max(widest,paint.measureText(line));
        return widest;
    }
    private HubTypography(){}
}
