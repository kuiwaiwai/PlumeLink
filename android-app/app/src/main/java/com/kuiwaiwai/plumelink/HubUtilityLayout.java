package com.kuiwaiwai.plumelink;

final class HubUtilityLayout {
    final float month=22,gap=8,navigation,hero,grid;
    HubUtilityLayout(float available,float target,boolean agenda){
        float height=Math.max(0,available);
        navigation=Math.min(Math.max(48,target),Math.max(0,height-month-gap*2));
        hero=agenda&&height>=navigation+month+gap*2+84+48?40:0;
        grid=Math.max(0,height-month-navigation-gap*2-(hero>0?hero+gap:0));
    }
}
