package com.kuiwaiwai.plumelink;

import org.json.JSONArray;
import org.json.JSONObject;
import java.util.Arrays;
import java.util.HashSet;

final class HubOptionValidation {
    private HubOptionValidation() {}
    private static boolean choice(Object v,String choices){return v instanceof String&&Arrays.asList(choices.split("\\|")).contains(v);}
    private static boolean number(Object v,int min,int max){return v instanceof Number n&&n.doubleValue()==n.intValue()&&n.intValue()>=min&&n.intValue()<=max;}
    private static boolean text(Object v,int max,boolean empty){return v instanceof String s&&(empty||!s.trim().isEmpty())&&s.length()<=max&&!s.matches("(?s).*[\\x00-\\x1f\\x7f].*");}
    static Boolean check(String key,Object value)throws Exception {
        if(key.equals("countdownDate")){
            if(!(value instanceof String date)||!date.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}"))return false;
            try{java.time.LocalDate parsed=java.time.LocalDate.parse(date);return parsed.getYear()>=1900&&parsed.getYear()<=2199;}catch(java.time.DateTimeException error){return false;}
        }
        if(Arrays.asList("calendarMonday","calendarAdjacent","calendarWeekends","countdownAnnual","countdownIncludeToday").contains(key))return value instanceof Boolean;
        if(key.equals("imageAsset"))return value instanceof String id&&id.matches("[a-f0-9]{64}");
        if(key.equals("imageFit"))return choice(value,"cover|contain");
        if(key.equals("imageScale"))return number(value,25,400);
        if(key.equals("imageX")||key.equals("imageY"))return number(value,-100,100);
        if(key.equals("petAsset"))return value instanceof String id&&id.matches("[a-f0-9]{64}");
        if(key.equals("petScale"))return number(value,35,100);
        if(key.equals("petFps"))return number(value,4,16);
        if(Arrays.asList("petMotion","petWander","petFollow","petPixelated").contains(key))return value instanceof Boolean;
        if(key.equals("petState"))return choice(value,"auto|idle|running-right|running-left|waving|jumping|failed|waiting|running|review");
        if(key.equals("petInteraction"))return choice(value,"waving|jumping|random");
        if(key.equals("petSheet"))return value instanceof String sheet && sheet.length()<=90000 && sheet.matches("data:image/(png|webp);base64,[A-Za-z0-9+/]+=*");
        int min=switch(key){case "mediaCoverShare"->25;case "mediaTitleLines","timerMinutes","timerBreakMinutes"->1;case "volumeLimit"->20;default->-1;};
        if(min>=0)return number(value,min,switch(key){case "mediaCoverShare"->66;case "mediaTitleLines"->2;case "timerMinutes"->180;case "timerBreakMinutes"->60;default->100;});
        if(Arrays.asList("showBorder","mediaAlbum","showKeyLabels","showKeyShortcuts","volumeShowValue","volumeShowMute","followBoardColors","clockShowDate","connectionShowRoute","connectionShowLatency","timerAutoBreak").contains(key))return value instanceof Boolean;
        String choices=switch(key){case "mediaPosition"->"auto|overlay|side";case "mediaTimeMode"->"elapsed|remaining";case "mediaActivation"->"tap|double";case "connectionAction"->"details|switch|reconnect";case "secondTimeZone"->"local|UTC|Asia/Shanghai|Asia/Taipei|Asia/Tokyo|Asia/Singapore|Europe/London|Europe/Berlin|America/New_York|America/Los_Angeles|Australia/Sydney";default->"";};
        if(!choices.isEmpty())return choice(value,choices);
        if(key.equals("clockCaption")||key.equals("secondCity"))return text(value,32,true);
        if(key.equals("mediaOrder")||key.equals("metricFields")){
            if(!(value instanceof JSONArray a)||a.length()<(key.equals("mediaOrder")?3:1)||a.length()>(key.equals("mediaOrder")?3:4))return false;
            HashSet<String> unique=new HashSet<>();String options=key.equals("mediaOrder")?"title|artist|album":"cpu|memory|memoryUsed|disk|diskFree|networkIn|networkOut|uptime|latency";
            for(int i=0;i<a.length();i++)if(!choice(a.get(i),options)||!unique.add(a.getString(i)))return false;return true;
        }
        if(!Arrays.asList("actionKeys","launchItems","checklist").contains(key))return null;
        if(!(value instanceof JSONArray a))return false;int minItems=key.equals("actionKeys")?2:key.equals("launchItems")?1:0,maxItems=key.equals("actionKeys")?6:key.equals("launchItems")?8:12;
        if(a.length()<minItems||a.length()>maxItems)return false;HashSet<String> ids=new HashSet<>();
        for(int i=0;i<a.length();i++){
            JSONObject item=a.getJSONObject(i);String id=item.getString("id");if(!id.matches("[a-z0-9-]{1,24}")||!ids.add(id))return false;
            String fields=key.equals("actionKeys")?"id|title|icon|activation|confirm|steps":key.equals("launchItems")?"id|title|icon|application":"id|text|done";
            for(java.util.Iterator<String> it=item.keys();it.hasNext();)if(!Arrays.asList(fields.split("\\|")).contains(it.next()))return false;
            if(key.equals("checklist")){if(!text(item.get("text"),160,false)||!(item.get("done") instanceof Boolean))return false;continue;}
            if(!text(item.get("title"),32,false)||!HubComponentCatalog.icon(item.getString("icon")))return false;
            if(key.equals("launchItems")){if(item.has("application")&&!item.getString("application").matches("[a-f0-9]{32}"))return false;continue;}
            if(!choice(item.get("activation"),"tap|hold")||!(item.get("confirm") instanceof Boolean))return false;
            JSONArray steps=item.getJSONArray("steps");if(steps.length()<1||steps.length()>8)return false;int delay=0;
            for(int j=0;j<steps.length();j++){JSONObject step=steps.getJSONObject(j);if(step.length()!=2||!number(step.get("delay"),0,1000))return false;delay+=step.getInt("delay");JSONObject command=step.getJSONObject("command");if(command.length()>5||!choice(command.get("type"),"media|launch|key|combo|volume|desktop|taskview|appswitch|virtualdesktop|notifications|zoom|text"))return false;}
            if(delay>5000)return false;
        }return true;
    }
}
