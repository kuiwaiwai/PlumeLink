package com.kuiwaiwai.plumelink;

import android.content.Context;
import android.view.View;
import android.view.Gravity;
import android.widget.ScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.function.BiConsumer;

final class NativeHubDashboardCard extends NativeHubPanel {
    final TextView heading,reading,unit,caption,second;
    final NativeHubPlot plot;
    final android.widget.ImageView disclosure;
    final android.view.View connectionDot;
    final ScrollView scroll;
    final KeyGrid grid;
    final ArrayList<NativeHubReadingField> fields=new ArrayList<>();
    final ArrayList<View> keys=new ArrayList<>();
    String keyIds="";boolean compactControls;
    private String connectionAction="";
    private int rippleColor,rippleRadius;
    NativeHubDashboardCard(Context context,BiConsumer<String,Object> action){
        super(context,action);setOnTouchListener(new HubButtonTouch());disclosure=new android.widget.ImageView(context);addView(disclosure);connectionDot=new android.view.View(context);addView(connectionDot);disclosure.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);connectionDot.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);heading=text(11);reading=text(42);unit=text(11);caption=text(11);second=text(20);plot=new NativeHubPlot(context);addView(plot);scroll=new ScrollView(context);scroll.setFillViewport(true);scroll.setNestedScrollingEnabled(true);scroll.setOverScrollMode(OVER_SCROLL_IF_CONTENT_SCROLLS);scroll.setVerticalFadingEdgeEnabled(true);scroll.setFadingEdgeLength(dp(10));grid=new KeyGrid(context);scroll.addView(grid,new ScrollView.LayoutParams(-1,-2));addView(scroll);
    }
    private int metricTextWidth=-1,metricFitWidth;
    private android.text.TextPaint nextMetricSize;
    private HubReadingStyle readingStyle;
    @Override void update(JSONObject value,HubBoardStyle board){
        String type=value.optString("status");
        boolean timer=type.equals("timer");
        if(!timer&&!type.equals("metric")){
            if(readingStyle!=null){readingStyle=null;signature="";}
            super.update(value,board);
            return;
        }
        String label=value.optString("detail");
        boolean changed=readingStyle==null||!board.signature.equals(signature)||!readingStyle.matches(value);
        if(changed||!(timer?canReuseTimerReading(label):canReuseReading(label))){
            if(changed){
                try{readingStyle=new HubReadingStyle(value,timer);}
                catch(org.json.JSONException ignored){readingStyle=null;}
                signature=board.signature;
            }
            bindValue(value,board);
            return;
        }
        data=value;
        if(!label.contentEquals(reading.getText()))setReadingInPlace(label);
        String description=value.optString("accessibilityLabel");
        if(!android.text.TextUtils.equals(getContentDescription(),description))setContentDescription(description);
        if(timer){
            if(plot.ring&&plot.getVisibility()==VISIBLE)updateTimerRing();
        }else{
            plot.updateReading(value.optDouble("value",Double.NaN),label);
            plot.updateHistory(value.optJSONArray("history"));
        }
    }
    private boolean canReuseTimerReading(String label){
        if(label.contentEquals(reading.getText()))return true;
        if(!isLaidOut()||isLayoutRequested())return false;
        if(plot.ring&&plot.getVisibility()==VISIBLE)return true;
        if(reading.getVisibility()!=VISIBLE||reading.getLineCount()!=1||label.indexOf('\n')>=0)return false;
        return reading.getPaint().measureText(label)==reading.getPaint().measureText(reading.getText().toString());
    }
    private void updateTimerRing(){
        JSONObject timer=data.optJSONObject("timer");
        plot.updateReading(timer==null?0:100.0*timer.optDouble("remaining")/Math.max(1,timer.optDouble("total")),data.optString("detail"));
    }
    private void setReadingInPlace(String label){
        android.view.ViewGroup.LayoutParams params=reading.getLayoutParams();
        int width=params.width,height=params.height;
        params.width=reading.getWidth();params.height=reading.getHeight();
        try{reading.setText(label);}finally{params.width=width;params.height=height;}
    }
    private boolean canReuseReading(String label){
        if(label.contentEquals(reading.getText()))return true;
        if(isLayoutRequested()||!isLaidOut()||label.equals("—")||"—".contentEquals(reading.getText()))return false;
        if(plot.ring&&plot.getVisibility()==VISIBLE&&reading.getVisibility()==GONE)return true;
        if(metricTextWidth<0||reading.getVisibility()!=VISIBLE||reading.getLineCount()!=1||label.indexOf('\n')>=0)return false;
        if(Math.ceil(reading.getPaint().measureText(label))!=metricTextWidth)return false;
        return nextMetricSize==null||nextMetricSize.measureText(label)>metricFitWidth;
    }
    @Override void bind(){
        if(kind.equals("metric")&&data.optBoolean("warning"))accent=design.toneAccent("rose");
        copy(heading,kind.equals("clock")&&!options.optString("clockCaption").isEmpty()?options.optString("clockCaption"):data.optString("label"),muted,600);heading.setTextSize(options.optInt("titleFontSize",11));
        int gravity=android.view.Gravity.CENTER_VERTICAL|(data.optString("align").equals("center")?android.view.Gravity.CENTER_HORIZONTAL:android.view.Gravity.START);heading.setGravity(gravity);caption.setGravity(gravity);reading.setGravity(gravity);
        copy(reading,data.optString("detail"),ink,options.optInt("fontWeight",kind.equals("clock")?300:500));copy(unit,data.optString("unit"),muted,400);copy(caption,kind.equals("metric")&&data.optString("detail").equals("—")?data.optString("hint")+(data.optString("secondary").isEmpty()?"":"\n"+data.optString("secondary")):data.optString("secondary"),muted,400);caption.setMaxLines(2);copy(second,kind.equals("timer")?data.optString("secondary"):"",muted,400);second.setTextSize(11);if(kind.equals("timer"))copy(caption,options.optString("subtitle"),muted,400);
        if(kind.equals("metric")&&android.text.TextUtils.indexOf(caption.getText(),' ')>=0){String spaced=caption.getText().toString().replaceAll("(?<=\\d) +(?=[KMGT]i?B\\b)","\u00a0");if(!spaced.contentEquals(caption.getText()))caption.setText(spaced);}
        bindFields();
        plot.ink=ink;plot.muted=muted;plot.face=face;plot.update(data,accent,data.optString("presentation").equals("ring"));
        bindKeys(data.optJSONArray("children"));
        String nextAction=kind.equals("connection")&&data.optBoolean("enabled",true)?data.optString("actionId"):"";
        boolean interactive=!nextAction.isEmpty();
        if(!connectionAction.equals(nextAction)){
            cancelPendingInputEvents();
            setPressed(false);
            if(isAttachedToWindow()&&getParent() instanceof NativeHubTile tile&&tile.getParent() instanceof NativeHubGrid board)
                board.cancelTileTouch(tile);
            connectionAction=nextAction;
            setOnClickListener(interactive?v->action.accept(connectionAction,null):null);
            setFocusable(interactive);
            setClickable(interactive);
        }
        if(kind.equals("connection")){
            JSONObject link=data.optJSONObject("link");
            disclosure.setImageDrawable(NativeIcon.of(link==null?"next":link.optString("icon","next"),muted,dp(18)));
            connectionDot.setBackground(UiStyle.shape(getContext(),data.optBoolean("connected")?accent:muted,4));
        }
        int highlight=HubBoardStyle.mix(fill,accent,.22f);
        if(interactive&&(getForeground()==null||highlight!=rippleColor||radius!=rippleRadius)){
            rippleColor=highlight;rippleRadius=radius;
            setForeground(new android.graphics.drawable.RippleDrawable(android.content.res.ColorStateList.valueOf(highlight),null,UiStyle.shape(getContext(),0xffffffff,radius)));
        }else if(!interactive&&getForeground()!=null)setForeground(null);
        boolean announceSummary = keys.isEmpty() || kind.equals("timer");
        setImportantForAccessibility(announceSummary ? IMPORTANT_FOR_ACCESSIBILITY_YES : IMPORTANT_FOR_ACCESSIBILITY_NO);
    }
    @Override public CharSequence getAccessibilityClassName(){
        return isClickable()?android.widget.Button.class.getName():super.getAccessibilityClassName();
    }
    private void placeNarrowConnection(int x,int y,int w,int h,JSONObject link,int fieldCount,int fieldH,int gap) {
        float density = getResources().getDisplayMetrics().scaledDensity;
        int section = fieldCount == 0 ? 0 : fieldCount * fieldH + gap;
        int available = Math.max(0,h-section);
        String status = link.optString("status");
        copy(second,status,muted,400);
        second.setTextSize(11);
        second.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        int statusH = Math.min(available / 2,(int)Math.ceil(second.getTextSize()*1.45f));
        int dot = Math.min(dp(6),statusH);
        int arrow = Math.min(dp(18),statusH);
        if (second.getPaint().measureText(status) > w-dot-arrow-2*gap) arrow = 0;

        String route = link.optString("route"), delay = link.optString("delay").replace(' ',' ');
        String facts = fieldCount > 0 ? "" : route.isEmpty() || delay.isEmpty() ? route+delay : route+" · "+delay;
        if (!route.isEmpty() && !delay.isEmpty() && fieldCount == 0 && caption.getPaint().measureText(facts)>w)
            facts = route+"\n"+delay;
        String subtitle = options.optString("subtitle");
        String notes = facts.isEmpty() ? subtitle : subtitle.isEmpty() ? facts : facts+"\n"+subtitle;
        if (!notes.contentEquals(caption.getText())) caption.setText(notes);
        int maximum = readingMaximum(variant.equals("connection-minimal") ? 17 : 20);
        int line = (int)Math.ceil(density*(maximum+4));
        int noteLine = (int)Math.ceil(caption.getTextSize()*1.3f);
        int noteBudget = Math.max(0,available-statusH-line-gap*2);
        caption.setMaxLines(3);
        int noteH = 0;
        if (!notes.isEmpty() && noteBudget >= noteLine) {
            caption.measure(MeasureSpec.makeMeasureSpec(w,MeasureSpec.EXACTLY),
                MeasureSpec.makeMeasureSpec(noteBudget,MeasureSpec.AT_MOST));
            noteH = Math.min(noteBudget,caption.getMeasuredHeight());
        }
        int nameBudget = Math.max(0,available-statusH-gap-(noteH>0 ? gap+noteH : 0));
        android.text.TextPaint paint = new android.text.TextPaint(reading.getPaint());
        paint.setTextSize(density*maximum);
        int lines = nameBudget>=2*line && paint.measureText(reading.getText().toString())>w ? 2 : 1;
        int nameH = Math.min(nameBudget,line*lines);
        reading.setMaxLines(lines);
        fit(reading,maximum);
        int top = aligned(y,h,nameH+gap+statusH+(noteH>0 ? gap+noteH : 0)+section);
        place(reading,x,top,w,nameH);
        top += nameH+gap;
        place(connectionDot,x,top+(statusH-dot)/2,dot,dot);
        place(second,x+dot+gap,top,Math.max(0,w-dot-gap-(arrow>0 ? arrow+gap : 0)),statusH);
        place(disclosure,x+w-arrow,top+(statusH-arrow)/2,arrow,arrow);
        top += statusH;
        if (noteH>0) {top+=gap;place(caption,x,top,w,noteH);top+=noteH;}
        for (int i=0;i<fieldCount;i++) place(fields.get(i),x,top+gap+i*fieldH,w,fieldH);
    }
    private void bindFields(){
        JSONArray values=data.optJSONArray("fields");
        boolean world=kind.equals("clock")&&variant.equals("clock-world");
        int count=world?2:Math.min(kind.equals("system")?4:kind.equals("connection")?2:0,values==null?0:values.length());
        while(fields.size()<count){
            NativeHubReadingField field=new NativeHubReadingField(getContext());
            fields.add(field);addView(field);
        }
        for(int i=0;i<count;i++){
            NativeHubReadingField field=fields.get(i);
            field.configure(data,options);field.labelAboveValue=kind.equals("connection");field.world=world;
            field.update(values==null?null:values.optJSONObject(i),world&&i==1?accent:ink,muted,accent,face);
        }
    }
    private final java.util.HashMap<String,View> keysById=new java.util.HashMap<>();
    private void bindKeys(JSONArray children){
        int count=children==null?0:Math.min(12,children.length());
        StringBuilder order=new StringBuilder();
        for(int i=0;i<count;i++)order.append(children.optJSONObject(i).optString("id")).append(';');
        if(!order.toString().equals(keyIds)){
            keyIds=order.toString();keys.clear();
            for(int i=0;i<count;i++){
                JSONObject child=children.optJSONObject(i);
                String id=child.optString("id");
                View view=keysById.get(id);
                if(view==null){
                    view=key(child,false);
                    view.setId(View.generateViewId());
                    keysById.put(id,view);
                    grid.addView(view);
                }
                keys.add(view);
                grid.bringChildToFront(view);
            }
            keysById.values().removeIf(view->{
                if(keys.contains(view))return false;
                grid.removeView(view);
                return true;
            });
        }
        View previous=null;
        for(int i=0;i<count;i++){
            View view=keys.get(i);JSONObject child=children.optJSONObject(i);
            updateKey(view,child,kind.equals("timer")&&i==0||kind.equals("text")&&child.optBoolean("selected"));
            view.setAccessibilityTraversalAfter(i==0?View.NO_ID:keys.get(i-1).getId());
            view.setNextFocusForwardId(View.NO_ID);
            if(view.isEnabled()){
                if(previous!=null)previous.setNextFocusForwardId(view.getId());
                previous=view;
            }
        }
    }
    @Override void measureContent(int ws,int hs){
        int width=MeasureSpec.getSize(ws),height=MeasureSpec.getSize(hs);setMeasuredDimension(width,height);inset=resolvedInset(width,height);int pad=Math.min(inset,Math.min(width,height)/6),x=pad,y=pad,w=width-pad*2,h=height-pad*2,g=dp(8);
        float density=getResources().getDisplayMetrics().density,fontScale=getResources().getDisplayMetrics().scaledDensity/density;
        compactControls=false;boolean label=options.optBoolean("showIcon",true)||data.optBoolean("showLabel",true)||kind.equals("clock")&&!options.optString("clockCaption").isEmpty();
        int headerHeight=headingHeight(heading,Math.max(dp(16),(int)Math.ceil(heading.getTextSize()*1.2f)));
        boolean keyGroup=!keys.isEmpty();
        int target=HubContentMetrics.keyTarget(getScaleX());
        if(kind.equals("timer")){
            measureTimer(width,height,density,label,headerHeight,target);
            return;
        }
        int minimumWidth=HubContentMetrics.keyMinimumWidth(width/density,keys.size(),variant.endsWith("-list")||kind.equals("text"),variant.equals("launch-dock")||variant.equals("action-keys"),target);
        HubContentMetrics.Controls frame=keyGroup?new HubContentMetrics.Controls(width/density,height/density,inset/density,label,headerHeight/density,!options.optString("subtitle").isEmpty(),minimumWidth,target):null;
        if(frame!=null){pad=dp(frame.inset);x=y=pad;w=dp(frame.width);h=Math.max(0,height-pad*2);}
        int header=frame!=null?dp(frame.header):label?headerHeight:0;
        if(kind.equals("connection")&&h<header+dp(48))header=0;
        if(header>0){heading(heading,x,y,w,header);y+=header+dp(5);h=Math.max(0,h-header-dp(5));}
        if(frame!=null){int footer=dp(frame.footer);if(footer>0){caption.setMaxLines(footer>=caption.getTextSize()*2.4f?2:1);copy(caption,options.optString("subtitle"),muted,400);place(caption,x,y+h-footer,w,footer);}h=dp(frame.height);}
        else if(kind.equals("system")&&!options.optString("subtitle").isEmpty()){int footer=Math.min(dp(32),Math.max(0,h/4));copy(caption,options.optString("subtitle"),muted,400);place(caption,x,y+h-footer,w,footer);h=Math.max(0,h-footer-dp(4));}
        if(!keys.isEmpty()){
            HubContentMetrics.Keys layout=new HubContentMetrics.Keys(w/density,h/density,keys.size(),variant.equals("action-list")||variant.equals("launch-list")||kind.equals("text"),variant.equals("launch-dock")||variant.equals("action-keys"),target);
            setKeyGrid(layout.columns,layout.scrollable?dp(layout.cellHeight):Math.min(dp(layout.cellHeight),(h-dp(6)*(layout.rows-1))/layout.rows));
            scroll.setVerticalScrollBarEnabled(layout.scrollable);place(scroll,x,y,w,Math.max(0,h));return;
        }
        if(kind.equals("text")&&variant.equals("text-checklist")){copy(reading,data.optString("detail"),muted,400);fit(reading,16);place(reading,x,y,w,h);return;}
        if(kind.equals("system")){
            JSONArray entries=data.optJSONArray("fields");int n=entries==null?0:Math.min(4,entries.length()),cols=(variant.equals("system-stack")||variant.equals("system-split"))?1:Math.min(2,n),rows=(n+Math.max(1,cols)-1)/Math.max(1,cols);for(int i=0;i<n;i++){int cw=(w-g*(cols-1))/cols,ch=(h-g*(rows-1))/rows;NativeHubReadingField field=fields.get(i);place(field,x+(i%cols)*(cw+g),y+(i/cols)*(ch+g),cw,ch);}return;
        }
        int captionH=!caption.getText().toString().isEmpty()?Math.min(dp(30),h/4):0;
        if(kind.equals("metric")){
            metricTextWidth=-1;
            float scale=fontScale;
            HubReadingMetrics layout=new HubReadingMetrics(w/density,h/density,scale,data.optString("presentation"),caption.length()>0,options.optInt("chartHeight",35),variant.equals("metric-led"));
            plot.ring=layout.ring;captionH=dp(layout.caption);
            if(captionH>0){
                caption.setMaxLines(2);caption.measure(MeasureSpec.makeMeasureSpec(Math.max(0,w),MeasureSpec.EXACTLY),MeasureSpec.makeMeasureSpec(Math.max(0,h-dp(layout.chart+(layout.chart>0?layout.gap:0)+32*scale+layout.gap)),MeasureSpec.AT_MOST));
                captionH=caption.getMeasuredHeight();caption.setMaxLines(captionH>=caption.getLineHeight()*2?2:1);
            }
            if(layout.ring){int bodyH=Math.max(0,h-captionH-(captionH>0?dp(layout.gap):0)),size=Math.min(w,bodyH);place(plot,x+(w-size)/2,y+(bodyH-size)/2,size,size);if(captionH>0)place(caption,x,y+h-captionH,w,captionH);return;}
            boolean chart=layout.chart>0;int chartH=dp(layout.chart),available=Math.max(0,h-captionH-(captionH>0?dp(layout.gap):0)-(chart?chartH+dp(layout.gap):0));
            int numberH=Math.min(available,(int)Math.ceil(getResources().getDisplayMetrics().scaledDensity*(readingMaximum(44)+4))),numberY=aligned(y,available+captionH+(captionH>0?dp(layout.gap):0),numberH+captionH+(captionH>0?dp(layout.gap):0));
            readingLine(x,numberY,w,numberH,readingMaximum(44),false);
            if(captionH>0)place(caption,x,numberY+numberH+dp(layout.gap),w,captionH);
            if(chart){boolean edge=data.optString("presentation").equals("history")&&(variant.equals("metric-edge")||variant.equals("metric-spark"));int safe=dp(Math.max(8,Math.min(12,radius/2f)));place(plot,edge?safe:x,y+h-chartH,edge?Math.max(0,width-safe*2):w,chartH);}return;
        }
        if(kind.equals("connection")){
            int arrow=Math.min(w/5,dp(18)),gap=Math.min(w/12,dp(6)),dot=Math.min(w/10,dp(6));
            JSONObject link=data.optJSONObject("link");JSONArray info=data.optJSONArray("fields");int count=info==null?0:Math.min(2,info.length());
            boolean stacked=count==2&&w<dp(132*fontScale);
            int rows=stacked?2:1,fieldH=dp(42*fontScale),section=fieldH*rows+gap;
            boolean expanded=count>0&&link!=null&&h>=section+dp(50*fontScale);
            if (link != null && w < dp(132 * fontScale)) {
                placeNarrowConnection(x,y,w,h,link,expanded ? count : 0,fieldH,gap);
                return;
            }
            reading.setMaxLines(1);
            String summary=data.optString("secondary");
            if(expanded){String subtitle=options.optString("subtitle");summary=link.optString("status")+(subtitle.isEmpty()?"":"\n"+subtitle);}
            if(!summary.contentEquals(caption.getText()))caption.setText(summary);
            int room=h-(expanded?section:0);
            caption.setMaxLines(2);caption.measure(MeasureSpec.makeMeasureSpec(w,MeasureSpec.EXACTLY),MeasureSpec.makeMeasureSpec(Math.max(0,room/2),MeasureSpec.AT_MOST));
            captionH=caption.getMeasuredHeight();
            int maximum=readingMaximum(variant.equals("connection-minimal")?17:20);
            int nameH=Math.min(Math.max(0,room-captionH),(int)Math.ceil(getResources().getDisplayMetrics().scaledDensity*(maximum+4)));
            int top=aligned(y,h,nameH+captionH+(expanded?section:0));fit(reading,maximum);
            place(connectionDot,x,top+Math.max(0,(nameH-dot)/2),dot,Math.min(dot,nameH));
            place(reading,x+dot+gap,top,Math.max(0,w-dot-arrow-3*gap),nameH);
            place(disclosure,x+w-arrow,top+Math.max(0,(nameH-arrow)/2),arrow,Math.min(arrow,nameH));
            place(caption,x,top+nameH,w,captionH);
            if(expanded){
                int columns=stacked?1:count,fieldW=(w-gap*(columns-1))/columns;
                for(int i=0;i<count;i++)place(fields.get(i),x+(i%columns)*(fieldW+gap),top+nameH+captionH+gap+i/columns*fieldH,fieldW,fieldH);
            }
            return;
        }
        if(kind.equals("clock")){
            HubContentMetrics.Clock layout=new HubContentMetrics.Clock(w/density,h/density,fontScale,variant.equals("clock-stack")&&data.optString("detail").split(":",-1).length>2?"clock-editorial":variant,caption.length()>0);
            if(variant.equals("clock-world")){
                int footer=dp(layout.date),body=Math.max(0,h-(footer>0?footer+dp(6):0));
                int gap=Math.min(dp(8),layout.beside?w:body);
                int half=layout.beside?(w-gap)/2:(body-gap)/2;
                place(fields.get(0),x,y,layout.beside?half:w,layout.beside?body:half);
                place(fields.get(1),layout.beside?x+half+gap:x,layout.beside?y:y+half+gap,layout.beside?w-half-gap:w,layout.beside?body:body-half-gap);
                if(footer>0)place(caption,x,y+h-footer,w,footer);
                return;
            }
            if(layout.stacked){reading.setMaxLines(2);reading.setText(data.optString("detail").replaceFirst(":","\n"));}else{reading.setMaxLines(1);reading.setText(data.optString("detail"));}
            captionH=dp(layout.date);
            if(captionH>0){
                int limit=Math.max(captionH,h-dp(52));
                caption.measure(MeasureSpec.makeMeasureSpec(w,MeasureSpec.EXACTLY),MeasureSpec.makeMeasureSpec(limit,MeasureSpec.AT_MOST));
                captionH=caption.getMeasuredHeight();
            }
            int maximum=readingMaximum(layout.stacked?52:62),numberH=Math.min(Math.max(0,h-captionH-(captionH>0?dp(6):0)),(int)Math.ceil(getResources().getDisplayMetrics().scaledDensity*(maximum+4)*(layout.stacked?2:1)));
            int cluster=numberH+captionH+(captionH>0?dp(6):0),top=aligned(y,h,cluster);
            readingLine(x,top,w,numberH,maximum,data.optBoolean("unitBefore"));top+=numberH;
            if(captionH>0)place(caption,x,top+dp(6),w,captionH);return;
        }
        fit(reading,readingMaximum(32));place(reading,x,y,w,h);
    }
    private int readingMaximum(int normal){return options.has("valueFontSize")?options.optInt("valueFontSize",normal):Math.round(normal*(data.optString("fontSize").equals("small")?.82f:data.optString("fontSize").equals("large")?1.18f:1));}
    private int aligned(int top,int height,int used){return top+(options.optString("verticalAlign","center").equals("top")?0:options.optString("verticalAlign").equals("bottom")?Math.max(0,height-used):Math.max(0,(height-used)/2));}
    private void readingLine(int x,int y,int w,int h,int maximum,boolean before){
        reading.setGravity(android.view.Gravity.CENTER_VERTICAL|(data.optString("align").equals("center")?android.view.Gravity.CENTER_HORIZONTAL:android.view.Gravity.START));
        int unitW=unit.getText().length()==0?0:Math.min(w/2,(int)Math.ceil(unit.getPaint().measureText(unit.getText().toString()))+dp(4));
        int fitWidth=Math.max(0,w-unitW-dp(1));
        int widest=(int)Math.ceil(HubTypography.fit(reading,fitWidth,h,maximum));
        int unitH=Math.min(h,(int)Math.ceil(unit.getTextSize()*1.3f));place(unit,x,y,unitW,unitH);
        int numberWidth=Math.min(w-unitW,widest+dp(1)),offset=data.optString("align").equals("center")?Math.max(0,(w-numberWidth-unitW)/2):0;
        if(kind.equals("metric")){
            rememberMetricFit(fitWidth,h,maximum,widest);
        }
        place(reading,x+offset+(before?unitW:0),y,numberWidth,h);
        int unitX=before?x+offset:x+offset+numberWidth+dp(3);
        place(unit,Math.min(x+w-unitW,unitX),y+Math.min(Math.max(0,h-unitH),Math.max(0,reading.getBaseline()-unit.getBaseline())),unitW,unitH);
    }
    private void rememberMetricFit(int width,int height,int maximum,int textWidth){
        metricFitWidth=width;metricTextWidth=textWidth;
        float scale=getResources().getDisplayMetrics().scaledDensity;
        float largest=Math.max(12,maximum)*scale;
        int smallerSteps=(int)Math.ceil(largest-reading.getTextSize());
        if(smallerSteps<=0){nextMetricSize=null;return;}
        android.text.TextPaint paint=nextMetricSize==null?new android.text.TextPaint():nextMetricSize;
        paint.set(reading.getPaint());
        paint.setTextSize(largest-(smallerSteps-1));
        // Keep the next size from the one-pixel fitting scale for width-limited readings.
        nextMetricSize=paint.descent()-paint.ascent()<=height?paint:null;
    }
    private void measureTimer(int width,int height,float density,boolean label,int headerHeight,int target){
        HubContentMetrics.Timer layout=new HubContentMetrics.Timer(width/density,height/density,inset/density,label,
                headerHeight/density,!options.optString("subtitle").isEmpty(),target);
        HubContentMetrics.Controls frame=layout.frame;
        int pad=dp(frame.inset),y=pad,w=dp(frame.width),h=dp(frame.height);
        if(frame.header>0){heading(heading,pad,y,w,dp(frame.header));y+=dp(frame.header)+dp(5);}
        if(frame.footer>0)place(caption,pad,height-pad-dp(frame.footer),w,dp(frame.footer));

        int cw=dp(layout.copyWidth),ch=dp(layout.copyHeight);
        if(variant.equals("timer-ring")&&!layout.beside&&Math.min(cw,ch)>=dp(88)){
            plot.ring=true;
            updateTimerRing();
            plot.unit=data.optString("secondary");
            int size=Math.min(cw,ch);
            place(plot,pad+(cw-size)/2,aligned(y,ch,size),size,size);
        }else{
            int phaseH=ch>=dp(48)?dp(16):0,gap=phaseH>0?dp(4):0;
            int numberH=Math.min(Math.max(0,ch-phaseH-gap),(int)Math.ceil(getResources().getDisplayMetrics().scaledDensity*(readingMaximum(layout.beside?32:42)+4)));
            int top=aligned(y,ch,numberH+gap+phaseH);
            fit(reading,readingMaximum(layout.beside?32:42));
            reading.setGravity(android.view.Gravity.CENTER_VERTICAL|(data.optString("align").equals("center")?android.view.Gravity.CENTER_HORIZONTAL:android.view.Gravity.START));
            place(reading,pad,top,cw,numberH);
            second.setMaxLines(1);
            place(second,pad,top+numberH+gap,cw,phaseH);
        }
        compactControls=layout.beside;
        int kw=dp(layout.controlsWidth),kh=dp(layout.controlsHeight);
        setKeyGrid(layout.columns,dp(target));
        place(scroll,layout.beside?pad+w-kw:pad,y+(layout.beside?(h-kh)/2:h-kh),kw,kh);
    }
    private int lastKeyColumns,lastKeyHeight,lastScrollHeight;

    @Override protected void onLayout(boolean changed,int left,int top,int right,int bottom){
        super.onLayout(changed,left,top,right,bottom);
        int viewport=scroll.getVisibility()==VISIBLE?scroll.getHeight():0;
        if(viewport==lastScrollHeight&&grid.columns==lastKeyColumns&&grid.cellHeight==lastKeyHeight)return;
        lastScrollHeight=viewport;
        lastKeyColumns=grid.columns;
        lastKeyHeight=grid.cellHeight;
        View focused=grid.findFocus();
        if(viewport<=0||focused==null||focused.getParent()!=grid)return;
        int current=scroll.getScrollY();
        if(focused.getTop()<current)scroll.scrollTo(0,focused.getTop());
        else if(focused.getBottom()>current+viewport)scroll.scrollTo(0,focused.getBottom()-viewport);
    }
    private void setKeyGrid(int columns,int height){
        int gap=dp(6);
        if(grid.columns==columns&&grid.cellHeight==height&&grid.gap==gap)return;
        grid.columns=columns;grid.cellHeight=height;grid.gap=gap;
        grid.forceLayout();scroll.forceLayout();
    }
    final class KeyGrid extends android.view.ViewGroup {
        int columns=2,gap,cellHeight;
        KeyGrid(Context context){super(context);}
        @Override protected void onMeasure(int ws,int hs){
            int width=MeasureSpec.getSize(ws),n=getChildCount(),cols=Math.max(1,columns),rows=(n+cols-1)/cols,cw=Math.max(dp(48),(width-gap*(cols-1))/cols);setMeasuredDimension(width,Math.max(0,rows*(cellHeight+gap)-gap));
            for(int i=0;i<n;i++){
                LinearLayout key=(LinearLayout)getChildAt(i);View glyph=key.getChildAt(0);TextView label=(TextView)key.getChildAt(1),hint=(TextView)key.getChildAt(2);boolean row=key.getOrientation()==LinearLayout.HORIZONTAL;label.setVisibility(options.optBoolean("showKeyLabels",true)&&!compactControls?VISIBLE:GONE);label.setMaxLines(cellHeight>=dp(80)?2:1);
                boolean showHint=!row&&cellHeight>=dp(76)&&(options.optBoolean("showKeyShortcuts")||keys.get(i).isLongClickable())&&hint.length()>0;hint.setVisibility(showHint?VISIBLE:GONE);
                int copyH=label.getVisibility()==VISIBLE?(int)Math.ceil(label.getTextSize()*1.2f)*label.getMaxLines()+dp(6):0;if(showHint)copyH+=(int)Math.ceil(hint.getTextSize()*1.2f)+dp(3);
                int glyphSize=Math.max(dp(16),Math.min(dp(options.optInt("actionIconSize",22)),Math.min(cw-dp(12),cellHeight-dp(8)-(row?0:copyH))));
                LinearLayout.LayoutParams lp=(LinearLayout.LayoutParams)glyph.getLayoutParams();if(lp.width!=glyphSize||lp.height!=glyphSize){lp.width=lp.height=glyphSize;glyph.setLayoutParams(lp);}
                key.measure(MeasureSpec.makeMeasureSpec(cw,MeasureSpec.EXACTLY),MeasureSpec.makeMeasureSpec(cellHeight,MeasureSpec.EXACTLY));
            }
        }
        @Override protected void onLayout(boolean c,int l,int t,int r,int b){int cw=Math.max(dp(48),(getWidth()-gap*(columns-1))/columns);for(int i=0;i<getChildCount();i++){View child=getChildAt(i);int x=i%columns*(cw+gap),y=i/columns*(cellHeight+gap);child.layout(x,y,x+cw,y+cellHeight);}}
    }
}
