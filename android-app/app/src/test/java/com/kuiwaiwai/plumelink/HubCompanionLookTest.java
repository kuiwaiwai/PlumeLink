package com.kuiwaiwai.plumelink;

import org.junit.Test;
import static org.junit.Assert.*;

public class HubCompanionLookTest {
    @Test public void scaledBoardCoordinatesPreserveDirectionOutsideTheTile(){
        for(float scale:new float[]{.35f,.75f,1f,2.5f}){
            float left=240,top=120,centerX=100,centerY=200;
            float x=HubCompanionLook.coordinate(left+centerX*scale,left,scale);
            float y=HubCompanionLook.coordinate(top+centerY*scale,top,scale);
            assertEquals(0,HubCompanionLook.angle(x,y-600,centerX,centerY),.0001);
            assertEquals(Math.PI/2,HubCompanionLook.angle(x+600,y,centerX,centerY),.0001);
            assertEquals(Math.PI,Math.abs(HubCompanionLook.angle(x,y+600,centerX,centerY)),.0001);
            assertEquals(-Math.PI/2,HubCompanionLook.angle(x-600,y,centerX,centerY),.0001);
        }
    }
}
