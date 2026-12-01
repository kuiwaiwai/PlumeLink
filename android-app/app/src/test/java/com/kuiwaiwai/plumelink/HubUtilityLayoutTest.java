package com.kuiwaiwai.plumelink;

import org.junit.Test;
import static org.junit.Assert.*;

public class HubUtilityLayoutTest {
    @Test public void navigationKeepsItsPhysicalTargetAndOptionalHeroYieldsFirst(){
        for(float height:new float[]{180,200,240,260,400})for(float target:new float[]{48,60,80})for(boolean agenda:new boolean[]{true,false}){
            HubUtilityLayout layout=new HubUtilityLayout(height,target,agenda);
            assertTrue(layout.navigation>=target);assertTrue(layout.grid>=0);
            assertEquals(height,layout.month+layout.navigation+layout.gap*2+layout.grid+(layout.hero>0?layout.hero+layout.gap:0),.01f);
        }
        assertEquals(0,new HubUtilityLayout(200,60,true).hero,0);assertEquals(40,new HubUtilityLayout(260,48,true).hero,0);
    }
}
