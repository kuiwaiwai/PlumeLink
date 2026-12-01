package com.kuiwaiwai.plumelink;

final class HubControlMetrics {
    final String mode;
    final int requiredWidth,requiredHeight,inset;
    final int gap=HubLayoutPolicy.CONTROL_GAP;
    final boolean fits;
    HubControlMetrics(float width,float height,int count,int padding,String layout,boolean column){
        count=Math.max(1,Math.min(3,count));int target=HubLayoutPolicy.TARGET,stack=target*2+gap,row=target*count+gap*(count-1);
        String[] modes=count==1?new String[]{"row"}:column?new String[]{"column","stack","row"}:layout.equals("stack")?new String[]{"stack","row","column"}:new String[]{"row","stack","column"};
        String selected="row";boolean found=false;
        for(String candidate:modes){int w=candidate.equals("stack")?stack:candidate.equals("column")?target:row,h=candidate.equals("stack")?stack:candidate.equals("column")?row:target;if(width>=w&&height>=h){selected=candidate;found=true;break;}}
        fits=found;mode=selected;requiredWidth=mode.equals("stack")?stack:mode.equals("column")?target:row;requiredHeight=mode.equals("stack")?stack:mode.equals("column")?row:target;
        inset=Math.max(0,Math.min(padding,Math.min((int)Math.floor((width-requiredWidth)/2),(int)Math.floor((height-requiredHeight)/2))));
    }
}
