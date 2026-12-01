package com.kuiwaiwai.plumelink;

import org.junit.Test;
import static org.junit.Assert.*;

public class HubImagePlacementTest {
    @Test public void legacyGifPlaybackHonorsFiniteAndInfiniteLoops(){
        byte[] gif=java.util.Base64.getDecoder().decode("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==");assertEquals(1,HubGifLoop.plays(gif));
        for(int loops:new int[]{0,1,2,256}){byte[] extension=new byte[]{33,(byte)255,11,'N','E','T','S','C','A','P','E','2','.','0',3,1,(byte)loops,(byte)(loops>>8),0};byte[] bytes=new byte[gif.length+extension.length];System.arraycopy(gif,0,bytes,0,19);System.arraycopy(extension,0,bytes,19,extension.length);System.arraycopy(gif,19,bytes,19+extension.length,gif.length-19);assertEquals(loops==0?-1:loops+1,HubGifLoop.plays(bytes));}
    }
    @Test public void placementMatchesDesktopAndRemainsProportional(){
        assertArrayEquals(new float[]{0,-50,200,200},HubImagePlacement.frame(200,100,100,100,false,100,0,0),.001f);
        assertArrayEquals(new float[]{50,0,100,100},HubImagePlacement.frame(200,100,100,100,true,100,0,0),.001f);
        for(boolean contain:new boolean[]{false,true})for(int zoom:new int[]{25,100,175,400})for(float[] size:new float[][]{{240,480},{640,320},{500,500}}){
            float[] base=HubImagePlacement.frame(size[0],size[1],800,600,contain,zoom,24,-36);
            for(float scale:new float[]{.25f,.75f,2,3}){float[] scaled=HubImagePlacement.frame(size[0]*scale,size[1]*scale,800,600,contain,zoom,24,-36);for(int i=0;i<4;i++)assertEquals(base[i]*scale,scaled[i],.001f);}
        }
    }
    @Test public void rejectsInvalidGeometryAndBoundsOptions()throws Exception {
        assertArrayEquals(new float[]{0,0,0,0},HubImagePlacement.frame(0,100,100,100,false,100,0,0),0);
        assertTrue(HubOptionValidation.check("imageAsset","a".repeat(64)));
        assertFalse(HubOptionValidation.check("imageAsset","../image"));
        assertTrue(HubOptionValidation.check("imageScale",400));assertFalse(HubOptionValidation.check("imageScale",401));
        assertTrue(HubOptionValidation.check("imageX",-100));assertFalse(HubOptionValidation.check("imageY",101));
        assertTrue(HubOptionValidation.check("imageFit","contain"));assertFalse(HubOptionValidation.check("imageFit","stretch"));
    }
}
