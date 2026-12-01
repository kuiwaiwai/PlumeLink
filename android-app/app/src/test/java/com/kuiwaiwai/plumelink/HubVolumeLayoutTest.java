package com.kuiwaiwai.plumelink;

import org.junit.Test;
import static org.junit.Assert.*;

public class HubVolumeLayoutTest {
    @Test public void narrowCardReservesSliderAndMuteBeforeTitle(){
        HubVolumeLayout layout=new HubVolumeLayout(94,145,12,16,0,true,true);
        assertEquals(16,layout.header,0);assertTrue(layout.inset<12);
        assertTrue(layout.sliderHeight>=48);assertEquals(48,layout.keyHeight,0);
        assertTrue(layout.keyY>=layout.y+layout.sliderHeight+8-.01f);
        assertTrue(layout.keyY+layout.keyHeight<=145-layout.inset+.01f);
    }
    @Test public void allRegionsStayInsideTheirCard(){
        for(int w:new int[]{48,64,80,94,104,128,200,400})for(int h:new int[]{48,64,80,104,128,145,200,400})for(boolean column:new boolean[]{false,true})for(boolean mute:new boolean[]{false,true}){
            HubVolumeLayout l=new HubVolumeLayout(w,h,24,24,16,column,mute);
            assertTrue(l.keyX>=0);assertTrue(l.keyY>=0);assertTrue(l.keyX+l.keyWidth<=w+.01f);assertTrue(l.keyY+l.keyHeight<=h+.01f);
            assertTrue(l.x>=0);assertTrue(l.y>=0);assertTrue(l.y+l.sliderHeight<=h+.01f);assertTrue(l.sliderWidth>=0);
            if(l.column)assertTrue(l.x+l.sliderWidth<=w+.01f);
            else assertTrue(l.x+l.keyWidth+(mute?8:0)+l.sliderWidth<=w+.01f);
        }
    }
    @Test public void shallowCardPrioritizesControlsAndDropsTitle(){
        HubVolumeLayout l=new HubVolumeLayout(200,64,16,24,16,false,true);
        assertFalse(l.column);assertEquals(0,l.header,0);assertEquals(48,l.keyHeight,0);assertTrue(l.sliderWidth>=48);
    }
}
