package com.kuiwaiwai.plumelink;

import org.json.JSONArray;
import org.json.JSONObject;
import java.util.HashSet;

final class HubCatalog {
    private HubCatalog() {}
    static boolean valid(String value) {
        if(value==null||value.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>1025000)return false;
        try{
            JSONObject cache=new JSONObject(value),library=cache.getJSONObject("library");
            if(!(cache.get("migrated") instanceof Boolean)||library.getInt("version")!=1||library.getLong("revision")<0||library.getLong("revision")>9007199254740991L||library.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8).length>1024000)return false;
            JSONArray plans=library.getJSONArray("plans");if(plans.length()>16)return false;
            HashSet<String> ids=new HashSet<>();
            for(int i=0;i<plans.length();i++){
                JSONObject plan=plans.getJSONObject(i);String id=plan.getString("id"),name=plan.getString("name");
                if(!id.matches("(?:[a-f0-9]{16}|[a-f0-9]{32})")||!ids.add(id)||name.trim().isEmpty()||name.length()>48||name.matches("(?s).*[\\x00-\\x1f\\x7f].*")||!HubPreferences.valid(plan.getJSONObject("document").toString()))return false;
            }
            String selected=cache.getString("selected");return selected.isEmpty()||ids.contains(selected);
        }catch(Exception ignored){return false;}
    }
}
