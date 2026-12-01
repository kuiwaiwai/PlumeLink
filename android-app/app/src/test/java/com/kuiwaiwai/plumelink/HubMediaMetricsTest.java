package com.kuiwaiwai.plumelink;
import org.junit.Test;
import static org.junit.Assert.*;
public class HubMediaMetricsTest {
    @Test public void usesSharedMediaRegionContracts()throws Exception {
        var cases=new org.json.JSONArray(new String(java.nio.file.Files.readAllBytes(java.nio.file.Path.of("../../shared/hub/media-cases.json")),java.nio.charset.StandardCharsets.UTF_8));
        for(int i=0;i<cases.length();i++){
            var sample=cases.getJSONObject(i);var expected=sample.getJSONObject("expected");var regions=new HubMediaMetrics.Regions((float)sample.getDouble("width"),(float)sample.getDouble("height"),sample.getInt("count"),sample.getString("layout"),sample.getBoolean("focus"));
            for(var it=expected.keys();it.hasNext();){String key=it.next();Object actual=HubMediaMetrics.Regions.class.getDeclaredField(key).get(regions);if(actual instanceof Number)assertEquals(sample.getString("name")+key,expected.getDouble(key),((Number)actual).doubleValue(),.01);else assertEquals(expected.get(key),actual);}
        }
    }
    @Test public void keepsMetadataAndArtworkInsideTheirAllocatedArea(){for(int width:new int[]{80,120,180,320,640})for(int height:new int[]{40,80,120,200,320}){var r=new HubMediaMetrics.Information(width,height,true,true,true,true);assertTrue(r.copyWidth>=0);assertTrue(r.copyX+r.copyWidth<=width);assertTrue(r.copyY+r.copyHeight+(r.time>0?r.time+8:0)<=height);assertTrue(r.cover<=width);assertTrue(r.cover<=height);}}
}
