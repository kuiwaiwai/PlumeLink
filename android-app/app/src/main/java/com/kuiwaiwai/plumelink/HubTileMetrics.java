package com.kuiwaiwai.plumelink;

final class HubTileMetrics {
    final boolean compact,narrow,horizontal,showHeader,showCaption,plotAllowed,stackedClock;
    final int inset,gap,numberSize,badgeSize,controlHeight,headerHeight,captionHeight;
    final String structure;
    HubTileMetrics(float width,float height,String font){this(width,height,font,"",1);}
    HubTileMetrics(float width,float height,String font,String variant,float fontScale){
        width=bound(width,0,8192);height=bound(height,0,8192);fontScale=bound(fontScale,.8f,2);
        structure=HubLayoutPolicy.layout(variant);HubLayoutPolicy.Structure definition=HubLayoutPolicy.get(structure);
        float scale="small".equals(font)?.82f:"large".equals(font)?1.18f:1;
        narrow=width<112;compact=height<120*fontScale;horizontal=width>=180&&width>=height*1.45f;
        inset=Math.round(Math.max(0,Math.min(HubLayoutPolicy.MAXIMUM_INSET,Math.min(definition.inset,Math.min(width/9,height/7)))));
        gap=compact?HubLayoutPolicy.COMPACT_GAP:HubLayoutPolicy.GAP;
        float primary=Math.min(definition.primaryHeight,48)*fontScale;
        headerHeight=(int)Math.ceil(HubLayoutPolicy.HEADER_LINE*fontScale);captionHeight=(int)Math.ceil(HubLayoutPolicy.CAPTION_LINE*fontScale);
        float contentHeight=Math.max(0,height-inset*2);
        showHeader=contentHeight>=primary+gap+headerHeight;
        float afterHeader=contentHeight-(showHeader?headerHeight+gap:0);
        showCaption=afterHeader>=primary+gap+captionHeight;plotAllowed=afterHeader>=primary+gap+HubLayoutPolicy.PLOT_MINIMUM;
        stackedClock=structure.equals("clock.digits")&&height>width*.9f&&height>=112*fontScale;
        numberSize=Math.round(bound(Math.min(width*definition.widthScale,height*definition.heightScale)/fontScale,HubLayoutPolicy.MINIMUM_READING,definition.maximumReading)*scale);
        badgeSize=Math.round(bound(Math.min(width-inset*2,height*.30f),32,72));
        controlHeight=Math.round(bound((height-inset*2-28*fontScale)*.7f,HubLayoutPolicy.TARGET,96));
    }
    static int innerRadius(int radius,int padding,int shortSide){return Math.round(bound(radius-padding,0,Math.min(24,Math.max(0,shortSide)/2f)));}
    private static float bound(float value,float min,float max){return Math.max(min,Math.min(max,Float.isFinite(value)?value:min));}
}
