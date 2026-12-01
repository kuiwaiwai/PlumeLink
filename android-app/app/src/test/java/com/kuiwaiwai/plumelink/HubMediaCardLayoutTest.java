package com.kuiwaiwai.plumelink;
import org.junit.Test;
import static org.junit.Assert.*;
public class HubMediaCardLayoutTest {
 @Test public void groupsMetadataWithoutStretchingTheTrackTitle(){
  for(float scale:new float[]{1,1.15f,1.3f})for(int height:new int[]{26,40,64,120,240})for(int maximum:new int[]{16,20,48,96})for(String vertical:new String[]{"top","center","bottom"}){
   float[] r=HubMediaCardLayout.copyRows(height,maximum,2,true,true,true,vertical,scale);float used=r[0]+r[1]+r[2]+r[3];assertTrue(r[3]>0);assertTrue(r[3]<=maximum*2.4f*scale+.001f);assertTrue(r[4]+used<=height+.001f);assertEquals(vertical.equals("top")?0:height-used,r[4]*(vertical.equals("center")?2:1),.001f);
  }
 }
 @Test public void matchesThePreviewGeometry()throws Exception {
  var cases=new org.json.JSONArray(new String(java.nio.file.Files.readAllBytes(java.nio.file.Path.of("../../shared/hub/media-card-cases.json")),java.nio.charset.StandardCharsets.UTF_8));
  for(int i=0;i<cases.length();i++){var c=cases.getJSONObject(i);var r=HubMediaCardLayout.resolve((float)c.getDouble("width"),(float)c.getDouble("height"),(float)c.getDouble("padding"),c.getString("variant"),(float)c.getDouble("share"),c.getInt("count"),c.getBoolean("artwork"),c.getBoolean("timeline"),c.optInt("target",48));var e=c.getJSONObject("expected");for(String key:new String[]{"cover","copy","keys","time"}){var rect=(HubMediaCardLayout.Rect)HubMediaCardLayout.Layout.class.getDeclaredField(key).get(r);var expected=e.getJSONObject(key);for(String field:new String[]{"x","y","width","height"})assertEquals(c.getString("name")+" "+key+"."+field,expected.getDouble(field),HubMediaCardLayout.Rect.class.getDeclaredField(field).getFloat(rect),.01);}assertEquals(e.getBoolean("side"),r.side);assertEquals(e.getBoolean("stacked"),r.stacked);}
 }
 @Test public void preservesTheRecordAndControlsInCommonCompactSizes(){var r=HubMediaCardLayout.resolve(160,160,12,"media-vinyl",46,3,true,true);assertTrue(r.stacked);assertTrue(r.cover.height>=40);assertEquals(48,r.keys.height,.01);assertTrue(r.keys.width>=144);assertTrue(r.copy.y+r.copy.height<=r.keys.y);}
 @Test public void usesTheFullWidthForControlsWhenArtworkIsLarge(){var r=HubMediaCardLayout.resolve(320,160,12,"media-editorial",66,3,true,true);assertTrue(r.cover.width>170);assertTrue(r.keys.y>=r.cover.y+r.cover.height);assertTrue(r.keys.width>=144);}
}
