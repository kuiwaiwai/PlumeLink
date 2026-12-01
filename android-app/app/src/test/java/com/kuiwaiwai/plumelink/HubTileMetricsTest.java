package com.kuiwaiwai.plumelink;

import org.junit.Test;
import static org.junit.Assert.*;

public class HubTileMetricsTest {
    @Test public void growsUsefulContentWithTheCard() {
        HubTileMetrics small=new HubTileMetrics(200,96,"normal"),large=new HubTileMetrics(300,280,"normal");
        assertTrue(small.compact);assertFalse(large.compact);assertTrue(small.horizontal);
        assertTrue(large.numberSize>small.numberSize);assertTrue(large.controlHeight>small.controlHeight);
        assertTrue(large.controlHeight<=96);assertTrue(small.controlHeight>=48);
    }
    @Test public void adjustsForWidthAndFontPreference() {
        assertTrue(new HubTileMetrics(96,240,"normal").narrow);
        assertFalse(new HubTileMetrics(180,240,"normal").narrow);
        assertTrue(new HubTileMetrics(96,240,"normal").inset<=12);
        assertTrue(new HubTileMetrics(220,240,"large").numberSize>new HubTileMetrics(220,240,"small").numberSize);
        assertTrue(new HubTileMetrics(180,200,"normal").numberSize>new HubTileMetrics(88,200,"small").numberSize);
    }
    @Test public void followsSharedSemanticContentPriorities() throws Exception {
        java.nio.file.Path path=java.nio.file.Path.of("../../shared/hub/layout-cases.json");
        org.json.JSONArray cases=new org.json.JSONArray(new String(java.nio.file.Files.readAllBytes(path),java.nio.charset.StandardCharsets.UTF_8));
        for(int i=0;i<cases.length();i++){
            org.json.JSONObject sample=cases.getJSONObject(i),expected=sample.getJSONObject("expected");
            HubTileMetrics m=new HubTileMetrics((float)sample.getDouble("width"),(float)sample.getDouble("height"),sample.getString("font"),sample.getString("variant"),(float)sample.getDouble("scale"));
            for(java.util.Iterator<String> it=expected.keys();it.hasNext();){String key=it.next();assertEquals(sample.getString("name")+": "+key,expected.get(key),HubTileMetrics.class.getDeclaredField(key).get(m));}
        }
    }
    @Test public void nestedCornersRespectSquareCardsAndSmallBounds(){assertEquals(0,HubTileMetrics.innerRadius(0,12,64));assertEquals(18,HubTileMetrics.innerRadius(26,8,100));assertEquals(16,HubTileMetrics.innerRadius(40,4,32));}
}
