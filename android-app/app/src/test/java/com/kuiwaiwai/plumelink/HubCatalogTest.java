package com.kuiwaiwai.plumelink;
import org.junit.Test;
import static org.junit.Assert.*;
public class HubCatalogTest {
    private String cache(){String document="{\"version\":5,\"mode\":\"auto\",\"pages\":[{\"id\":\"2222222222222222\",\"widgets\":[],\"portrait\":[],\"landscape\":[]}]}";return "{\"library\":{\"version\":1,\"revision\":1,\"plans\":[{\"id\":\"1111111111111111\",\"name\":\"Layout\",\"document\":"+document+"}]},\"selected\":\"1111111111111111\",\"migrated\":true}";}
    @Test public void catalogRequiresValidDocumentsAndSelections(){String value=cache();assertTrue(HubCatalog.valid(value));assertFalse(HubCatalog.valid(value.replace("\"selected\":\"1111111111111111\"","\"selected\":\"missing\"")));assertFalse(HubCatalog.valid(value.replace("\"mode\":\"auto\"","\"mode\":\"unknown\"")));assertFalse(HubCatalog.valid(value.replace("\"migrated\":true","\"migrated\":\"true\"")));assertFalse(HubCatalog.valid(value.replace("\"revision\":1","\"revision\":-1")));assertFalse(HubCatalog.valid(" ".repeat(513001)));}
    @Test public void cachedNamesCannotContainControls(){assertFalse(HubCatalog.valid(cache().replace("Layout","Bad\\u0000name")));assertFalse(HubCatalog.valid(cache().replace("Layout","X".repeat(49))));}
    @Test public void supports128BitPlanIdsWithoutChangingPageIds(){
        assertTrue(HubCatalog.valid(cache().replace("1111111111111111","ab".repeat(16))));
        assertFalse(HubCatalog.valid(cache().replace("1111111111111111","ab".repeat(12))));
    }

    @Test public void sameNamesAndMaskedIdsRemainDistinctInTheNativeCache() throws Exception {
        org.json.JSONObject value=new org.json.JSONObject(cache());
        org.json.JSONArray plans=value.getJSONObject("library").getJSONArray("plans");
        String first="abcd"+"1".repeat(22)+"123abc",second="abcd"+"2".repeat(22)+"123abc";
        plans.getJSONObject(0).put("id",first);
        org.json.JSONObject copy=new org.json.JSONObject(plans.getJSONObject(0).toString());
        copy.put("id",second);plans.put(copy);value.put("selected",second);
        assertTrue(HubCatalog.valid(value.toString()));
        copy.put("name","Renamed");copy.getJSONObject("document").getJSONArray("pages").getJSONObject(0).put("title","Updated");
        assertTrue(HubCatalog.valid(value.toString()));
        copy.put("id",first);value.put("selected",first);
        assertFalse(HubCatalog.valid(value.toString()));
    }
}
