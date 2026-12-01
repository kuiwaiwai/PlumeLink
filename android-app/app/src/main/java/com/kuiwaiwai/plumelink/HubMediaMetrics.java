package com.kuiwaiwai.plumelink;

final class HubMediaMetrics {
    static final class Regions {
        final boolean side;
        final HubControlMetrics controls;
        final float infoWidth,infoHeight,keyX,keyY,keyWidth,keyHeight;
        Regions(float width,float height,int count,String layout,boolean focus){
            controls=new HubControlMetrics(width,height,count,0,layout,false);
            side=controls.fits&&controls.mode.equals("row")&&height<=128&&width>=controls.requiredWidth+112;
            keyHeight=side?Math.min(height,64):Math.min(height,Math.max(controls.requiredHeight,focus?64:controls.mode.equals("row")?56:controls.requiredHeight));
            float remaining=height-keyHeight-8;
            infoWidth=side?width-controls.requiredWidth-8:remaining>=36?width:0;infoHeight=side?height:remaining>=36?remaining:0;
            keyX=side?width-controls.requiredWidth:0;keyY=side?(height-keyHeight)/2:infoHeight>0?height-keyHeight:(height-keyHeight)/2;keyWidth=side?controls.requiredWidth:width;
        }
    }
    static final class Information {
        final int time,cover;
        final boolean stacked,artistVisible,sourceVisible;
        final float copyX,copyY,copyWidth,copyHeight;
        Information(float width,float height,boolean artwork,boolean artist,boolean source,boolean timeline){
            time=timeline&&height>=92?28:0;float available=Math.max(0,height-(time>0?time+8:0));
            cover=artwork&&width>=176&&available>=64?(int)Math.min(128,Math.min(available,Math.floor(width*.35))):artwork&&width>=72&&available>=156?(int)Math.min(112,Math.min(width,available-60)):0;
            stacked=cover>0&&width<176;copyX=cover>0&&!stacked?cover+12:0;copyY=stacked?cover+8:0;copyWidth=cover>0&&!stacked?width-cover-12:width;copyHeight=Math.max(0,available-(stacked?cover+8:0));
            artistVisible=artist&&copyHeight>=44;sourceVisible=source&&copyHeight>=(artistVisible?68:44);
        }
    }
    private HubMediaMetrics(){}
}
