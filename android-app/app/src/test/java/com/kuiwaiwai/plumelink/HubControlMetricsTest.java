package com.kuiwaiwai.plumelink;
import org.junit.Test;import static org.junit.Assert.*;
public class HubControlMetricsTest {
 @Test public void overflowKeepsAllTargetsAndRequestsScrolling(){HubControlMetrics m=new HubControlMetrics(80,70,3,16,"stack",false);assertFalse(m.fits);assertEquals("row",m.mode);assertEquals(152,m.requiredWidth);assertEquals(48,m.requiredHeight);assertEquals(0,m.inset);}
 @Test public void narrowPlayerUsesTwoFullWidthTargetsBelowPlay(){HubControlMetrics m=new HubControlMetrics(151,230,3,8,"row",false);assertEquals("stack",m.mode);assertEquals(100,m.requiredWidth);assertEquals(100,m.requiredHeight);}
 @Test public void controlsUseAvailablePaddingOnlyAfterTargetsFit(){HubControlMetrics m=new HubControlMetrics(156,80,3,16,"row",false);assertEquals("row",m.mode);assertEquals(2,m.inset);assertEquals("column",new HubControlMetrics(80,200,3,8,"row",false).mode);assertEquals(0,new HubControlMetrics(160,100,3,16,"stack",false).inset);}
}
