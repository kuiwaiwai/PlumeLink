package com.kuiwaiwai.plumelink;

import org.json.JSONArray;
import org.json.JSONObject;
import java.util.HashSet;

final class HubPreferences {
    private HubPreferences() {}
    private static boolean allowed(String kind,String size,boolean modern,boolean current){
        if(current){if(!size.matches("[1-8]x[1-8]"))return false;int w=size.charAt(0)-'0',h=size.charAt(2)-'0';return (w<=4||h<=4)&&switch(kind){case "metric","image"->true;case "calendar","dpad"->w>=3&&h>=3;case "text","system","pet","countdown"->w>=2&&h>=2;case "launcher"->w*h>=4;case "clock","action","media","volume","connection","timer"->w*h>=2;default->false;};}
        if(modern){if(!size.matches("[1-8]x[1-8]"))return false;int w=size.charAt(0)-'0',h=size.charAt(2)-'0';if(w>4&&h>4)return false;return switch(kind){case "metric","image"->true;case "text"->w>=2&&h>=2;case "media","volume"->w*h>=4;case "clock","action"->w*h>=2;default->false;};}
        if(kind.equals("volume")||kind.equals("media"))return size.equals("2x1")||size.equals("2x2");
        if(kind.equals("clock"))return size.equals("2x1")||size.equals("2x2");
        if(kind.equals("text"))return size.equals("2x2")||size.equals("2x3")||size.equals("3x2");
        if(kind.equals("action"))return size.equals("1x2")||size.equals("2x1")||size.equals("2x2");
        return kind.equals("metric");
    }
    private static boolean options(JSONObject options,boolean modern,boolean advanced,boolean current)throws Exception {
        for(java.util.Iterator<String> it=options.keys();it.hasNext();){String key=it.next();Object value=options.get(key);
            if(current){Boolean valid=HubOptionValidation.check(key,value);if(valid!=null){if(!valid)return false;continue;}}
            if(advanced&&(key.equals("mediaArtwork")||key.equals("mediaArtist")||key.equals("mediaSource")||key.equals("mediaTimeline"))){if(!(value instanceof Boolean))return false;continue;}
            if(advanced&&key.equals("volumeStyle")){if(!value.equals("buttons")&&!value.equals("slider"))return false;continue;}
            if(modern){
                if(key.equals("variant")){if(!(value instanceof String id)||(!HubComponentCatalog.contains(id)||!current&&!HubComponentCatalog.legacy(id)))return false;continue;}
                if(java.util.Arrays.asList("backgroundColor","accentColor","textColor","mutedColor").contains(key)){if(!(value instanceof String color)||!color.matches("#[0-9a-fA-F]{6}"))return false;continue;}
                int min=switch(key){case "cornerRadius","chartFill"->0;case "padding"->4;case "valueFontSize"->12;case "titleFontSize"->10;case "actionIconSize"->20;case "chartHeight"->15;case "chartStroke"->1;default->-1;};
                if(min>=0){int max=switch(key){case "cornerRadius"->40;case "padding","titleFontSize"->24;case "valueFontSize"->96;case "actionIconSize"->64;case "chartHeight"->65;case "chartStroke"->4;default->30;};if(!(value instanceof Number)||((Number)value).doubleValue()!=((Number)value).intValue()||((Number)value).intValue()<min||((Number)value).intValue()>max)return false;continue;}
                if(key.equals("fontWeight")){if(!(value instanceof Number)||!java.util.Arrays.asList(300.0,400.0,500.0,600.0,700.0).contains(((Number)value).doubleValue()))return false;continue;}
                String choice=switch(key){case "fontFamily"->"system|rounded|serif|mono";case "controlLayout"->"auto|row|stack";case "buttonShape"->"rounded|pill|square";default->"";};
                if(!choice.isEmpty()){if(!(value instanceof String)||!java.util.Arrays.asList(choice.split("\\|")).contains(value))return false;continue;}
            }
            String choices=switch(key){case "surface"->modern?"filled|outline|bare":"filled|outline";case "verticalAlign"->"top|center|bottom";case "unitSystem"->"binary|decimal";case "networkUnit"->"bytes|bits";case "hourCycle"->"system|12|24";case "timeZone"->"local|UTC|Asia/Shanghai|Asia/Taipei|Asia/Tokyo|Asia/Singapore|Europe/London|Europe/Berlin|America/New_York|America/Los_Angeles|Australia/Sydney";case "dateStyle"->"short|long";case "textStyle"->"body|heading|mono";case "textOverflow"->"fit|scroll";case "activation"->"tap|hold";case "mediaButtons"->"full|play";default->"";};
            if(!choices.isEmpty()){if(!(value instanceof String)||!java.util.Arrays.asList(choices.split("\\|" )).contains(value))return false;continue;}
            if(java.util.Arrays.asList("showIcon","showUnit","warningEnabled","chartGrid","showWeekday","showControlLabels").contains(key)){if(!(value instanceof Boolean))return false;continue;}
            if(key.equals("historySamples")||key.equals("volumeSteps")){if(!(value instanceof Number))return false;double n=((Number)value).doubleValue();if(key.equals("historySamples")?n!=10&&n!=30&&n!=60:n!=1&&n!=3&&n!=5)return false;continue;}
            if(key.equals("subtitle")){if(!(value instanceof String text)||text.length()>120||text.matches("(?s).*[\\x00-\\x1f\\x7f].*"))return false;continue;}return false;
        }return true;
    }
    private static boolean appearance(JSONObject object)throws Exception {
        if(!(object.get("preset") instanceof String preset)||!HubDesignTokens.hasPreset(preset)||!(object.get("density") instanceof String density)||!HubDesignTokens.hasDensity(density))return false;
        for(java.util.Iterator<String> it=object.keys();it.hasNext();){String key=it.next();Object value=object.get(key);
            if(key.equals("preset")||key.equals("density"))continue;
            if(key.equals("custom")){if(!(value instanceof Boolean))return false;continue;}
            if(key.equals("canvasColor")||key.equals("surfaceColor")||key.equals("accentColor")||key.equals("textColor")||key.equals("mutedColor")){if(!(value instanceof String color)||!color.matches("#[0-9a-fA-F]{6}"))return false;continue;}
            if(key.equals("fontFamily")){if(!(value instanceof String font)||!java.util.Arrays.asList("system","rounded","serif","mono").contains(font))return false;continue;}
            if(key.equals("gap")||key.equals("cornerRadius")){int min=key.equals("gap")?4:0,max=key.equals("gap")?12:40;if(!(value instanceof Number n)||n.doubleValue()!=n.intValue()||n.intValue()<min||n.intValue()>max)return false;continue;}
            return false;
        }return true;
    }
    private static boolean modern(JSONObject document)throws Exception {
        String mode=document.getString("mode");if(!mode.equals("auto")&&!mode.equals("separate"))return false;
        if(!pages(document.getJSONArray("pages"),mode.equals("auto"),document.getInt("version")>=6,document.getInt("version")>=7,document.getInt("version")==8))return false;
        return !document.has("backup")||!document.isNull("backup")&&pages(document.getJSONObject("backup").getJSONArray("pages"),false,document.getInt("version")>=6,document.getInt("version")>=7,document.getInt("version")==8);
    }
    private static boolean pages(JSONArray pages,boolean automatic,boolean modern,boolean advanced,boolean current)throws Exception {
        if(pages.length()<1||pages.length()>96)return false;
        HashSet<String> ids=new HashSet<>();int total=0;
        for(int i=0;i<pages.length();i++){
            JSONObject page=pages.getJSONObject(i);String id=page.getString("id");if(!id.matches("[a-f0-9]{16}")||!ids.add(id))return false;
            if(page.has("compact")&&(!current||!Boolean.TRUE.equals(page.opt("compact"))))return false;
            JSONArray widgets=page.getJSONArray("widgets"),portrait=page.getJSONArray("portrait"),landscape=page.getJSONArray("landscape");
            if(widgets.length()>(modern?(automatic?32:64):(automatic?6:12))||(total+=widgets.length())>(current?256:128))return false;
            for(int j=0;j<widgets.length();j++){
                JSONObject widget=widgets.getJSONObject(j);if(widget.has("options")&&!options(widget.getJSONObject("options"),modern,advanced,current))return false;String wid=widget.getString("id"),size=widget.getString("size");
                if(widget.optString("kind").equals("dpad")&&widget.optJSONObject("options")!=null&&widget.getJSONObject("options").has("actionKeys")&&widget.getJSONObject("options").getJSONArray("actionKeys").length()!=5)return false;
                if(!wid.matches("[a-f0-9]{16}")||!ids.add(wid)||!allowed(widget.getString("kind"),size,modern,current)||widget.has("options")&&widget.getJSONObject("options").has("variant")&&!HubComponentCatalog.matches(widget.getString("kind"),widget.getJSONObject("options").getString("variant")))return false;
                int x=widget.getInt("x"),y=widget.getInt("y");if(x<0||y<0||x+(size.charAt(0)-'0')>(modern?8:4)||y+(size.charAt(2)-'0')>(modern?4:3))return false;
            }
            HashSet<String> used=new HashSet<>();
            if(!placements(portrait,widgets,modern?4:3,modern?8:4,used,automatic,false,modern,current)||!placements(landscape,widgets,modern?8:4,modern?4:3,used,automatic,true,modern,current)||used.size()!=widgets.length())return false;
        }
        return true;
    }
    private static boolean placements(JSONArray layout,JSONArray widgets,int columns,int rows,HashSet<String> used,boolean automatic,boolean landscape,boolean modern,boolean current)throws Exception {
        if(layout.length()>(modern?32:6)||(automatic&&layout.length()!=widgets.length()))return false;
        HashSet<String> ids=new HashSet<>();int occupied=0;
        for(int i=0;i<layout.length();i++){
            JSONObject p=layout.getJSONObject(i);String id=p.getString("id"),size=p.getString("size");if(!ids.add(id)||!(modern?size.matches("[1-8]x[1-8]"):size.matches("1x2|2x1|2x2|2x3|3x2")))return false;
            JSONObject widget=null;for(int j=0;j<widgets.length();j++)if(id.equals(widgets.getJSONObject(j).getString("id")))widget=widgets.getJSONObject(j);
            if(widget==null||!allowed(widget.getString("kind"),size,modern,current))return false;
            int x=p.getInt("x"),y=p.getInt("y"),w=size.charAt(0)-'0',h=size.charAt(2)-'0';if(x<0||y<0||x+w>columns||y+h>rows)return false;
            int mask=0;for(int r=y;r<y+h;r++)for(int c=x;c<x+w;c++)mask|=1<<(r*columns+c);if((occupied&mask)!=0)return false;occupied|=mask;used.add(id);
            if(automatic){String original=widget.getString("size");if(w*h!=(original.charAt(0)-'0')*(original.charAt(2)-'0'))return false;if(landscape&&(!size.equals(original)||x!=widget.getInt("x")||y!=widget.getInt("y")))return false;}
        }
        return true;
    }
    static boolean valid(String value) {
        if(value==null || value.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>256000) return false;
        try {
            JSONObject document=new JSONObject(value);
            if(!(document.get("version") instanceof Number versionValue)||versionValue.doubleValue()!=versionValue.intValue())return false;int version=versionValue.intValue();if(version==5||version==6||version==7||version==8){
                for(java.util.Iterator<String> it=document.keys();it.hasNext();)if(!java.util.Arrays.asList("version","mode","pages","backup","appearance","appearances").contains(it.next()))return false;
                if(document.has("appearance")&&(version<7||!(document.get("appearance") instanceof JSONObject a)||!appearance(a)))return false;
                if(document.has("appearances")){
                    if(version!=8||!(document.get("appearances") instanceof JSONObject a)||a.length()!=2||!a.has("portrait")||!a.has("landscape"))return false;
                    for(String direction:new String[]{"portrait","landscape"})if(!a.isNull(direction)&&(!(a.get(direction) instanceof JSONObject style)||!appearance(style)))return false;
                }
                return modern(document);
            }if(version!=1&&version!=2&&version!=3&&version!=4) return false;
            JSONArray pages=document.getJSONArray("pages");
            if(pages.length()<1 || pages.length()>(version==1?8:version==2?32:96)) return false;
            int total=0;HashSet<String> ids=new HashSet<>();
            for(int i=0;i<pages.length();i++) {
                JSONObject page=pages.getJSONObject(i);String id=page.getString("id");
                if(!id.matches("[a-f0-9]{16}") || !ids.add(id)) return false;
                JSONArray widgets=page.getJSONArray("widgets");
                if(widgets.length()>(version==1?32:6) || (total+=widgets.length())>128) return false;
                int occupied=0;
                for(int j=0;j<widgets.length();j++) {
                    JSONObject item=widgets.getJSONObject(j);String widget=item.getString("id");if(!widget.matches("[a-f0-9]{16}") || !ids.add(widget)) return false;
                    if(version>=2){String size=item.getString("size");if(!size.matches("1x2|2x1|2x2|2x3|3x2"))return false;int w=size.charAt(0)-'0',h=size.charAt(2)-'0',x=item.getInt("x"),y=item.getInt("y");if(x<0||y<0||x+w>4||y+h>3)return false;int mask=0;for(int row=y;row<y+h;row++)for(int col=x;col<x+w;col++)mask|=1<<(row*4+col);if((occupied&mask)!=0)return false;occupied|=mask;}
                }
                if(version>=3){
                    JSONArray portrait=page.getJSONArray("portrait");if(portrait.length()!=widgets.length())return false;
                    int used=0;HashSet<String> placed=new HashSet<>();
                    for(int j=0;j<portrait.length();j++){
                        JSONObject item=portrait.getJSONObject(j);String widget=item.getString("id"),size=item.getString("size");if(!placed.add(widget)||!size.matches("1x2|2x1|2x2|2x3|3x2"))return false;
                        JSONObject source=null;for(int k=0;k<widgets.length();k++)if(widget.equals(widgets.getJSONObject(k).getString("id")))source=widgets.getJSONObject(k);
                        if(source==null||!allowed(source.getString("kind"),source.getString("size"),false,false)||!allowed(source.getString("kind"),size,false,false))return false;
                        String original=source.getString("size");if((original.charAt(0)-'0')*(original.charAt(2)-'0')!=(size.charAt(0)-'0')*(size.charAt(2)-'0'))return false;
                        int w=size.charAt(0)-'0',h=size.charAt(2)-'0',x=item.getInt("x"),y=item.getInt("y");if(x<0||y<0||x+w>3||y+h>4)return false;
                        int mask=0;for(int row=y;row<y+h;row++)for(int col=x;col<x+w;col++)mask|=1<<(row*3+col);if((used&mask)!=0)return false;used|=mask;
                    }
                }
            }
            return true;
        } catch(Exception ignored) {return false;}
    }
}
