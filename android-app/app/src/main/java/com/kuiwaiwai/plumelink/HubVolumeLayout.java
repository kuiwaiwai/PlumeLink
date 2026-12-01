package com.kuiwaiwai.plumelink;

final class HubVolumeLayout {
    final boolean column;
    final float inset,header,caption,x,y,width,height,sliderWidth,sliderHeight,keyX,keyY,keyWidth,keyHeight;
    HubVolumeLayout(float outerWidth,float outerHeight,float padding,float title,float footer,boolean preferColumn,boolean mute){
        outerWidth=Math.max(0,outerWidth);outerHeight=Math.max(0,outerHeight);
        column=outerWidth<104||preferColumn&&outerHeight>=104||outerHeight>outerWidth*1.3f&&outerHeight>=160;
        float primary=mute&&column?104:48;
        header=title>0&&outerHeight>=primary+title+8?title:0;
        caption=footer>0&&outerHeight>=primary+header+(header>0?8:0)+footer+8?footer:0;
        float reserved=header+(header>0?8:0)+caption+(caption>0?8:0);
        inset=Math.max(0,Math.min(padding,Math.min((outerWidth-(mute&&!column?104:48))/2,(outerHeight-primary-reserved)/2)));
        float w=Math.max(0,outerWidth-inset*2),h=Math.max(0,outerHeight-inset*2-reserved);
        y=inset+header+(header>0?8:0);
        if(column){
            width=Math.min(80,w);x=(outerWidth-width)/2;height=h;
            keyHeight=mute?Math.min(48,Math.max(0,(h-8)/2)):0;keyWidth=mute?Math.min(48,w):0;
            sliderHeight=Math.max(0,h-keyHeight-(mute?Math.min(8,h):0));sliderWidth=width;
            keyX=(outerWidth-keyWidth)/2;keyY=y+h-keyHeight;
        }else{
            x=inset;width=w;height=Math.min(64,h);
            keyWidth=mute?Math.min(48,Math.max(0,(w-8)/2)):0;keyHeight=mute?Math.min(48,h):0;
            sliderWidth=Math.max(0,w-keyWidth-(mute?Math.min(8,w):0));sliderHeight=height;
            keyX=x;keyY=y+(h-keyHeight)/2;
        }
    }
}
