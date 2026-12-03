package com.kuiwaiwai.plumelink;
import org.junit.Test;
import static org.junit.Assert.*;

public class HubGridMetricsTest {
    @Test public void fixedBoardsFitBothOrientationsWithoutScrolling(){
        for(int columns:new int[]{4,8})for(int width:new int[]{320,600,1280,2158,2960})for(int height:new int[]{120,180,240,320,600})for(int gap:new int[]{0,4,8,12,24}){
            int rows=32/columns;
            HubGridMetrics grid=new HubGridMetrics(width,height,columns,rows,gap);
            assertTrue(grid.width<=width);
            assertTrue(grid.height<=height);
            assertEquals(height,grid.contentHeight(rows,height));
            assertTrue(Math.abs(grid.top-(height-grid.height-grid.top))<=1);
        }
    }
    @Test public void flowFitsBothOrientationsWithoutATenPercentCutoff(){
        for(int[] logical:new int[][]{{856,424},{424,856}})for(int width:new int[]{320,720,1080,2158,2248,2400,2960})for(int height:new int[]{180,360,600,960,1036,1080,2248}){
            int fit=HubGridMetrics.flowWidth(width,height,logical[0],logical[1]);
            assertTrue(fit<=width);
            assertTrue(Math.ceil(fit*(double)logical[1]/logical[0])<=height);
            assertTrue(Math.abs((width-fit)/2-(width-fit-(width-fit)/2))<=1);
        }
        assertTrue(HubGridMetrics.flowWidth(2158,600,856,424)<2158*.9);
        assertTrue(HubGridMetrics.flowWidth(1080,600,424,856)<1080*.9);
        assertEquals(2158,HubGridMetrics.flowWidth(2158,0,856,424));
    }
    @Test public void sharedScaleCoversEveryEdgeWithoutChangingContentProportions(){
        for(float scale:new float[]{.37f,.636f,.72f,.88f,1f,1.17f,1.6f,2.75f})for(int physical=1;physical<=4096;physical+=7){
            int extent=HubGridMetrics.contentExtent(physical,scale);
            double coverage=extent*(double)scale;
            assertTrue(coverage>=physical);assertTrue(coverage<physical+(double)scale+.00001);
            double translation=(physical-coverage)/2;
            assertTrue(translation<=0);assertTrue(translation+coverage>=physical);
            assertEquals(-translation,translation+coverage-physical,.00001);
        }
    }
    @Test public void viewportChangesRecenterFittingContentAndKeepOverflowAtTheTop(){
        int content=480;
        int shown=HubGridMetrics.centerOffset(640,content),hidden=HubGridMetrics.centerOffset(720,content);
        assertEquals(40,hidden-shown);
        assertEquals(720,hidden+content+hidden);
        assertEquals(0,HubGridMetrics.centerOffset(320,content));
        assertEquals(0,HubGridMetrics.centerOffset(content,content));
        assertEquals(0,HubGridMetrics.centerOffset(0,content));
        for(int height:new int[]{641,720,900}){
            int top=HubGridMetrics.centerOffset(height,content);
            assertTrue(Math.abs(top-(height-content-top))<=1);
        }
    }
    @Test public void gridSpansAlignAcrossDifferentScreenShapes(){
        for(int[] screen:new int[][]{{336,520},{336,640},{720,320},{800,1100},{1100,800}})for(int[] grid:new int[][]{{4,8},{8,4}}){
            HubGridMetrics m=new HubGridMetrics(screen[0],screen[1],grid[0],grid[1],8);
            assertTrue(m.width<=screen[0]);assertTrue(m.height<=screen[1]);
            for(int[] size:new int[][]{{1,2},{2,1},{2,2},{2,3},{3,2},{4,2}}){
                int w=m.tileWidth(size[0],size[1]),h=m.tileHeight(size[0],size[1]);
                assertEquals(size[0]*m.step-m.gap,w);assertEquals(size[1]*m.step-m.gap,h);
                assertTrue(w<=size[0]*m.step-m.gap);assertTrue(h<=size[1]*m.step-m.gap);
            }
        }
    }
    @Test public void largeCardsIncludeTheGapsBetweenStackedSmallCards(){
        for(int gap:new int[]{4,8,12})for(int[] screen:new int[][]{{336,640},{720,320},{1100,800}}){
            HubGridMetrics m=new HubGridMetrics(screen[0],screen[1],8,4,gap);
            assertEquals(m.tileHeight(2,2)*2+m.gap,m.tileHeight(3,4));
            assertEquals(m.width,m.tileWidth(8,4));assertEquals(m.height,m.tileHeight(8,4));
        }
    }
    @Test public void shortWindowsKeepCellsTouchableAndScrollOnlyToOccupiedRows(){
        HubGridMetrics compact=new HubGridMetrics(360,210,4,8,8,48);
        assertEquals(48,compact.cell);
        assertEquals(210,compact.contentHeight(2,210));
        assertEquals(48*8+4*7,compact.contentHeight(8,210));
        assertEquals(0,compact.top);
        HubGridMetrics narrow=new HubGridMetrics(160,210,4,8,8,48);
        assertTrue(narrow.width<=160);
        assertTrue(narrow.cell<48);
        HubGridMetrics normal=new HubGridMetrics(360,720,4,8,8);
        HubGridMetrics accessible=new HubGridMetrics(360,720,4,8,8,48);
        assertEquals(normal.cell,accessible.cell);
        assertEquals(normal.top,accessible.top);
    }
}
