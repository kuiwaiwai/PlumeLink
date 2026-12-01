package com.kuiwaiwai.plumelink;

import org.junit.Test;
import static org.junit.Assert.*;

public class HubPreferencesTest {
    @Test public void versionEightStructuresAndNestedActionsMatchSharedContract()throws Exception {
        org.json.JSONArray cases=new org.json.JSONArray(new String(java.nio.file.Files.readAllBytes(java.nio.file.Path.of("../../shared/hub/cases.json")),java.nio.charset.StandardCharsets.UTF_8));int checked=0;
        for(int i=0;i<cases.length();i++){org.json.JSONObject item=cases.getJSONObject(i);if(item.getJSONObject("document").getInt("version")!=8)continue;assertEquals(item.getString("name"),item.getBoolean("valid"),HubPreferences.valid(item.getJSONObject("document").toString()));checked++;}assertTrue(checked>=50);
    }

    @Test public void versionSevenAppearanceMatchesTheCommonContract()throws Exception {
        org.json.JSONArray cases=new org.json.JSONArray(new String(java.nio.file.Files.readAllBytes(java.nio.file.Path.of("../../shared/hub/cases.json")),java.nio.charset.StandardCharsets.UTF_8));int checked=0;
        for(int i=0;i<cases.length();i++){org.json.JSONObject item=cases.getJSONObject(i);if(item.getJSONObject("document").getInt("version")!=7&&!item.getString("name").equals("v6-rejects-board-appearance"))continue;assertEquals(item.getString("name"),item.getBoolean("valid"),HubPreferences.valid(item.getJSONObject("document").toString()));checked++;}assertTrue(checked>=30);
    }
    @Test public void fineGridStylesMatchSharedVersionSixContract() throws Exception {
        java.nio.file.Path path=java.nio.file.Path.of("../../shared/hub/cases.json");
        org.json.JSONArray cases=new org.json.JSONArray(new String(java.nio.file.Files.readAllBytes(path),java.nio.charset.StandardCharsets.UTF_8));int checked=0;
        for(int i=0;i<cases.length();i++){org.json.JSONObject item=cases.getJSONObject(i),document=item.getJSONObject("document");if(document.getInt("version")!=6)continue;assertEquals(item.getString("name"),item.getBoolean("valid"),HubPreferences.valid(document.toString()));checked++;}
        assertTrue(checked>=9);
    }
    @Test public void customizationIsBoundedAndLargeControlsAreAllowed() {
        String base="{\"version\":5,\"mode\":\"auto\",\"pages\":[{\"id\":\"0123456789abcdef\",\"widgets\":[{\"id\":\"1111111111111111\",\"kind\":\"media\",\"size\":\"2x2\",\"x\":0,\"y\":0,\"options\":{\"showIcon\":true,\"volumeSteps\":3,\"timeZone\":\"UTC\"}}],\"portrait\":[{\"id\":\"1111111111111111\",\"size\":\"2x2\",\"x\":0,\"y\":0}],\"landscape\":[{\"id\":\"1111111111111111\",\"size\":\"2x2\",\"x\":0,\"y\":0}]}]}";
        assertTrue(HubPreferences.valid(base));assertTrue(HubPreferences.valid(base.replace("media","volume")));
        assertFalse(HubPreferences.valid(base.replace("volumeSteps\":3","volumeSteps\":9")));
        assertFalse(HubPreferences.valid(base.replace("showIcon\":true","showIcon\":\"true\"")));
        assertFalse(HubPreferences.valid(base.replace("UTC","Invalid/Zone")));
        assertFalse(HubPreferences.valid(base.replace("showIcon","unknown")));
    }
    @Test public void separateLayoutsAllowIndependentSizesAndVisibility() {
        String widget="{\"id\":\"1111111111111111\",\"kind\":\"metric\",\"size\":\"2x2\",\"x\":0,\"y\":0}";
        String portrait="{\"id\":\"1111111111111111\",\"size\":\"1x2\",\"x\":2,\"y\":0}";
        String landscape="{\"id\":\"1111111111111111\",\"size\":\"2x2\",\"x\":0,\"y\":0}";
        String page="{\"id\":\"0123456789abcdef\",\"widgets\":["+widget+"],\"portrait\":["+portrait+"],\"landscape\":["+landscape+"]}";
        String document="{\"version\":5,\"mode\":\"separate\",\"pages\":["+page+"]}";
        assertTrue(HubPreferences.valid(document));
        assertTrue(HubPreferences.valid(document.replace(portrait,"")));
        assertFalse(HubPreferences.valid(document.replace(portrait,"").replace(landscape,"")));
        assertFalse(HubPreferences.valid(document.replace("separate","auto")));
        assertFalse(HubPreferences.valid(document.replace("\"metric\"","\"media\"")));
        assertFalse(HubPreferences.valid(document.replace(portrait,portrait+","+portrait)));
        String backed="{\"version\":5,\"mode\":\"separate\",\"pages\":["+page+"],\"backup\":{\"pages\":["+page+"]}}";
        assertTrue(HubPreferences.valid(backed));
        assertFalse(HubPreferences.valid(backed.replace("\"backup\":{\"pages\":["+page,
            "\"backup\":{\"pages\":["+page.replace("2x2","4x1"))));
    }
    @Test public void responsiveLayoutsRequireMatchingLegalPlacements() {
        String widget="{\"id\":\"1111111111111111\",\"kind\":\"metric\",\"size\":\"3x2\",\"x\":0,\"y\":0}";
        String placement="{\"id\":\"1111111111111111\",\"size\":\"2x3\",\"x\":0,\"y\":0}";
        String document="{\"version\":3,\"pages\":[{\"id\":\"0123456789abcdef\",\"widgets\":["+widget+"],\"portrait\":["+placement+"]}]}";
        assertTrue(HubPreferences.valid(document));
        assertTrue(HubPreferences.valid(document.replace("\"version\":3","\"version\":4")));
        assertFalse(HubPreferences.valid(document.replace("2x3","2x2")));
        assertFalse(HubPreferences.valid(document.replace(placement,placement.replace("1111111111111111","2222222222222222"))));
        assertFalse(HubPreferences.valid(document.replace("\"metric\"","\"media\"")));
        assertFalse(HubPreferences.valid(document.replace(placement,placement.replace("\"x\":0","\"x\":2"))));
        assertFalse(HubPreferences.valid(document.replace(placement,"")));
    }
    @Test public void fixedGridRejectsOverlapUnsupportedSizesAndOutOfBounds() {
        String first="{\"id\":\"1111111111111111\",\"size\":\"2x2\",\"x\":0,\"y\":0}";
        String second="{\"id\":\"2222222222222222\",\"size\":\"2x2\",\"x\":2,\"y\":0}";
        String prefix="{\"version\":2,\"pages\":[{\"id\":\"0123456789abcdef\",\"widgets\":[";
        assertTrue(HubPreferences.valid(prefix+first+","+second+"]}]}"));
        assertFalse(HubPreferences.valid(prefix+first+","+second.replace("\"x\":2","\"x\":1")+"]}]}"));
        assertFalse(HubPreferences.valid(prefix+first.replace("2x2","4x1")+"]}]}"));
        assertFalse(HubPreferences.valid(prefix+first.replace("\"y\":0","\"y\":2")+"]}]}"));
    }
    @Test public void boundedVersionedDocumentsOnly() {
        String page="{\"id\":\"0123456789abcdef\",\"widgets\":[]}";
        assertTrue(HubPreferences.valid("{\"version\":1,\"pages\":["+page+"]}"));
        assertFalse(HubPreferences.valid("{\"version\":99,\"pages\":["+page+"]}"));
        assertFalse(HubPreferences.valid("{\"version\":1,\"pages\":["+page+","+page+"]}"));
        assertFalse(HubPreferences.valid("{\"version\":1,\"pages\":[]}"));
        assertFalse(HubPreferences.valid(" ".repeat(96001)));assertFalse(HubPreferences.valid("not json"));
    }
}
