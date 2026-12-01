package com.kuiwaiwai.plumelink;

final class HubReadingMetrics {
    final boolean ring;
    final float caption,number,chart,gap;
    HubReadingMetrics(float width,float height,float scale,String presentation,boolean hasCaption,int chartPercent,boolean segmented){
        width=Math.max(0,width);height=Math.max(0,height);scale=Math.max(.8f,Math.min(2,Float.isFinite(scale)?scale:1));
        gap=6;caption=hasCaption&&height>=64*scale?Math.min(30*scale,height/4):0;
        ring=presentation.equals("ring")&&width>=88*scale&&height-caption-(caption>0?gap:0)>=88*scale;
        float remaining=Math.max(0,height-caption-(caption>0?gap:0));
        boolean bar=presentation.equals("bar")||presentation.equals("ring");
        float requested=presentation.equals("value")?0:bar?segmented?18:8:Math.max(12,height*Math.max(10,Math.min(80,chartPercent))/100);
        float candidate=ring?0:Math.max(0,Math.min(requested,remaining-32*scale-gap)),minimum=bar?8:12;
        chart=candidate>=minimum?candidate:0;
        number=Math.max(0,remaining-(chart>0?chart+gap:0));
    }
}
