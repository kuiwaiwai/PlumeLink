package com.kuiwaiwai.plumelink;
import org.junit.Test;
import static org.junit.Assert.*;
public class HubContentMetricsTest {
    @Test public void keepsCompleteKeyRowsInsideTheViewport(){
        for(int width:new int[]{64,96,102,160,320})for(int height:new int[]{48,64,92,108,180})for(int count:new int[]{1,3,4,6,8})for(boolean list:new boolean[]{false,true}){
            var r=new HubContentMetrics.Keys(width,height,count,list,true);assertTrue(r.columns*48+(r.columns-1)*6<=width);assertTrue(r.cellHeight>=48);
            int visible=Math.min(r.rows,Math.max(1,(height+6)/54));assertEquals(height,visible*r.cellHeight+(visible-1)*6,.001);assertEquals(r.rows>visible,r.scrollable);
        }
    }
    @Test public void matchesDesktopContentContracts()throws Exception {
        var all=new org.json.JSONObject(new String(java.nio.file.Files.readAllBytes(java.nio.file.Path.of("../../shared/hub/content-cases.json")),java.nio.charset.StandardCharsets.UTF_8));
        var controls=all.getJSONArray("controls");for(int i=0;i<controls.length();i++){
            var c=controls.getJSONObject(i);var r=new HubContentMetrics.Controls(c.getInt("width"),c.getInt("height"),c.getInt("padding"),c.getBoolean("title"),c.getInt("titleHeight"),c.getBoolean("caption"));var e=c.getJSONObject("expected");
            for(String key:new String[]{"inset","width","height","header","footer"})assertEquals(key,e.getDouble(key),HubContentMetrics.Controls.class.getDeclaredField(key).getFloat(r),.001);
        }
        var clocks=all.getJSONArray("clocks");for(int i=0;i<clocks.length();i++){
            var c=clocks.getJSONObject(i);var r=new HubContentMetrics.Clock(c.getInt("width"),c.getInt("height"),(float)c.getDouble("scale"),c.getString("variant"),c.getBoolean("date"));var e=c.getJSONObject("expected");
            assertEquals(e.getBoolean("stacked"),r.stacked);for(String key:new String[]{"world","date","number"})assertEquals(key,e.getDouble(key),HubContentMetrics.Clock.class.getDeclaredField(key).getFloat(r),.001);
        }
    }
}
