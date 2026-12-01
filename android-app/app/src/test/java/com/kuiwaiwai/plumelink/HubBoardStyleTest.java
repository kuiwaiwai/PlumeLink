package com.kuiwaiwai.plumelink;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import static org.junit.Assert.*;

public class HubBoardStyleTest {
    @Test public void matchesCommonDesignCases()throws Exception {
        JSONArray cases=new JSONArray(new String(java.nio.file.Files.readAllBytes(java.nio.file.Path.of("../../shared/hub/design-cases.json")),java.nio.charset.StandardCharsets.UTF_8));
        for(int i=0;i<cases.length();i++){
            JSONObject sample=cases.getJSONObject(i),expected=sample.getJSONObject("expected");HubBoardStyle style=HubBoardStyle.resolve(sample.optJSONObject("appearance"));
            for(java.util.Iterator<String> it=expected.keys();it.hasNext();){String key=it.next();Object actual=HubBoardStyle.class.getDeclaredField(key).get(style),wanted=expected.get(key);if(wanted instanceof String color)wanted=(int)(0xff000000L|Long.parseLong(color.substring(1),16));assertEquals(sample.getString("name")+": "+key,wanted,actual);}
        }
    }
    @Test public void overridesUseReadablePrimaryButtonText()throws Exception {HubBoardStyle style=HubBoardStyle.resolve(new JSONObject("{\"preset\":\"night\",\"density\":\"standard\",\"accentColor\":\"#eeeeee\"}"));assertTrue(HubBoardStyle.contrast(style.accent,style.onAccent)>=4.5);assertEquals(style.accent,style.toneAccent("blue"));}
    @Test public void outlineBordersRemainVisibleEvenWithShadow()throws Exception {
        for(String preset:new String[]{"system","night","paper","studio","mono"}){
            HubBoardStyle style=HubBoardStyle.resolve(new JSONObject().put("preset",preset));
            assertTrue(style.hasBorder("outline"));assertFalse(style.hasBorder("bare"));
            assertEquals(style.shadow==0,style.hasBorder("filled"));
        }
    }
    @Test public void individualBorderOverridesSurviveEverySurfaceAndCanReset()throws Exception {
        for(String preset:new String[]{"system","night","paper","studio","mono"}){
            HubBoardStyle style=HubBoardStyle.resolve(new JSONObject().put("preset",preset));
            for(String surface:new String[]{"filled","outline","bare"}){
                JSONObject options=new JSONObject();assertEquals(style.hasBorder(surface),style.hasBorder(surface,options));
                assertTrue(style.hasBorder(surface,options.put("showBorder",true)));assertFalse(style.hasBorder(surface,options.put("showBorder",false)));
                options.remove("showBorder");assertEquals(style.hasBorder(surface),style.hasBorder(surface,options));
            }
        }
    }
}
