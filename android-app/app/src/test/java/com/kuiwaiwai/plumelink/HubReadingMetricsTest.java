package com.kuiwaiwai.plumelink;
import org.junit.Test;
import static org.junit.Assert.*;
public class HubReadingMetricsTest {
    @Test public void compactLedKeepsOneRowWithoutCrowdingItsReading(){
        HubReadingMetrics compact=new HubReadingMetrics(172,50,1,"bar",false,48,true);assertTrue(compact.chart>=8);assertTrue(compact.chart<18);assertTrue(compact.number>=32);
        assertEquals(18,new HubReadingMetrics(172,120,1,"bar",false,48,true).chart,.001);
    }
    @Test public void followsTheSameReadingPrioritiesAsDesktop()throws Exception {
        var cases=new org.json.JSONArray(new String(java.nio.file.Files.readAllBytes(java.nio.file.Path.of("../../shared/hub/reading-cases.json")),java.nio.charset.StandardCharsets.UTF_8));
        for(int i=0;i<cases.length();i++){
            var c=cases.getJSONObject(i);var expected=c.getJSONObject("expected");var r=new HubReadingMetrics((float)c.getDouble("width"),(float)c.getDouble("height"),(float)c.getDouble("scale"),c.getString("presentation"),c.getBoolean("caption"),c.getInt("percent"),false);
            assertEquals(expected.getBoolean("ring"),r.ring);assertEquals(expected.getDouble("caption"),r.caption,.001);assertEquals(expected.getDouble("number"),r.number,.001);assertEquals(expected.getDouble("chart"),r.chart,.001);
        }
    }
}
