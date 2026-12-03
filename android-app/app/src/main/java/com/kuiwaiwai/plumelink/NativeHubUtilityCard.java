package com.kuiwaiwai.plumelink;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.view.View;
import android.view.Gravity;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.function.BiConsumer;

final class NativeHubUtilityCard extends NativeHubPanel {
    final TextView title,primary,unit,caption,month,eyebrow;
    final MonthGrid calendar;
    final ArrayList<View> buttons=new ArrayList<>();
    String keyIds="";
    NativeHubUtilityCard(Context context,BiConsumer<String,Object> action){
        super(context,action);title=text(12);primary=text(56);unit=text(12);caption=text(11);month=text(16);eyebrow=text(11);
        caption.setMaxLines(4);calendar=new MonthGrid(context);addView(calendar);
    }
    @Override void bind(){
        copy(title,data.optString("label"),muted,600);title.setTextSize(options.optInt("titleFontSize",12));
        copy(primary,data.optString("detail"),ink,options.optInt("fontWeight",500));
        copy(unit,data.optString("unit"),muted,400);copy(caption,data.optString("secondary"),muted,400);
        copy(eyebrow,data.optString("hint"),muted,400);
        int gravity=Gravity.CENTER_VERTICAL|(data.optString("align").equals("center")?Gravity.CENTER_HORIZONTAL:Gravity.START);caption.setGravity(gravity);eyebrow.setGravity(gravity);month.setGravity(gravity);
        JSONObject reading=data.optJSONObject("calendar");calendar.reading=reading;calendar.invalidate();
        copy(month,reading==null?"":reading.optString("month"),ink,600);
        if(kind.equals("calendar"))copy(primary,reading==null?"":reading.optString("todayDay"),accent,options.optInt("fontWeight",500));
        JSONArray children=data.optJSONArray("children");if(children==null)children=new JSONArray();
        StringBuilder signature=new StringBuilder();for(int i=0;i<children.length();i++)signature.append(children.optJSONObject(i).optString("id")).append(':');
        if(!signature.toString().equals(keyIds)){for(View button:buttons)removeView(button);buttons.clear();keyIds=signature.toString();for(int i=0;i<children.length();i++){View button=key(children.optJSONObject(i),kind.equals("dpad")&&i==2);buttons.add(button);addView(button);}}
        for(int i=0;i<buttons.size();i++){
            JSONObject child=children.optJSONObject(i);View button=buttons.get(i);updateKey(button,child,kind.equals("dpad")&&i==2);
            LinearLayout content=(LinearLayout)button;
            if(kind.equals("calendar")){
                content.getChildAt(0).setVisibility(i==1?GONE:VISIBLE);content.getChildAt(1).setVisibility(i==1?VISIBLE:GONE);content.getChildAt(2).setVisibility(GONE);
                LinearLayout.LayoutParams p=(LinearLayout.LayoutParams)content.getChildAt(1).getLayoutParams();p.topMargin=0;content.getChildAt(1).setLayoutParams(p);
            }
        }
    }
    @Override void measureContent(int widthSpec,int heightSpec){
        int width=MeasureSpec.getSize(widthSpec),height=MeasureSpec.getSize(heightSpec);setMeasuredDimension(width,height);
        int padding=resolvedInset(width,height),w=Math.max(0,width-padding*2),h=Math.max(0,height-padding*2),gap=dp(8);
        int header=(data.optBoolean("showLabel",true)||options.optBoolean("showIcon",true))?dp(Math.max(16,options.optInt("titleFontSize",12)*1.35f)):0;
        if(header>0&&data.optBoolean("showLabel",true))header=headingHeight(title,header);
        heading(title,padding,padding,w,header);int y=padding+(header>0?header+gap:0),available=Math.max(0,height-padding-y);
        if(kind.equals("calendar")){
            HubUtilityLayout layout=new HubUtilityLayout(available/getResources().getDisplayMetrics().density,HubContentMetrics.keyTarget(getScaleX()),variant.equals("calendar-agenda"));
            if(layout.hero>0){
                int hero=dp(layout.hero);HubTypography.fit(primary,Math.min(w/4,dp(64)),hero,32);place(primary,padding,y,Math.min(w/4,dp(64)),hero);
                caption.setMaxLines(1);place(caption,padding+Math.min(w/4,dp(64)),y,Math.max(0,w-Math.min(w/4,dp(64))),hero);y+=hero+gap;available-=hero+gap;
            }
            int monthHeight=dp(layout.month),nav=dp(layout.navigation),gridHeight=Math.max(0,available-monthHeight-nav-gap*2);
            fit(month,16);place(month,padding,y,w,monthHeight);place(calendar,padding,y+monthHeight+gap,w,gridHeight);
            int cell=Math.max(0,(w-dp(12))/3),bottom=height-padding-nav;
            for(int i=0;i<Math.min(3,buttons.size());i++)place(buttons.get(i),padding+i*(cell+dp(6)),bottom,cell,nav);
        }else if(kind.equals("countdown")){
            int lead=dp(16);place(eyebrow,padding,y,w,lead);y+=lead+gap;available=Math.max(0,available-lead-gap);
            int lineHeight=Math.max(1,(int)Math.ceil(caption.getPaint().getFontSpacing()));
            int lines=Math.max(1,Math.min(Math.min(4,Math.max(1,dp(68)/lineHeight)),Math.round(available/3f/lineHeight)));
            int captionHeight=Math.min(Math.max(0,available-gap),lineHeight*lines),numberHeight=Math.max(0,available-captionHeight-gap);caption.setMaxLines(lines);
            int unitWidth=Math.min(w/3,Math.max(dp(28),(int)unit.getPaint().measureText(unit.getText().toString())+dp(8)));
            int numberWidth=Math.min(Math.max(0,w-unitWidth-dp(6)),(int)Math.ceil(HubTypography.fit(primary,Math.max(0,w-unitWidth-dp(6)),numberHeight,options.optInt("valueFontSize",72)))+dp(1));
            int x=padding+(data.optString("align").equals("center")?Math.max(0,(w-numberWidth-unitWidth-dp(6))/2):0),unitHeight=dp(18);
            android.graphics.Paint.FontMetrics big=primary.getPaint().getFontMetrics(),small=unit.getPaint().getFontMetrics();
            float baseline=(numberHeight-big.descent+big.ascent)/2-big.ascent,unitBaseline=(unitHeight-small.descent+small.ascent)/2-small.ascent;
            place(primary,x,y,numberWidth,numberHeight);place(unit,x+numberWidth+dp(6),y+Math.max(0,Math.min(numberHeight-unitHeight,Math.round(baseline-unitBaseline))),unitWidth,unitHeight);place(caption,padding,y+numberHeight+gap,w,captionHeight);
        }else{
            int side=Math.max(0,Math.min(w,available)),cell=Math.max(0,(side-dp(12))/3),x=padding+(w-side)/2,start=y+(available-side)/2;
            int[][] positions={{1,0},{0,1},{1,1},{2,1},{1,2}};
            for(int i=0;i<Math.min(5,buttons.size());i++){
                LinearLayout content=(LinearLayout)buttons.get(i);TextView label=(TextView)content.getChildAt(1);label.setVisibility(options.optBoolean("showKeyLabels",false)?VISIBLE:GONE);
                content.getChildAt(2).setVisibility(cell>=dp(76)&&options.optBoolean("showKeyShortcuts")?VISIBLE:GONE);
                place(content,x+positions[i][0]*(cell+dp(6)),start+positions[i][1]*(cell+dp(6)),cell,cell);
                if(options.optString("buttonShape").equals("pill")&&content.getBackground() instanceof android.graphics.drawable.RippleDrawable ripple&&ripple.getDrawable(0) instanceof android.graphics.drawable.GradientDrawable shape)shape.setCornerRadius(cell/2f);
            }
        }
    }
    final class MonthGrid extends View {
        JSONObject reading;final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
        MonthGrid(Context context){super(context);setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);}
        @Override protected void onDraw(Canvas canvas){
            super.onDraw(canvas);if(reading==null)return;JSONArray days=reading.optJSONArray("days"),weekdays=reading.optJSONArray("weekdays");if(days==null||weekdays==null)return;
            float cw=getWidth()/7f,ch=getHeight()/7f;paint.setTypeface(HubTypography.weight(face,options.optInt("fontWeight",500)));paint.setTextAlign(Paint.Align.CENTER);
            for(int i=0;i<49;i++){
                JSONObject day=i>=7?days.optJSONObject(i-7):null;if(i>=7&&(day==null||!day.optBoolean("current")&&!options.optBoolean("calendarAdjacent",true)))continue;
                boolean today=day!=null&&day.optBoolean("today"),adjacent=day!=null&&!day.optBoolean("current");float x=(i%7+.5f)*cw,y=(i/7+.5f)*ch;
                if(today){paint.setColor(accent);canvas.drawCircle(x,y,Math.max(0,Math.min(cw,ch)*.43f),paint);}
                paint.setTextSize(Math.max(dp(8),Math.min(dp(i<7?10:12),ch*.57f)));
                paint.setColor(today?HubBoardStyle.readable(accent,ink):adjacent?HubBoardStyle.mix(fill,muted,.45f):day!=null&&day.optBoolean("weekend")&&options.optBoolean("calendarWeekends",true)?accent:i<7?muted:ink);
                canvas.drawText(i<7?weekdays.optString(i):day.optString("label"),x,y-(paint.ascent()+paint.descent())/2,paint);
            }
        }
    }
}
