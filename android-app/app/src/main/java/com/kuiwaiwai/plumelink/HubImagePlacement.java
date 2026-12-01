package com.kuiwaiwai.plumelink;

final class HubImagePlacement {
    static float[] frame(float width,float height,float imageWidth,float imageHeight,boolean contain,int zoom,int offsetX,int offsetY){
        if(!Float.isFinite(width)||!Float.isFinite(height)||!Float.isFinite(imageWidth)||!Float.isFinite(imageHeight)||width<=0||height<=0||imageWidth<=0||imageHeight<=0)return new float[]{0,0,0,0};
        float fit=contain?Math.min(width/imageWidth,height/imageHeight):Math.max(width/imageWidth,height/imageHeight);
        float scale=fit*Math.max(25,Math.min(400,zoom))/100f,w=imageWidth*scale,h=imageHeight*scale;
        return new float[]{(width-w)/2+width*Math.max(-100,Math.min(100,offsetX))/100f,(height-h)/2+height*Math.max(-100,Math.min(100,offsetY))/100f,w,h};
    }
    private HubImagePlacement(){}
}
