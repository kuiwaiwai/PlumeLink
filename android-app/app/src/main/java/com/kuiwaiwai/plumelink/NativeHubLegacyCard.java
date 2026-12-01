package com.kuiwaiwai.plumelink;

import android.content.Context;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.FrameLayout;
import android.widget.TextView;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.function.BiConsumer;

final class NativeHubLegacyCard extends ViewGroup {
    private static final int[] ROW_ORDER={0,1,2},MEDIA_ORDER={1,0,2},VOLUME_ORDER={0,2,1},VOLUME_COLUMN_ORDER={2,1,0};
    private final BiConsumer<String,Object> action;
    private boolean dark;
    private HubBoardStyle design=HubBoardStyle.resolve(null);
    private int dp(float value){return UiStyle.dp(getContext(),value);}

    final TextView title,value,unit,note,body,guard;
    final android.widget.ImageView icon,actionIcon;
    final LinearLayout header,reading;
    final NativeHubControls buttons;
    final android.widget.ScrollView controlScroll;
    final android.widget.HorizontalScrollView controlRowScroll;
    final Paint readingPaint=new Paint(Paint.ANTI_ALIAS_FLAG);
    final android.widget.ScrollView.LayoutParams fitBodyParams=new android.widget.ScrollView.LayoutParams(-1,-1),scrollBodyParams=new android.widget.ScrollView.LayoutParams(-1,-2);
    HubControlMetrics cachedControls;int controlsWidth,controlsHeight;HubTileMetrics cachedMetrics;int metricsWidth,metricsHeight,bodyWidth,bodyHeight,bodyMaximum;float metricsDensity,metricsScale;String metricsFont="",metricsVariant="";boolean bodyScrolling;
    final android.widget.ScrollView bodyScroll;
    final NativeHubPlot plot;
    final NativeHubMediaInfo mediaInfo;
    final NativeHubVolumeSlider volumeSlider;
    boolean hasVolumeSlider;
    final ArrayList<LinearLayout> keys=new ArrayList<>();
    final HashMap<View,android.graphics.Rect> boxes=new HashMap<>();
    final NativeIcon.Cache headerIconCache=new NativeIcon.Cache(),actionIconCache=new NativeIcon.Cache();
    String rawDetail="",stackedDetail="";String variant="",controlLayout="auto",buttonShape="rounded";int customPadding=-1,customValue=-1,customTitle=-1,customIcon=-1,chartHeight=48,cornerRadius=20,appliedInnerRadius=-1;
    String controls="",applied="",backgroundStyle="",widgetId="",kind="",overflow="fit",font="normal",vertical="center",presentation="value",bodyStyle="body";
    int column,row,columns=2,rows=1,align=Gravity.START,accent;
    boolean appliedLabel,showIcon,labels,prefix,guarded;
    int autoMinimum,autoMaximum;
    NativeHubLegacyCard(Context context,BiConsumer<String,Object> action){
        super(context);this.action=action;setClipToOutline(true);setOnTouchListener(new HubButtonTouch());
        header=new LinearLayout(getContext());header.setGravity(Gravity.CENTER_VERTICAL);header.setBaselineAligned(false);
        icon=new android.widget.ImageView(getContext());header.addView(icon,new LinearLayout.LayoutParams(dp(18),dp(18)));
        title=label(13);title.setMaxLines(2);title.setEllipsize(TextUtils.TruncateAt.END);header.addView(title,new LinearLayout.LayoutParams(0,-2,1));addView(header);
        actionIcon=new android.widget.ImageView(getContext());actionIcon.setScaleType(android.widget.ImageView.ScaleType.FIT_CENTER);addView(actionIcon);
        reading=new LinearLayout(getContext());reading.setBaselineAligned(true);
        value=label(36);value.setTypeface(Typeface.create("sans-serif-medium",Typeface.NORMAL));value.setFontFeatureSettings("tnum");value.setMaxLines(1);value.setEllipsize(TextUtils.TruncateAt.END);reading.addView(value,new LinearLayout.LayoutParams(0,-1,1));
        unit=label(12);unit.setMaxLines(1);unit.setEllipsize(TextUtils.TruncateAt.END);reading.addView(unit,new LinearLayout.LayoutParams(-2,-2));addView(reading);
        bodyScroll=new android.widget.ScrollView(getContext());bodyScroll.setFillViewport(true);bodyScroll.setOverScrollMode(OVER_SCROLL_IF_CONTENT_SCROLLS);bodyScroll.setNestedScrollingEnabled(true);
        body=label(16);body.setLineSpacing(dp(2),1.1f);bodyScroll.addView(body,fitBodyParams);addView(bodyScroll);
        plot=new NativeHubPlot(getContext());addView(plot);
        mediaInfo=new NativeHubMediaInfo(getContext());addView(mediaInfo);
        volumeSlider=new NativeHubVolumeSlider(getContext(),action);addView(volumeSlider);
        note=label(12);note.setMaxLines(2);note.setEllipsize(TextUtils.TruncateAt.END);addView(note);
        guard=label(11);guard.setMaxLines(2);guard.setEllipsize(TextUtils.TruncateAt.END);addView(guard);
        buttons=new NativeHubControls(getContext());
        controlScroll=new android.widget.ScrollView(getContext());controlScroll.setFillViewport(true);controlScroll.setNestedScrollingEnabled(true);controlScroll.setOverScrollMode(OVER_SCROLL_IF_CONTENT_SCROLLS);
        controlRowScroll=new android.widget.HorizontalScrollView(getContext());controlRowScroll.setFillViewport(true);controlRowScroll.setNestedScrollingEnabled(true);controlRowScroll.setOverScrollMode(OVER_SCROLL_IF_CONTENT_SCROLLS);
        controlRowScroll.addView(buttons,new android.widget.FrameLayout.LayoutParams(-1,-1));controlScroll.addView(controlRowScroll,new android.widget.ScrollView.LayoutParams(-1,-1));addView(controlScroll);
        setLayoutParams(new FrameLayout.LayoutParams(-1,-1));
    }
    private TextView label(float size){TextView view=new TextView(getContext());view.setTextSize(size);view.setIncludeFontPadding(false);view.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);return view;}
    private void show(View view,boolean visible){int visibility=visible?VISIBLE:GONE;if(view.getVisibility()!=visibility)view.setVisibility(visibility);}
    private void place(View view,int x,int y,int width,int height){
        if(view.getVisibility()==GONE)return;
        width=Math.max(0,width);height=Math.max(0,height);android.graphics.Rect rect=boxes.get(view);if(rect==null){rect=new android.graphics.Rect();boxes.put(view,rect);}rect.set(x,y,x+width,y+height);
        view.measure(MeasureSpec.makeMeasureSpec(width,MeasureSpec.EXACTLY),MeasureSpec.makeMeasureSpec(height,MeasureSpec.EXACTLY));
    }
    private int wrap(View view,int width,int maximum){
        if(view.getVisibility()==GONE||maximum<=0)return 0;
        view.measure(MeasureSpec.makeMeasureSpec(Math.max(0,width),MeasureSpec.EXACTLY),MeasureSpec.makeMeasureSpec(maximum,MeasureSpec.AT_MOST));return Math.min(maximum,view.getMeasuredHeight());
    }
    private void linear(View view,int width,int height,float weight,int start,int end){
        ViewGroup.LayoutParams old=view.getLayoutParams();if(old instanceof LinearLayout.LayoutParams p&&p.width==width&&p.height==height&&p.weight==weight&&p.getMarginStart()==start&&p.getMarginEnd()==end)return;
        LinearLayout.LayoutParams next=new LinearLayout.LayoutParams(width,height,weight);next.setMarginStart(start);next.setMarginEnd(end);view.setLayoutParams(next);
    }
    private void lines(TextView view,int count){if(view.getMaxLines()!=count)view.setMaxLines(count);}
    private int aligned(int start,int available,int size){return start+(vertical.equals("bottom")?Math.max(0,available-size):vertical.equals("top")?0:Math.max(0,(available-size)/2));}
    private void configureReading(int width,int height,int maximum,boolean narrow){
        readingPaint.setTypeface(value.getTypeface());readingPaint.setTextSize(maximum*getResources().getDisplayMetrics().scaledDensity);float actualUnit=unit.getPaint().measureText(unit.getText().toString());boolean stacked=narrow&&!unit.getText().toString().isEmpty()&&(actualUnit>width/3f||readingPaint.measureText(value.getText().toString())+actualUnit+dp(5)>width);reading.setOrientation(stacked?LinearLayout.VERTICAL:LinearLayout.HORIZONTAL);reading.setGravity(align|Gravity.BOTTOM);
        int reserve=unit.getVisibility()==GONE?0:Math.min(width/3,(int)Math.ceil(unit.getPaint().measureText(unit.getText().toString()))+dp(5));
        int maximumWidth=Math.max(1,width-(stacked?0:reserve));if(value.getMaxWidth()!=maximumWidth)value.setMaxWidth(maximumWidth);value.setGravity(align|Gravity.BOTTOM);
        readingPaint.setTypeface(value.getTypeface());readingPaint.setTextSize(maximum*getResources().getDisplayMetrics().scaledDensity);int textWidth=Math.min(maximumWidth,(int)Math.ceil(readingPaint.measureText(value.getText().toString()))+dp(1));linear(value,stacked?-1:Math.max(1,textWidth),stacked?0:-1,stacked?1:0,0,0);
        linear(unit,stacked?-1:Math.max(0,reserve-dp(5)),-2,0,dp(stacked||prefix?0:4),dp(stacked||!prefix?0:4));unit.setGravity(align);
        int min=kind.equals("action")?11:12,max=Math.max(min+1,maximum);if(autoMinimum!=min||autoMaximum!=max){autoMinimum=min;autoMaximum=max;value.setAutoSizeTextTypeUniformWithConfiguration(min,max,1,android.util.TypedValue.COMPLEX_UNIT_SP);}
        if(reading.indexOfChild(unit)!=(prefix?0:1)){reading.removeView(unit);reading.addView(unit,prefix?0:1);}
    }
    private HubTileMetrics metricsFor(int width,int height){
        float density=getResources().getDisplayMetrics().density,scale=getResources().getConfiguration().fontScale;
        if(cachedMetrics==null||metricsWidth!=width||metricsHeight!=height||metricsDensity!=density||metricsScale!=scale||!metricsFont.equals(font)||!metricsVariant.equals(variant)){metricsWidth=width;metricsHeight=height;metricsDensity=density;metricsScale=scale;metricsFont=font;metricsVariant=variant;cachedMetrics=new HubTileMetrics(width/density,height/density,font,variant,scale);}
        return cachedMetrics;
    }
    @Override protected void onMeasure(int widthSpec,int heightSpec){
        int width=MeasureSpec.getSize(widthSpec),height=MeasureSpec.getSize(heightSpec);setMeasuredDimension(width,height);
        HubTileMetrics metrics=metricsFor(width,height);
        boolean stackedClock=metrics.stackedClock;
        if(kind.equals("clock")&&!TextUtils.equals(value.getText(),stackedClock?stackedDetail:rawDetail))value.setText(stackedClock?stackedDetail:rawDetail);
        HubControlMetrics controlsSizing=null;
        if(!keys.isEmpty()){float density=getResources().getDisplayMetrics().density;if(cachedControls==null||controlsWidth!=width||controlsHeight!=height){controlsWidth=width;controlsHeight=height;cachedControls=new HubControlMetrics(width/density,height/density,keys.size(),customPadding>=0?customPadding:Math.max(4,Math.min(24,metrics.inset+design.insetOffset)),controlLayout.equals("auto")&&!metrics.horizontal?"stack":controlLayout,variant.equals("volume-column"));}controlsSizing=cachedControls;}
        int inset=dp(controlsSizing!=null?controlsSizing.inset:customPadding>=0?customPadding:Math.max(4,Math.min(24,metrics.inset+design.insetOffset)));if(controlsSizing==null)inset=Math.min(inset,Math.min(width,height)/5);
        int space=dp(controlsSizing!=null?controlsSizing.gap:metrics.gap),x=inset,y=inset,w=Math.max(1,width-2*inset),h=Math.max(1,height-2*inset),requiredHeight=controlsSizing==null?0:dp(controlsSizing.requiredHeight);
        float density=getResources().getDisplayMetrics().density;int nestedRadius=HubTileMetrics.innerRadius(cornerRadius,Math.round(inset/density),Math.round(Math.min(width,height)/density));
        if(appliedInnerRadius!=nestedRadius){appliedInnerRadius=nestedRadius;if(actionIcon.getBackground() instanceof GradientDrawable shape)shape.setCornerRadius(dp(nestedRadius));for(LinearLayout key:keys)if(key.getBackground() instanceof RippleDrawable ripple&&ripple.getDrawable(0) instanceof GradientDrawable shape)shape.setCornerRadius(dp(buttonShape.equals("pill")?48:buttonShape.equals("square")?4:nestedRadius));}
        for(android.graphics.Rect box:boxes.values())box.setEmpty();boolean control=!keys.isEmpty()||hasVolumeSlider,action=kind.equals("action"),text=kind.equals("text"),metric=kind.equals("metric"),clock=kind.equals("clock");
        align="center".equals(getTag())?Gravity.CENTER_HORIZONTAL:Gravity.START;
        title.setGravity(align);note.setGravity(align);guard.setGravity(align);body.setGravity(align|switch(vertical){case "top"->Gravity.TOP;case "bottom"->Gravity.BOTTOM;default->Gravity.CENTER_VERTICAL;});
        boolean iconOnly=action&&variant.equals("action-icon");boolean headerVisible=!iconOnly&&(appliedLabel||showIcon&&!action)&&(action||metrics.showHeader)&&(!control||h>=requiredHeight+dp(metrics.headerHeight)+space);
        show(header,headerVisible);show(icon,showIcon&&!action&&(!appliedLabel||w>=dp(80)));show(actionIcon,action&&showIcon);
        header.setOrientation(LinearLayout.HORIZONTAL);header.setGravity(align|Gravity.CENTER_VERTICAL);
        linear(title,0,-2,1,icon.getVisibility()==VISIBLE?dp(6):0,0);
        lines(title,action?(metrics.horizontal||metrics.compact?1:2):1);show(title,appliedLabel&&!iconOnly);
        show(note,!note.getText().toString().isEmpty()&&metrics.showCaption);show(guard,guarded&&!guard.getText().toString().isEmpty());
        show(reading,(metric||clock||action)&&!value.getText().toString().isEmpty());show(bodyScroll,text);show(plot,metric&&metrics.plotAllowed&&!presentation.equals("value")&&(presentation.equals("history")||plot.percent)||clock&&variant.equals("clock-dial"));show(controlScroll,!keys.isEmpty());
        show(mediaInfo,false);
        show(volumeSlider,false);
        if(hasVolumeSlider){layoutVolume(width,height,inset);return;}
        if(action){layoutAction(x,y,w,h,space,metrics);return;}
        int textInset=Math.max(inset,dp(Math.min(12,width/density/8))),textWidth=Math.max(0,width-textInset*2);
        int textVertical=control?Math.max(0,Math.min(dp(8)-inset,(h-requiredHeight)/2)):0;y+=textVertical;h-=textVertical*2;
        int headerHeight=header.getVisibility()==VISIBLE?Math.min(h,Math.max(wrap(header,textWidth,dp(metrics.headerHeight+4)),dp(metrics.headerHeight+4))):0;place(header,textInset,y,textWidth,headerHeight);if(headerHeight>0){y+=headerHeight+space;h-=headerHeight+space;}
        int footerLimit=Math.min(Math.max(dp(metrics.captionHeight*2),(int)Math.ceil(note.getTextSize()*3)),control?Math.max(0,h-requiredHeight-space):h);if(control&&footerLimit<dp(16))show(note,false);note.setMaxLines(2);int footer=wrap(note,textWidth,footerLimit);
        if(footer>0&&note.getLayout()!=null&&note.getLayout().getHeight()>footer){
            if(note.getLayout().getHeight()<=footerLimit)footer=note.getLayout().getHeight();
            else{note.setMaxLines(1);footer=wrap(note,textWidth,footerLimit);if(note.getLayout()!=null)footer=Math.min(footerLimit,Math.max(footer,note.getLayout().getHeight()));}
        }
        if(footer>0){place(note,textInset,y+h-footer,textWidth,footer);h-=footer+space;}
        h=Math.max(1,h);
        if(text){
            boolean scrolling=overflow.equals("scroll");int bodyMax=customValue>0?customValue:bodyStyle.equals("heading")?30:bodyStyle.equals("mono")?16:18;if(customValue<=0)bodyMax+=font.equals("large")?4:font.equals("small")?-2:0;
            if(bodyWidth!=w||bodyHeight!=h||bodyMaximum!=bodyMax||bodyScrolling!=scrolling){bodyWidth=w;bodyHeight=h;bodyMaximum=bodyMax;bodyScrolling=scrolling;if(scrolling){body.setAutoSizeTextTypeWithDefaults(TextView.AUTO_SIZE_TEXT_TYPE_NONE);body.setTextSize(bodyMax);body.setMaxLines(Integer.MAX_VALUE);}else{body.setMaxLines(Math.max(1,(int)(h/(getResources().getDisplayMetrics().scaledDensity*15.4f+dp(2)))));body.setAutoSizeTextTypeUniformWithConfiguration(12,Math.max(13,bodyMax),1,android.util.TypedValue.COMPLEX_UNIT_SP);}}
            android.widget.ScrollView.LayoutParams bodyParams=scrolling?scrollBodyParams:fitBodyParams;if(body.getLayoutParams()!=bodyParams)body.setLayoutParams(bodyParams);place(bodyScroll,x,y,w,h);return;
        }
        if(clock&&variant.equals("clock-dial")){show(reading,false);int d=Math.min(w,h);place(plot,x+(w-d)/2,y+(h-d)/2,d,d);return;}
        if(control){
            if(kind.equals("media")){
                HubMediaMetrics.Regions region=new HubMediaMetrics.Regions(w/density,h/density,keys.size(),controlLayout.equals("auto")&&!metrics.horizontal?"stack":controlLayout,variant.equals("media-focus"));
                controlsSizing=region.controls;show(mediaInfo,region.infoHeight>0);place(mediaInfo,x,y,dp(region.infoWidth),dp(region.infoHeight));
                x+=dp(region.keyX);y+=dp(region.keyY);w=dp(region.keyWidth);h=dp(region.keyHeight);
            }
            boolean column=controlsSizing!=null&&controlsSizing.mode.equals("column");
            boolean expanded=controlsSizing!=null&&controlsSizing.mode.equals("stack");
            int keyHeight=column?h:expanded?Math.min(h,dp(192)):Math.min(h,dp(metrics.controlHeight));
            int rowHeight=column?(keyHeight-space*2)/3:expanded?(keyHeight-space)/2:keyHeight,keyWidth=Math.max(1,expanded?(w-space)/2:(w-space*(keys.size()-1))/keys.size());boolean captions=labels&&rowHeight>=dp(64)&&keyWidth>=dp(48);
            if(captions&&!expanded)keyHeight=Math.min(h,Math.max(dp(76),keyHeight));int rowWidth=w;
            if(keys.size()==1){keyHeight=Math.min(h,Math.min(dp(96),Math.max(dp(64),keyHeight)));rowWidth=Math.min(w,keyHeight);}
            buttons.expanded=expanded;buttons.column=column;buttons.media=kind.equals("media");buttons.space=space;buttons.contentWidth=Math.max(rowWidth,controlsSizing!=null&&!controlsSizing.fits?dp(controlsSizing.requiredWidth):0);buttons.contentHeight=Math.max(keyHeight,controlsSizing!=null&&!controlsSizing.fits?dp(controlsSizing.requiredHeight):0);
            controlScroll.setVerticalScrollBarEnabled(controlsSizing!=null&&!controlsSizing.fits);controlRowScroll.setHorizontalScrollBarEnabled(controlsSizing!=null&&!controlsSizing.fits);
            int previous=NO_ID;int[] order=column&&kind.equals("volume")?VOLUME_COLUMN_ORDER:expanded?(kind.equals("media")?MEDIA_ORDER:VOLUME_ORDER):ROW_ORDER;
            for(int index:order)if(index<keys.size()){keys.get(index).setAccessibilityTraversalAfter(previous);previous=keys.get(index).getId();}
            for(int i=0;i<keys.size();i++){
                LinearLayout key=keys.get(i);boolean broad=column||expanded&&i==1;key.setOrientation(broad?LinearLayout.HORIZONTAL:LinearLayout.VERTICAL);show(key.getChildAt(1),captions);key.setPadding(dp(3),dp(8),dp(3),dp(8));
                int glyph=dp(column?24:metrics.compact?22:broad&&kind.equals("media")?36:keyWidth>=dp(72)?30:26);linear(key.getChildAt(0),glyph,glyph,0,0,0);
                TextView caption=(TextView)key.getChildAt(1);linear(caption,broad?-2:-1,-2,0,broad?dp(8):0,0);LinearLayout.LayoutParams cp=(LinearLayout.LayoutParams)caption.getLayoutParams();int margin=broad?0:dp(6);if(cp.topMargin!=margin){cp.topMargin=margin;caption.setLayoutParams(cp);}
                int actualHeight=column?(keyHeight-space*(keys.size()-1))/keys.size():expanded?(keyHeight-space)/2:keyHeight;
                int textBudget=Math.max(0,actualHeight-dp(16)-(broad?0:glyph+margin));
                show(caption,captions&&textBudget>=caption.getLineHeight());lines(caption,broad?1:Math.max(1,Math.min(2,textBudget/Math.max(1,caption.getLineHeight()))));
            }
            place(controlScroll,x+(w-rowWidth)/2,aligned(y,h,keyHeight),rowWidth,keyHeight);return;
        }
        boolean circle=metric&&plot.percent&&presentation.equals("ring")&&h>=dp(72),side=circle&&metrics.horizontal&&w>=dp(208);
        plot.ring=circle;plot.ringLabel=!side;
        if(circle){
            int diameter=Math.min(h,side?(w-space)/2:w);if(side){show(reading,true);int readingWidth=w-diameter-space;configureReading(readingWidth,h,metrics.numberSize,false);place(reading,x,aligned(y,h,Math.min(h,dp(metrics.numberSize*1.25f))),readingWidth,Math.min(h,dp(metrics.numberSize*1.25f)));place(plot,x+w-diameter,y+(h-diameter)/2,diameter,diameter);}else{show(reading,false);place(plot,x+(w-diameter)/2,aligned(y,h,diameter),diameter,diameter);}return;
        }
        int chart=plot.getVisibility()==VISIBLE?(presentation.equals("history")?Math.min(Math.max(0,h-dp(20)-space),Math.max(dp(12),Math.round(h*chartHeight/100f))):dp(metrics.compact?8:12)):0;
        int readingHeight=Math.max(1,h-(chart>0?chart+space:0));
        if(chart>0)place(plot,x,y+h-chart,w,chart);
        int readingMax=customValue>0?customValue:metrics.numberSize;
        int natural=Math.min(readingHeight,dp(readingMax*(stackedClock?2.4f:1f)*(clock&&unit.getText().length()==0&&value.getText().length()>12?2.1f:1.3f)+(metrics.narrow&&unit.getVisibility()==VISIBLE?18:0)));
        lines(value,stackedClock?2:clock&&unit.getText().length()==0&&value.getText().length()>12?2:1);configureReading(w,natural,readingMax,metrics.narrow);place(reading,x,aligned(y,readingHeight,natural),w,natural);
    }
    private void layoutAction(int x,int y,int w,int h,int space,HubTileMetrics metrics){
        boolean iconOnly=variant.equals("action-icon");
        boolean showName=appliedLabel;
        show(header,showName);
        show(title,showName);
        if(iconOnly){
            title.setGravity(Gravity.CENTER);
            guard.setGravity(Gravity.CENTER);
            show(note,false);
        }
        int badge=showIcon?Math.min(dp(customIcon>0?customIcon+16:metrics.badgeSize),Math.min(w,h)):0;int textX=x,textWidth=w;
        boolean row=!variant.equals("action-icon")&&(variant.equals("action-capsule")||metrics.horizontal||metrics.compact)&&w>=badge+space*2+dp(48);
        title.setTextSize(customTitle>0?customTitle:font.equals("large")?20:font.equals("small")?14:metrics.narrow?15:17);
        lines(title,row?1:2);lines(value,1);lines(guard,1);
        boolean hasHint=guard.getVisibility()==VISIBLE;
        if(!row&&(showName||hasHint)){
            int reserve=wrap(title,w,h)+wrap(guard,w,h)+(showName&&hasHint?space:0);
            badge=Math.min(badge,Math.max(0,h-reserve-space*2));
        }
        if(badge<dp(24))badge=0;
        show(actionIcon,showIcon&&badge>0);
        if(row&&badge>0){place(actionIcon,x,y+(h-badge)/2,badge,badge);textX+=badge+space*2;textWidth=Math.max(1,w-badge-space*2);}
        int available=Math.max(0,h-(!row&&badge>0?badge+space*2:0));
        int hint=wrap(guard,textWidth,available);
        int titleBudget=Math.max(0,available-hint-(hint>0&&showName?space:0));
        if(wrap(title,textWidth,h)>titleBudget)lines(title,1);
        int titleHeight=wrap(header,textWidth,titleBudget);
        int total=titleHeight+hint+(titleHeight>0&&hint>0?space:0);
        int status=wrap(reading,textWidth,Math.min(Math.max(0,available-total-(total>0?space:0)),dp(20)));
        if(status>0)total+=status+(total>0?space:0);
        int caption=wrap(note,textWidth,Math.max(0,available-total-(total>0?space:0)));
        if(caption>0&&caption<note.getLineHeight())caption=0;
        if(caption>0)total+=caption+(total>0?space:0);
        show(note,caption>0);show(guard,hint>0);show(reading,status>0);
        if(!row&&badge>0)total+=badge+(total>0?space*2:0);
        int top=aligned(y,h,total);
        if(!row&&badge>0){place(actionIcon,iconOnly||align==Gravity.CENTER_HORIZONTAL?x+(w-badge)/2:x,top,badge,badge);top+=badge+space*2;}
        place(header,textX,top,textWidth,titleHeight);top+=titleHeight;
        if(status>0){if(titleHeight>0)top+=space;configureReading(textWidth,status,14,false);place(reading,textX,top,textWidth,status);top+=status;}
        if(caption>0){if(titleHeight+status>0)top+=space;place(note,textX,top,textWidth,caption);top+=caption;}
        if(hint>0)place(guard,textX,top+(titleHeight+status+caption>0?space:0),textWidth,hint);
    }
    private void layoutVolume(int width,int height,int padding){
        float density=getResources().getDisplayMetrics().density;
        float titleHeight=appliedLabel||showIcon?Math.max(16,(float)Math.ceil(title.getTextSize()*1.2f/density)):0;
        float footer=note.length()>0?Math.max(16,(float)Math.ceil(note.getTextSize()*1.2f/density)):0;
        HubVolumeLayout layout=new HubVolumeLayout(width/density,height/density,padding/density,titleHeight,footer,variant.equals("volume-column"),!keys.isEmpty());
        int pad=dp(layout.inset),contentWidth=Math.max(0,width-pad*2);
        show(header,layout.header>0);show(title,appliedLabel);show(icon,showIcon);show(note,layout.caption>0);show(reading,false);show(plot,false);show(guard,false);
        place(header,pad,pad,contentWidth,dp(layout.header));note.setMaxLines(1);place(note,pad,height-pad-dp(layout.caption),contentWidth,dp(layout.caption));
        show(volumeSlider,true);volumeSlider.orientation(layout.column);
        int sliderX=dp(layout.column?layout.x:layout.x+layout.keyWidth+(keys.isEmpty()?0:8));
        int sliderY=layout.column?dp(layout.y):dp(layout.y)+(height-pad-dp(layout.caption+(layout.caption>0?8:0))-dp(layout.y)-dp(layout.sliderHeight))/2;
        place(volumeSlider,sliderX,sliderY,dp(layout.sliderWidth),dp(layout.sliderHeight));
        show(controlScroll,!keys.isEmpty());if(keys.isEmpty())return;
        buttons.expanded=buttons.column=false;buttons.space=0;buttons.contentWidth=dp(layout.keyWidth);buttons.contentHeight=dp(layout.keyHeight);
        controlScroll.setVerticalScrollBarEnabled(false);controlRowScroll.setHorizontalScrollBarEnabled(false);
        for(LinearLayout key:keys){
            key.setOrientation(LinearLayout.VERTICAL);key.setGravity(Gravity.CENTER);key.setPadding(0,0,0,0);TextView caption=(TextView)key.getChildAt(1);
            boolean label=labels&&dp(layout.keyHeight)>=dp(21)+caption.getLineHeight();show(caption,label);lines(caption,1);linear(caption,-1,-2,0,0,0);LinearLayout.LayoutParams cp=(LinearLayout.LayoutParams)caption.getLayoutParams();if(cp.topMargin!=dp(3)){cp.topMargin=dp(3);caption.setLayoutParams(cp);}
            int size=Math.min(dp(label?18:24),Math.min(dp(layout.keyWidth),dp(layout.keyHeight)));linear(key.getChildAt(0),size,size,0,0,0);
        }
        place(controlScroll,dp(layout.keyX),dp(layout.keyY),dp(layout.keyWidth),dp(layout.keyHeight));
    }
    private final android.graphics.Rect muteHit=new android.graphics.Rect();
    private View muteTarget;
    @Override protected void onLayout(boolean changed,int l,int t,int r,int b){
        for(var entry:boxes.entrySet()){
            android.graphics.Rect rect=entry.getValue();
            entry.getKey().layout(rect.left,rect.top,rect.right,rect.bottom);
        }
        updateMuteTarget();
    }
    private void updateMuteTarget(){
        View mute=hasVolumeSlider&&keys.size()==1&&keys.get(0).isEnabled()?keys.get(0):null;
        if(mute!=null&&getScaleX()>0){
            android.graphics.Rect hit=new android.graphics.Rect();
            controlScroll.getHitRect(hit);
            int target=(int)Math.ceil(dp(48)/getScaleX());
            if(hit.width()<target||hit.height()<target){
                int right=volumeSlider.vertical?getWidth():(volumeSlider.getLeft()+hit.right)/2;
                int top=volumeSlider.vertical?(volumeSlider.getBottom()+hit.top)/2:0;
                int width=Math.min(right,Math.max(target,hit.width()));
                int height=Math.min(getHeight()-top,Math.max(target,hit.height()));
                int left=Math.max(0,Math.min(right-width,hit.centerX()-width/2));
                int y=Math.max(top,Math.min(getHeight()-height,hit.centerY()-height/2));
                hit.set(left,y,left+width,y+height);
                if(mute!=muteTarget||!hit.equals(muteHit)){
                    muteTarget=mute;muteHit.set(hit);
                    setTouchDelegate(new android.view.TouchDelegate(hit,mute));
                }
                return;
            }
        }
        if(muteTarget!=null){muteTarget=null;muteHit.setEmpty();setTouchDelegate(null);}
    }
    @Override public void onInitializeAccessibilityNodeInfo(android.view.accessibility.AccessibilityNodeInfo info){super.onInitializeAccessibilityNodeInfo(info);if(isClickable()||isLongClickable())info.setClassName(android.widget.Button.class.getName());}
    private String boundAction="";
    private boolean boundHold;
    void update(JSONObject data,boolean night){update(data,HubBoardStyle.resolve(null));}
    void update(JSONObject data,HubBoardStyle next){
        design=next;dark=design.dark;
        String signature=design.signature+":"+columns+":"+rows+":"+data;if(signature.equals(applied))return;applied=signature;cachedControls=null;appliedInnerRadius=-1;
        widgetId=data.optString("id");kind=data.optString("status");font=data.optString("fontSize","normal");presentation=data.optString("presentation","value");JSONObject options=data.optJSONObject("options");if(options==null)options=new JSONObject();variant=options.optString("variant");controlLayout=options.optString("controlLayout","auto");buttonShape=options.optString("buttonShape","rounded");customPadding=options.optInt("padding",-1);customValue=options.optInt("valueFontSize",-1);customTitle=options.optInt("titleFontSize",-1);customIcon=options.optInt("actionIconSize",-1);chartHeight=options.optInt("chartHeight",48);vertical=options.optString("verticalAlign","center");setTag(data.optString("align"));
        boolean bare=!options.optString("surface","filled").equals("filled");
        int ink=bare?design.canvasInk:design.ink,muted=bare?design.canvasMuted:design.muted,fill=design.toneSurface(data.optString("color"));accent=design.toneAccent(data.optString("color"));
        boolean warning=data.optBoolean("warning"),enabled=data.optBoolean("enabled",true),interactive=!data.optString("actionId").isEmpty(),actionKind=kind.equals("action"),text=kind.equals("text");if(warning)accent=dark?0xffffcd85:0xff975a00;
        fill=customColor(options,"backgroundColor",fill);ink=customColor(options,"textColor",ink);muted=customColor(options,"mutedColor",muted);accent=customColor(options,"accentColor",accent);
        int border=accent;
        int radius=options.optInt("cornerRadius",design.radius);cornerRadius=radius;int end=options.has("backgroundColor")||design.customSurface?fill:HubBoardStyle.mix(fill,design.canvas,design.gradient);String styleKey=design.signature+":"+radius+":"+end+":"+fill+":"+border+":"+options.optString("surface")+":"+interactive+":"+dark+":"+design.hasBorder(options.optString("surface","filled"),options);
        if(!styleKey.equals(backgroundStyle)){backgroundStyle=styleKey;GradientDrawable background=UiStyle.shape(getContext(),!options.optString("surface","filled").equals("filled")?android.graphics.Color.TRANSPARENT:fill,radius);if(!bare&&end!=fill){background.setOrientation(GradientDrawable.Orientation.TL_BR);background.setColors(new int[]{fill,end});}background.setStroke(design.hasBorder(options.optString("surface","filled"),options)?dp(1):0,border);setElevation(0);setBackground(interactive?new RippleDrawable(ColorStateList.valueOf(dark?0x22ffffff:0x142868e8),background,null):background);}
        appliedLabel=data.optBoolean("showLabel",true);showIcon=options.optBoolean("showIcon",true);labels=options.optBoolean("showControlLabels");guarded=data.optBoolean("guarded");prefix=data.optBoolean("unitBefore");
        title.setText(data.optString("label"));title.setTextColor(actionKind?ink:muted);title.setTextSize(customTitle>0?customTitle:font.equals("large")?14:12);title.setTypeface(Typeface.create("sans-serif-medium",Typeface.NORMAL));
        icon.setImageDrawable(headerIconCache.get(data.optString("icon"),accent,dp(18)));actionIcon.setImageDrawable(actionIconCache.get(data.optString("icon"),accent,dp(36)));int iconInset=dp(customIcon>0?8:12);actionIcon.setPadding(iconInset,iconInset,iconInset,iconInset);actionIcon.setBackground(UiStyle.shape(getContext(),blend(fill,accent,.12f),18));
        hasVolumeSlider=kind.equals("volume")&&data.optJSONObject("slider")!=null;String detail=data.optString("detail"),unitText=data.optString("unit"),secondary=data.optString("secondary");if(kind.equals("metric")&&!data.optString("hint").isEmpty())secondary=secondary.isEmpty()?data.optString("hint"):data.optString("hint")+"\n"+secondary;
        rawDetail=detail;stackedDetail=kind.equals("clock")?detail.replaceFirst(":","\n"):detail;value.setText(detail);
        String family=switch(options.optString("fontFamily",design.fontFamily)){case "rounded"->"sans-serif-rounded";case "serif"->"serif";case "mono"->"monospace";default->"sans-serif";};int weight=options.optInt("fontWeight",500);Typeface face=android.os.Build.VERSION.SDK_INT>=28?Typeface.create(Typeface.create(family,Typeface.NORMAL),weight,false):Typeface.create(family,weight>=600?Typeface.BOLD:Typeface.NORMAL);value.setTypeface(face);title.setTypeface(face);unit.setTypeface(face);note.setTypeface(face);guard.setTypeface(face);value.setTextColor(warning||actionKind?accent:ink);unit.setText(unitText);unit.setTextColor(muted);show(unit,!unitText.isEmpty());note.setText(kind.equals("media")?options.optString("subtitle"):secondary);note.setTextColor(muted);guard.setText(data.optString("hint"));guard.setTextColor(accent);
        mediaInfo.update(data.optJSONObject("media"),options,secondary,ink,muted,accent,face,Math.max(0,radius-Math.max(4,customPadding)));
        volumeSlider.typography(face,font.equals("small")?.82f:font.equals("large")?1.18f:1);volumeSlider.update(data.optJSONObject("slider"),accent,ink,blend(fill,accent,.09f));if(hasVolumeSlider&&data.optJSONObject("slider").has("value"))note.setText(options.optString("subtitle"));
        overflow=options.optString("textOverflow","fit");bodyStyle=options.optString("textStyle","body");bodyScroll.setVerticalScrollBarEnabled(overflow.equals("scroll"));bodyScroll.setVerticalFadingEdgeEnabled(overflow.equals("scroll"));bodyScroll.setFadingEdgeLength(dp(12));bodyScroll.setImportantForAccessibility(text&&overflow.equals("scroll")?IMPORTANT_FOR_ACCESSIBILITY_AUTO:IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        if(!body.getText().toString().equals(text?detail:""))body.setText(text?detail:"");body.setTextColor(ink);body.setTypeface(bodyStyle.equals("mono")?Typeface.MONOSPACE:face,bodyStyle.equals("heading")?Typeface.BOLD:Typeface.NORMAL);body.setEllipsize(overflow.equals("scroll")?null:TextUtils.TruncateAt.END);
        plot.ink=ink;plot.muted=muted;plot.face=face;plot.update(data,accent,false);setAlpha(enabled?1f:.55f);
        boolean hold=actionKind&&options.optString("activation","tap").equals("hold");
        String nextAction=enabled?data.optString("actionId"):"";
        if(!boundAction.equals(nextAction)||boundHold!=hold){
            if(getParent() instanceof NativeHubTile tile&&tile.getParent() instanceof NativeHubGrid board)board.cancelTileTouch(tile);
            cancelPendingInputEvents();
            setPressed(false);
            boundAction=nextAction;boundHold=hold;
        }
        setEnabled(enabled);
        boolean actionable=!boundAction.isEmpty();
        setOnClickListener(actionable&&!hold?v->action.accept(boundAction,null):null);
        setOnLongClickListener(actionable&&hold?v->{action.accept(boundAction,null);return true;}:null);
        setClickable(actionable&&!hold);setLongClickable(actionable&&hold);setFocusable(actionable);
        setContentDescription(data.optString("accessibilityLabel",data.optString("label")+" "+detail+" "+unitText+" "+secondary+" "+data.optString("hint")));
        JSONArray children=data.optJSONArray("children");StringBuilder ids=new StringBuilder();if(children!=null)for(int i=0;i<Math.min(3,children.length());i++)ids.append(children.optJSONObject(i).optString("id")).append(';');
        if(!ids.toString().equals(controls)){controls=ids.toString();buttons.removeAllViews();keys.clear();if(children!=null)for(int i=0;i<Math.min(3,children.length());i++){
            LinearLayout key=new LinearLayout(getContext());key.setOnTouchListener(new HubButtonTouch());key.setOrientation(LinearLayout.VERTICAL);key.setGravity(Gravity.CENTER);key.setMinimumHeight(dp(48));key.setId(View.generateViewId());key.setFocusable(true);key.setAccessibilityDelegate(new View.AccessibilityDelegate(){@Override public void onInitializeAccessibilityNodeInfo(View host,android.view.accessibility.AccessibilityNodeInfo info){super.onInitializeAccessibilityNodeInfo(host,info);info.setClassName(android.widget.Button.class.getName());}});
            android.widget.ImageView symbol=new android.widget.ImageView(getContext());key.addView(symbol,new LinearLayout.LayoutParams(dp(26),dp(26)));TextView caption=label(11);caption.setGravity(Gravity.CENTER);caption.setMaxLines(2);caption.setEllipsize(TextUtils.TruncateAt.END);LinearLayout.LayoutParams captionParams=new LinearLayout.LayoutParams(-1,-2);captionParams.topMargin=dp(6);key.addView(caption,captionParams);keys.add(key);buttons.addView(key,new LinearLayout.LayoutParams(0,-2,1));
        }}
        for(int i=0;i<keys.size();i++){
            JSONObject child=children.optJSONObject(i);LinearLayout key=keys.get(i);boolean primary=kind.equals("media")&&child.optString("id").endsWith("-1")||kind.equals("volume")&&child.optBoolean("selected");int onAccent=HubBoardStyle.readable(accent,design.onAccent),color=primary?onAccent:accent;
            ((android.widget.ImageView)key.getChildAt(0)).setImageDrawable(NativeIcon.of(child.optString("icon"),color,dp(30)));TextView caption=(TextView)key.getChildAt(1);caption.setText(child.optString("label"));caption.setTypeface(face);caption.setTextColor(primary?onAccent:ink);caption.setTextSize(font.equals("large")?12:11);key.setContentDescription(child.optString("label"));
            String keyStyle=buttonShape+":"+primary+":"+accent+":"+fill+":"+keys.size();if(!keyStyle.equals(key.getTag())){key.setTag(keyStyle);GradientDrawable background=UiStyle.shape(getContext(),primary?accent:blend(fill,accent,.09f),buttonShape.equals("pill")?48:buttonShape.equals("square")?4:primary&&keys.size()==1?48:18);key.setBackground(new RippleDrawable(ColorStateList.valueOf(dark?0x22ffffff:0x142868e8),background,null));}
            String actionId = child.optString("actionId");
            boolean available = enabled && child.optBoolean("enabled", true) && !actionId.isEmpty();
            if (key.isEnabled() && !available) {
                long now = android.os.SystemClock.uptimeMillis();
                android.view.MotionEvent cancel = android.view.MotionEvent.obtain(now, now, android.view.MotionEvent.ACTION_CANCEL, 0, 0, 0);
                try { key.dispatchTouchEvent(cancel); } finally { cancel.recycle(); }
                key.cancelPendingInputEvents();
                key.setPressed(false);
            }
            key.setSelected(child.optBoolean("selected"));
            key.setEnabled(available);
            key.setFocusable(available);
            key.setOnClickListener(available ? v -> action.accept(actionId, null) : null);
            key.setClickable(available);
            key.setAlpha(available ? 1f : .4f);
        }
        boolean grouped=!keys.isEmpty()||text&&overflow.equals("scroll");setImportantForAccessibility(grouped?IMPORTANT_FOR_ACCESSIBILITY_NO:IMPORTANT_FOR_ACCESSIBILITY_YES);for(View child:new View[]{header,reading,plot,note,guard,actionIcon})child.setImportantForAccessibility(grouped?IMPORTANT_FOR_ACCESSIBILITY_AUTO:IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        requestLayout();
    }
    private static int customColor(JSONObject options,String key,int fallback){String value=options.optString(key);return value.matches("#[0-9a-fA-F]{6}")?android.graphics.Color.parseColor(value):fallback;}
    private static int blend(int background,int foreground,float amount){int r=Math.round(android.graphics.Color.red(background)*(1-amount)+android.graphics.Color.red(foreground)*amount),g=Math.round(android.graphics.Color.green(background)*(1-amount)+android.graphics.Color.green(foreground)*amount),b=Math.round(android.graphics.Color.blue(background)*(1-amount)+android.graphics.Color.blue(foreground)*amount);return android.graphics.Color.rgb(r,g,b);}
}
