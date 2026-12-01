package com.kuiwaiwai.plumelink;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.view.View;
import org.json.JSONArray;
import org.json.JSONObject;

final class NativeHubPlot extends View {
    private int dp(float value){return UiStyle.dp(getContext(),value);}
    final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG),letter=new Paint(Paint.ANTI_ALIAS_FLAG);
    final Path line=new Path(),area=new Path();double[] samples=new double[0];double number=Double.NaN;int stroke=2,fillAlpha=22,hour,minute,second;boolean dial,customSize,segments;boolean percent,grid,ring,ringLabel=true;int ink,muted;Typeface face=Typeface.DEFAULT;int color;float textSize,readingScale=1;int weight=500;String mode="value",value="",unit="";
    NativeHubPlot(Context context){super(context);setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);}
    void update(JSONObject data,int accent,boolean circular){color=accent;readingScale=data.optString("fontSize").equals("small")?.82f:data.optString("fontSize").equals("large")?1.18f:1;textSize=getResources().getDisplayMetrics().scaledDensity*switch(data.optString("fontSize")){case "small"->18;case "large"->26;default->22;};customSize=data.optJSONObject("options")!=null&&data.optJSONObject("options").has("valueFontSize");if(customSize)textSize=data.optJSONObject("options").optInt("valueFontSize")*getResources().getDisplayMetrics().scaledDensity;ring=circular;mode=data.optString("presentation");percent=data.optBoolean("percent");number=data.optDouble("value",Double.NaN);value=data.optString("detail");unit=data.optString("unit");JSONObject options=data.optJSONObject("options");weight=options==null?500:options.optInt("fontWeight",500);segments=mode.equals("bar")&&data.optBoolean("percent")&&options!=null&&options.optString("variant").equals("metric-led");grid=options==null||options.optBoolean("chartGrid",true);dial=options!=null&&options.optString("variant").equals("clock-dial");stroke=options==null?2:options.optInt("chartStroke",2);fillAlpha=options==null?22:Math.round(options.optInt("chartFill",9)*2.55f);hour=data.optInt("clockHour");minute=data.optInt("clockMinute");second=data.optInt("clockSecond");updateHistory(data.optJSONArray("history"));invalidate();}
    void updateReading(double next,String label){
        if(Double.compare(number,next)==0&&value.equals(label))return;
        number=next;value=label;invalidate();
    }
    void updateHistory(JSONArray history){
        int count=history==null?0:Math.min(60,history.length());
        boolean changed=samples.length!=count;
        if(changed)samples=new double[count];
        for(int i=0;i<count;i++){
            double sample=history.optDouble(i,0);
            if(samples[i]!=sample){samples[i]=sample;changed=true;}
        }
        if(changed)invalidate();
    }
    private void hand(Canvas canvas,float x,float y,float length,float angle,int width){paint.setStyle(Paint.Style.STROKE);paint.setStrokeWidth(width);canvas.save();canvas.rotate(angle,x,y);canvas.drawLine(x,y,x,y-length,paint);canvas.restore();}
    @Override protected void onDraw(Canvas canvas){
        super.onDraw(canvas);float width=getWidth(),height=getHeight();paint.setColor(color);paint.setStrokeWidth(dp(2));paint.setStrokeCap(Paint.Cap.ROUND);paint.setStyle(Paint.Style.FILL);
        if(dial){float x=width/2,y=height/2,r=Math.max(1,Math.min(width,height)/2-dp(4));paint.setStyle(Paint.Style.STROKE);paint.setAlpha(55);paint.setStrokeWidth(dp(1));canvas.drawCircle(x,y,r,paint);paint.setAlpha(255);canvas.save();canvas.translate(x,y);for(int i=0;i<12;i++){canvas.drawLine(0,-r*.86f,0,-r*(i%3==0?.72f:.78f),paint);canvas.rotate(30);}canvas.restore();hand(canvas,x,y,r*.5f,(hour%12)*30+minute*.5f,dp(4));hand(canvas,x,y,r*.73f,minute*6+second*.1f,dp(2));paint.setStyle(Paint.Style.FILL);canvas.drawCircle(x,y,dp(3),paint);return;}
        if(ring){float radius=Math.max(1,Math.min(width,height)/2-dp(5)),x=width/2,y=height/2;paint.setStyle(Paint.Style.STROKE);paint.setStrokeWidth(dp(5));paint.setAlpha(35);canvas.drawCircle(x,y,radius,paint);paint.setAlpha(255);if(Double.isFinite(number))canvas.drawArc(x-radius,y-radius,x+radius,y+radius,-90,(float)(360*Math.max(0,Math.min(100,number))/100),false,paint);letter.setColor(ink);letter.setTypeface(HubTypography.weight(face,weight));letter.setTextAlign(Paint.Align.CENTER);if(!ringLabel)return;float size=customSize?Math.min(textSize,radius*.68f):Math.min(radius*.68f,Math.max(textSize,radius*.48f*readingScale));letter.setTextSize(size);while(letter.measureText(value)>radius*1.5f&&size>dp(11))letter.setTextSize(--size);canvas.drawText(value,x,y+(unit.isEmpty()?letter.getTextSize()*.35f:0),letter);if(!unit.isEmpty()){letter.setTextSize(Math.max(dp(11),Math.min(dp(15),radius*.22f)));letter.setColor(muted);canvas.drawText(unit,x,y+Math.max(dp(18),radius*.36f),letter);}return;}
        if(segments){int rows=height>=dp(18)?2:1,count=rows*10,lit=Double.isFinite(number)?(int)Math.floor(Math.max(0,Math.min(100,number))/100*count):0;float gap=dp(3),cw=(width-gap*9)/10,ch=(height-gap*(rows-1))/rows;for(int i=0;i<count;i++){paint.setAlpha(i<lit?255:32);float x=(i%10)*(cw+gap),y=(i/10)*(ch+gap);canvas.drawRoundRect(x,y,x+cw,y+ch,dp(2),dp(2),paint);}paint.setAlpha(255);return;}
        if(mode.equals("bar")||mode.equals("ring")){paint.setAlpha(35);canvas.drawRoundRect(0,height/2-dp(3),width,height/2+dp(3),dp(3),dp(3),paint);paint.setAlpha(255);if(Double.isFinite(number))canvas.drawRoundRect(0,height/2-dp(3),(float)(width*Math.max(0,Math.min(100,number))/100),height/2+dp(3),dp(3),dp(3),paint);return;}
        float top=dp(3),bottom=height-dp(3);if(grid){paint.setAlpha(28);paint.setStrokeWidth(dp(1));for(int i=0;i<3;i++)canvas.drawLine(0,top+(bottom-top)*i/2,width,top+(bottom-top)*i/2,paint);}if(samples.length<2)return;double max=percent?100:1;for(double sample:samples)max=Math.max(max,sample);line.rewind();for(int i=0;i<samples.length;i++){float x=width*i/(samples.length-1),y=(float)(bottom-(bottom-top)*Math.max(0,samples[i])/max);if(i==0)line.moveTo(x,y);else line.lineTo(x,y);}area.set(line);area.lineTo(width,bottom);area.lineTo(0,bottom);area.close();paint.setAlpha(fillAlpha);canvas.drawPath(area,paint);paint.setAlpha(255);paint.setStrokeWidth(dp(stroke));paint.setStyle(Paint.Style.STROKE);canvas.drawPath(line,paint);paint.setStyle(Paint.Style.FILL);
    }
}
