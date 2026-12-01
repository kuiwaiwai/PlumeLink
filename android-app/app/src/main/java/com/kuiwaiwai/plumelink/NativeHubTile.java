package com.kuiwaiwai.plumelink;

import android.content.Context;
import android.widget.FrameLayout;
import org.json.JSONObject;
import java.util.function.BiConsumer;

final class NativeHubTile extends FrameLayout {
    final BiConsumer<String,Object> action;
    String widgetId="",renderer="";int column,row,columns,rows;
    android.graphics.RectF flowFrame;
    private android.view.View content;
    private int radius,shadow,designWidth,designHeight;private float contentScale=1;
    private float boardScale;
    void layoutScale(float scale){if(boardScale!=scale){boardScale=scale;forceLayout();}}
    NativeHubTile(Context context,BiConsumer<String,Object> action){super(context);this.action=action;setClipToOutline(true);setOutlineProvider(new android.view.ViewOutlineProvider(){@Override public void getOutline(android.view.View view,android.graphics.Outline outline){outline.setRoundRect(0,0,view.getWidth(),view.getHeight(),UiStyle.dp(getContext(),radius)*contentScale);}});}
    void update(JSONObject data,boolean dark){update(data,HubBoardStyle.resolve(null));}
    void lookAtBoardPoint(float x,float y){
        if(content instanceof NativeHubPet pet)pet.lookAt(HubCompanionLook.coordinate(x,getLeft()+content.getTranslationX(),contentScale),HubCompanionLook.coordinate(y,getTop()+content.getTranslationY(),contentScale));
    }
    void update(JSONObject data,HubBoardStyle design){
        widgetId=data.optString("id");String kind=data.optString("status");JSONObject options=data.optJSONObject("options");String variant=options==null?"":options.optString("variant");
        int oldRadius=radius;
        boolean date=kind.equals("clock")&&data.optString("clockFormat").equals("date");radius=options==null?design.radius:options.optInt("cornerRadius",design.radius);shadow=options!=null&&!options.optString("surface","filled").equals("filled")?0:design.shadow;
        if(oldRadius!=radius)invalidateOutline();
        String next=java.util.Arrays.asList("calendar","countdown","dpad").contains(kind)?"utility":kind.equals("image")?"image":kind.equals("pet")?"pet":kind.equals("media")?"media":kind.equals("volume")||kind.equals("action")&&!java.util.Arrays.asList("action-deck","action-keys","action-list").contains(variant)||kind.equals("clock")&&variant.equals("clock-dial")&&!date||kind.equals("text")&&!variant.equals("text-checklist")?"legacy":"dashboard";
        if(!next.equals(renderer)){removeAllViews();renderer=next;content=next.equals("utility")?new NativeHubUtilityCard(getContext(),action):next.equals("image")?new NativeHubImage(getContext()):next.equals("pet")?new NativeHubPet(getContext()):next.equals("media")?new NativeHubMediaCard(getContext(),action):next.equals("legacy")?new NativeHubLegacyCard(getContext(),action):new NativeHubDashboardCard(getContext(),action);addView(content,new LayoutParams(-1,-1));}
        if(content instanceof NativeHubLegacyCard legacy){legacy.columns=columns;legacy.rows=rows;legacy.update(data,design);}else if(content instanceof NativeHubPanel panel)panel.update(data,design);else if(content instanceof NativeHubPet pet)pet.update(data,design);else if(content instanceof NativeHubImage image)image.update(data,design);
    }
    @Override protected void onMeasure(int widthSpec,int heightSpec){
        int width=MeasureSpec.getSize(widthSpec),height=MeasureSpec.getSize(heightSpec);setMeasuredDimension(width,height);if(content==null)return;
        float previousScale=contentScale;
        if(boardScale>0){contentScale=boardScale;designWidth=HubGridMetrics.contentExtent(width,contentScale);designHeight=HubGridMetrics.contentExtent(height,contentScale);}
        else{designWidth=UiStyle.dp(getContext(),Math.max(1,columns)*HubGridMetrics.UNIT);designHeight=UiStyle.dp(getContext(),Math.max(1,rows)*HubGridMetrics.UNIT);contentScale=Math.min(width/(float)designWidth,height/(float)designHeight);}
        content.setPivotX(0);content.setPivotY(0);content.setScaleX(contentScale);content.setScaleY(contentScale);
        content.setTranslationX((width-designWidth*contentScale)/2);content.setTranslationY((height-designHeight*contentScale)/2);
        if(previousScale!=contentScale)content.forceLayout();
        content.measure(MeasureSpec.makeMeasureSpec(designWidth,MeasureSpec.EXACTLY),MeasureSpec.makeMeasureSpec(designHeight,MeasureSpec.EXACTLY));setElevation(UiStyle.dp(getContext(),shadow)*contentScale);if(previousScale!=contentScale)invalidateOutline();
    }
    @Override protected void onLayout(boolean changed,int l,int t,int r,int b){if(content!=null)content.layout(0,0,designWidth,designHeight);}
}
