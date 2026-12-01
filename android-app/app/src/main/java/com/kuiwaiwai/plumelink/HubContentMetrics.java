package com.kuiwaiwai.plumelink;

final class HubContentMetrics {
    static int keyTarget(float scale){
        return scale>0&&Float.isFinite(scale)?Math.max(48,(int)Math.ceil(48d/scale)):48;
    }
    private static int keyColumns(float width,int count,boolean list,boolean dock,int target){
        return list?1:Math.max(1,Math.min(Math.min(dock?count:2,count),(int)Math.floor((width+6)/(target+6))));
    }
    static int keyMinimumWidth(float width,int count,boolean list,boolean dock,int target){
        int columns=keyColumns(width,count,list,dock,target);
        return columns*target+(columns-1)*6;
    }
    static final class Keys {
        final int columns,rows;final float cellHeight;final boolean scrollable;
        Keys(float width,float height,int count,boolean list,boolean dock){
            this(width,height,count,list,dock,48);
        }
        Keys(float width,float height,int count,boolean list,boolean dock,int target){
            columns=keyColumns(width,count,list,dock,target);
            rows=Math.max(1,(int)Math.ceil((float)count/columns));
            int visible=Math.min(rows,Math.max(1,(int)Math.floor((height+6)/(target+6))));
            scrollable=rows>visible;
            float spare=Math.max(0,height-visible*target-(visible-1)*6);
            float peek=target>48&&scrollable&&spare>=12?Math.min(18,spare):0;
            cellHeight=Math.max(0,(height-peek-6*(visible-1))/visible);
        }
    }
    static final class Controls {
        final float inset,width,height,header,footer;
        Controls(float w,float h,float padding,boolean title,float titleHeight,boolean caption){
            this(w,h,padding,title,titleHeight,caption,48,48);
        }
        Controls(float w,float h,float padding,boolean title,float titleHeight,boolean caption,float minimumWidth,float minimumHeight){
            inset=Math.max(0,Math.min(padding,Math.min((w-minimumWidth)/2,(h-minimumHeight)/2)));
            float inner=Math.max(0,h-inset*2);width=Math.max(0,w-inset*2);
            header=title&&inner>=minimumHeight+titleHeight+5?titleHeight:0;
            float available=inner-(header>0?header+5:0);
            footer=caption&&available>=minimumHeight+22?Math.min(32,available-minimumHeight-6):0;
            height=Math.max(0,available-(footer>0?footer+4:0));
        }
    }
    static final class Timer {
        final Controls frame;
        final boolean beside;
        final int columns;
        final float controlsWidth, controlsHeight, copyWidth, copyHeight;

        Timer(float width,float height,float padding,boolean title,float titleHeight,boolean caption,int target){
            float pair=2*target+6;
            beside=height<Math.max(96,target+42)&&width>=target+52;
            float labelWidth=beside?52:0;
            columns=width>=pair+labelWidth?2:1;
            float keysWidth=columns==2?pair:target;
            frame=new Controls(width,height,padding,title&&!beside&&height>=144,titleHeight,caption&&!beside,
                    keysWidth+labelWidth,beside?target:target+42);
            controlsWidth=beside?keysWidth:frame.width;
            float rowsHeight=columns==2?target:pair;
            controlsHeight=Math.min(rowsHeight,beside?frame.height:Math.min(frame.height,Math.max(target,frame.height-42)));
            copyWidth=beside?Math.max(0,frame.width-controlsWidth-8):frame.width;
            copyHeight=beside?frame.height:Math.max(0,frame.height-controlsHeight-8);
        }
    }
    static final class Clock {
        final boolean stacked,beside;final float world,date,number;
        Clock(float width,float height,float scale,String variant,boolean hasDate){
            stacked=variant.equals("clock-stack")&&height>=112*scale&&height>width*.9f;
            boolean paired=variant.equals("clock-world");
            beside=paired&&(width>=height*1.2f||height<80*scale);
            date=hasDate&&height>=(paired?(beside?80:130):64)*scale?Math.min(30*scale,height/4):0;
            float available=Math.max(0,height-(date>0?date+6:0));
            number=paired&&!beside?Math.max(0,(available-8)/2):available;
            world=paired?number:0;
        }
    }
}
