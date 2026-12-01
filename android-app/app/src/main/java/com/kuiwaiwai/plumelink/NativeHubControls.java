package com.kuiwaiwai.plumelink;

import android.content.Context;
import android.view.View;
import android.view.ViewGroup;

final class NativeHubControls extends ViewGroup {
    boolean expanded,column,media;int space,contentWidth,contentHeight;
    NativeHubControls(Context context){super(context);}
    @Override protected void onMeasure(int widthSpec,int heightSpec){
        int w=Math.max(contentWidth,MeasureSpec.getSize(widthSpec)),h=Math.max(contentHeight,MeasureSpec.getSize(heightSpec));setMeasuredDimension(w,h);if(getChildCount()==0)return;
        for(int i=0;i<getChildCount();i++){
            int width=column?w:expanded&&i!=1?(w-space)/2:expanded?w:(w-space*(getChildCount()-1))/getChildCount(),height=column?(h-space*(getChildCount()-1))/getChildCount():expanded?(h-space)/2:h;
            View key=getChildAt(i);int ws=MeasureSpec.makeMeasureSpec(Math.max(1,width),MeasureSpec.EXACTLY),hs=MeasureSpec.makeMeasureSpec(Math.max(1,height),MeasureSpec.EXACTLY);key.measure(ws,hs);
            if(key instanceof android.widget.LinearLayout group&&group.getChildCount()>1&&group.getChildAt(1) instanceof android.widget.TextView label&&label.getVisibility()==VISIBLE&&label.getLayout()!=null&&label.getLayout().getHeight()>label.getMeasuredHeight()){
                android.widget.LinearLayout.LayoutParams params=(android.widget.LinearLayout.LayoutParams)label.getLayoutParams();
                int budget=height-key.getPaddingTop()-key.getPaddingBottom()-(group.getOrientation()==android.widget.LinearLayout.HORIZONTAL?0:group.getChildAt(0).getMeasuredHeight()+params.topMargin+params.bottomMargin);
                if(label.getLayout().getHeight()>budget&&label.getMaxLines()>1){label.setMaxLines(1);key.measure(ws,hs);}
                params.height=Math.max(0,Math.min(budget,label.getLayout().getHeight()));label.setLayoutParams(params);key.measure(ws,hs);
            }
        }
    }
    @Override protected void onLayout(boolean changed,int l,int t,int r,int b){
        int w=r-l,h=b-t;for(int i=0;i<getChildCount();i++){View key=getChildAt(i);int x=column?0:expanded?(i==2?(w+space)/2:0):i*((w-space*(getChildCount()-1))/getChildCount()+space),y=column?(media?i:getChildCount()-1-i)*((h-space*(getChildCount()-1))/getChildCount()+space):expanded?((i==1)==media?0:(h+space)/2):0;key.layout(x,y,x+key.getMeasuredWidth(),y+key.getMeasuredHeight());}
    }
}
