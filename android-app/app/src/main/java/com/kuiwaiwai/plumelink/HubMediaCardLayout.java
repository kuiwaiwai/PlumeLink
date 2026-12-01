package com.kuiwaiwai.plumelink;

final class HubMediaCardLayout {
    private HubMediaCardLayout() {}
    static final class Rect {final float x,y,width,height;Rect(float x,float y,float width,float height){this.x=x;this.y=y;this.width=Math.max(0,width);this.height=Math.max(0,height);}}
    static Rect rect(float x,float y,float w,float h){return new Rect(x,y,w,h);}
    static Rect empty(){return rect(0,0,0,0);}
    static final class Layout {final Rect cover,copy,keys,time;final boolean stacked,side;Layout(Rect cover,Rect copy,Rect keys,Rect time,boolean stacked,boolean side){this.cover=cover;this.copy=copy;this.keys=keys;this.time=time;this.stacked=stacked;this.side=side;}}
    static Layout resolve(float width,float height,float padding,String variant,float share,int count,boolean artwork,boolean timeline){
        return resolve(width,height,padding,variant,share,count,artwork,timeline,48);
    }
    static Layout resolve(float width,float height,float padding,String variant,float share,int count,boolean artwork,boolean timeline,int target){
        float pad=Math.max(0,Math.min(padding,Math.min(Math.min(width,height)/6,(Math.min(width,height)-target)/2))),x=pad,y=pad,w=Math.max(0,width-pad*2),h=Math.max(0,height-pad*2),gap=8;
        if (count == 0) return new Layout(empty(),rect(x,y,w,h),empty(),empty(),false,false);
        int keyCount=Math.max(1,Math.min(3,count));float keyH=Math.min(target,h);boolean transport=variant.equals("media-transport"),editorial=variant.equals("media-editorial")||variant.equals("media-split"),vinyl=variant.equals("media-vinyl");
        boolean side=(transport||!artwork||h<100)&&h<180&&w>=keyCount*target+(transport?108:80);
        if(side){float keyW=keyCount*target,copyW=w-keyW-gap,timeH=timeline&&h>=110?28:0;return new Layout(empty(),rect(x,y,copyW,h-(timeH>0?timeH+4:0)),rect(x+w-keyW,y+(h-keyH)/2,keyW,keyH),timeH>0?rect(x,y+h-timeH,copyW,timeH):empty(),false,true);}
        float keyW=Math.min(width,Math.max(w,keyCount*target));Rect keys=rect((width-keyW)/2,y+h-keyH,keyW,keyH);boolean hasArt=artwork&&!transport;
        if(hasArt&&w<180){float coverSize=Math.min(w,Math.min(h-keyH-38,Math.max(40,Math.round(w*share/100))));if(coverSize>=40)return new Layout(rect(x+(w-coverSize)/2,y,coverSize,coverSize),rect(x,y+coverSize+gap,w,Math.max(0,keys.y-y-coverSize-gap-4)),keys,empty(),true,false);}
        float coverW=hasArt&&w>=180&&h>=100?Math.min(Math.round(w*Math.max(25,Math.min(66,share))/100),w-80-gap):0;boolean fullControls=coverW>0&&w-coverW-gap<keyCount*target;float coverH=fullControls?Math.max(0,h-keyH-4):h;if(vinyl)coverW=Math.min(coverW,coverH);
        float copyW=w-(coverW>0?coverW+gap:0),copyX=coverW>0&&!editorial?x+coverW+gap:x,available=fullControls?coverH:h-keyH-4,timeH=timeline&&available>=74?28:0;
        return new Layout(coverW>0?rect(editorial?x+w-coverW:x,y+(coverH-(vinyl?coverW:coverH))/2,coverW,vinyl?coverW:coverH):empty(),rect(copyX,y,copyW,available-(timeH>0?timeH+4:0)),fullControls||coverW==0?keys:rect(copyX,keys.y,copyW,keyH),timeH>0?rect(copyX,y+available-timeH,copyW,timeH):empty(),false,false);
    }
    static float[] textRows(float height,boolean artist,boolean album,boolean source){float budget=Math.max(0,height)-(height>=64?42:26);int artistH=artist&&budget>=17?17:0;budget-=artistH;int albumH=album&&budget>=16?16:0;budget-=albumH;int sourceH=source&&budget>=16?16:0;return new float[]{sourceH,artistH,albumH,Math.max(0,height-sourceH-artistH-albumH)};}
    static float[] copyRows(float height,float maximum,int lines,boolean artist,boolean album,boolean source,String vertical,float scale){
        float[] rows=textRows(height/scale,artist,album,source);for(int i=0;i<4;i++)rows[i]*=scale;
        rows[3]=height<16*scale?0:Math.min(rows[3],maximum*1.2f*lines*scale);float used=rows[0]+rows[1]+rows[2]+rows[3];
        return new float[]{rows[0],rows[1],rows[2],rows[3],vertical.equals("top")?0:Math.max(0,height-used)/(vertical.equals("bottom")?1:2)};
    }
}
