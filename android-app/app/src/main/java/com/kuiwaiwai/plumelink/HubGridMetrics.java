package com.kuiwaiwai.plumelink;

final class HubGridMetrics {
    static final int UNIT=100;
    final int cell,step,width,height,left,top,gap;
    HubGridMetrics(int availableWidth,int availableHeight,int columns,int rows,int designGap){
        this(availableWidth,availableHeight,columns,rows,designGap,0);
    }
    HubGridMetrics(int availableWidth,int availableHeight,int columns,int rows,int designGap,int minimumCell){
        int minGap=Math.round(designGap*minimumCell/(float)UNIT);
        int minHeight=Math.max(rows*minimumCell+(rows-1)*minGap,
                (int)Math.ceil(minimumCell*(rows+(rows-1)*designGap/(double)UNIT)));
        int layoutHeight=Math.max(availableHeight,minHeight);
        float scale=Math.min(availableWidth/(float)(columns*UNIT+(columns-1)*designGap),layoutHeight/(float)(rows*UNIT+(rows-1)*designGap));
        int unit=Math.max(1,(int)Math.floor(UNIT*scale)),spacing=Math.max(0,Math.round(designGap*unit/(float)UNIT));
        while(unit>1&&(columns*unit+(columns-1)*spacing>availableWidth||rows*unit+(rows-1)*spacing>layoutHeight)){unit--;spacing=Math.max(0,Math.round(designGap*unit/(float)UNIT));}
        cell=unit;gap=spacing;step=cell+gap;width=columns*step-gap;height=rows*step-gap;
        left=centerOffset(availableWidth,width);top=centerOffset(availableHeight,height);
    }
    static int centerOffset(int viewport,int content){return Math.max(0,(viewport-content)/2);}
    static int flowWidth(int width,int height,float logicalWidth,float logicalHeight){
        if(height<=0||logicalWidth<=0||logicalHeight<=0)return width;
        return Math.max(0,Math.min(width,(int)Math.floor(height*(double)logicalWidth/logicalHeight)));
    }
    static int contentExtent(int physical,float scale){return Math.max(1,(int)Math.ceil(physical/(double)scale));}
    int contentHeight(int occupiedRows,int viewportHeight){
        return Math.max(viewportHeight,Math.max(0,occupiedRows*step-gap));
    }
    int tileWidth(int columns,int rows){return columns*step-gap;}
    int tileHeight(int columns,int rows){return rows*step-gap;}
}
