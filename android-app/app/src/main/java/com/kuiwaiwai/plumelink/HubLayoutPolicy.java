package com.kuiwaiwai.plumelink;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

// Generated from shared/hub/layout-policy.json.
final class HubLayoutPolicy {
    static final String REVISION = "36468f095b1a0a780e1072ac170adb69842167dd92045532a4800321d2640b85";
    static final int TARGET = 48;
    static final int CONTROL_GAP = 4;
    static final int GAP = 8;
    static final int COMPACT_GAP = 4;
    static final int HEADER_LINE = 16;
    static final int CAPTION_LINE = 16;
    static final int PLOT_MINIMUM = 14;
    static final int MINIMUM_READING = 24;
    static final int MAXIMUM_INSET = 20;
    static final class Structure {
        final float inset,widthScale,heightScale,maximumReading,primaryHeight;
        Structure(float inset,float widthScale,float heightScale,float maximumReading,float primaryHeight){
            this.inset=inset;this.widthScale=widthScale;this.heightScale=heightScale;this.maximumReading=maximumReading;this.primaryHeight=primaryHeight;
        }
    }
    private static final Map<String,Structure> STRUCTURES=create();
    private static Map<String,Structure> create(){
        Map<String,Structure> structures=new HashMap<>();
        structures.put("metric.reading",new Structure(14f,0.36f,0.46f,84f,24f));
        structures.put("metric.trend",new Structure(14f,0.36f,0.4f,72f,24f));
        structures.put("metric.gauge",new Structure(14f,0.34f,0.38f,72f,48f));
        structures.put("clock.editorial",new Structure(18f,0.36f,0.55f,112f,36f));
        structures.put("clock.digits",new Structure(16f,0.58f,0.4f,112f,48f));
        structures.put("clock.dial",new Structure(12f,0.36f,0.4f,84f,64f));
        structures.put("media.transport",new Structure(12f,0.34f,0.4f,72f,48f));
        structures.put("media.panel",new Structure(16f,0.34f,0.4f,72f,100f));
        structures.put("media.primary",new Structure(12f,0.34f,0.4f,72f,48f));
        structures.put("volume.panel",new Structure(16f,0.34f,0.4f,72f,100f));
        structures.put("volume.transport",new Structure(12f,0.34f,0.4f,72f,48f));
        structures.put("volume.column",new Structure(12f,0.34f,0.4f,72f,152f));
        structures.put("action.tile",new Structure(14f,0.34f,0.4f,72f,48f));
        structures.put("action.capsule",new Structure(12f,0.34f,0.4f,72f,48f));
        structures.put("action.icon",new Structure(10f,0.34f,0.4f,72f,48f));
        structures.put("text.note",new Structure(16f,0.34f,0.4f,72f,32f));
        structures.put("text.heading",new Structure(16f,0.34f,0.4f,72f,32f));
        structures.put("text.label",new Structure(12f,0.34f,0.4f,72f,24f));
        structures.put("media.poster",new Structure(12f,0.36f,0.46f,84f,48f));
        structures.put("media.vinyl",new Structure(12f,0.36f,0.46f,84f,48f));
        structures.put("media.editorial",new Structure(12f,0.36f,0.46f,84f,48f));
        structures.put("metric.spark",new Structure(12f,0.36f,0.46f,84f,24f));
        structures.put("metric.led",new Structure(12f,0.36f,0.46f,84f,24f));
        structures.put("system.split",new Structure(12f,0.36f,0.46f,84f,24f));
        structures.put("system.quad",new Structure(12f,0.36f,0.46f,84f,24f));
        structures.put("system.stack",new Structure(12f,0.36f,0.46f,84f,24f));
        structures.put("action.deck",new Structure(12f,0.36f,0.46f,84f,48f));
        structures.put("action.keys",new Structure(12f,0.36f,0.46f,84f,48f));
        structures.put("action.list",new Structure(12f,0.36f,0.46f,84f,48f));
        structures.put("launcher.grid",new Structure(12f,0.36f,0.46f,84f,48f));
        structures.put("launcher.dock",new Structure(12f,0.36f,0.46f,84f,48f));
        structures.put("launcher.list",new Structure(12f,0.36f,0.46f,84f,48f));
        structures.put("clock.world",new Structure(12f,0.36f,0.46f,84f,24f));
        structures.put("text.checklist",new Structure(12f,0.36f,0.46f,84f,24f));
        structures.put("text.terminal",new Structure(12f,0.36f,0.46f,84f,24f));
        structures.put("connection.card",new Structure(12f,0.36f,0.46f,84f,24f));
        structures.put("connection.minimal",new Structure(12f,0.36f,0.46f,84f,24f));
        structures.put("connection.detail",new Structure(12f,0.36f,0.46f,84f,24f));
        structures.put("timer.capsule",new Structure(12f,0.36f,0.46f,84f,48f));
        structures.put("timer.digital",new Structure(12f,0.36f,0.46f,84f,48f));
        structures.put("timer.ring",new Structure(12f,0.36f,0.46f,84f,48f));
        structures.put("volume.mute",new Structure(12f,0.36f,0.46f,84f,48f));
        structures.put("pet-companion",new Structure(8f,0.36f,0.46f,84f,48f));
        structures.put("pet-stage",new Structure(8f,0.36f,0.46f,84f,48f));
        structures.put("calendar.month",new Structure(12f,0.36f,0.4f,84f,24f));
        structures.put("calendar.agenda",new Structure(12f,0.36f,0.4f,84f,24f));
        structures.put("countdown.days",new Structure(12f,0.36f,0.4f,84f,24f));
        structures.put("countdown.weeks",new Structure(12f,0.36f,0.4f,84f,24f));
        structures.put("dpad.cross",new Structure(12f,0.36f,0.4f,84f,24f));
        structures.put("dpad.round",new Structure(12f,0.36f,0.4f,84f,24f));
        structures.put("image.picture",new Structure(4f,0.36f,0.46f,84f,48f));
        return Collections.unmodifiableMap(structures);
    }
    static String layout(String variant){HubComponentCatalog.Definition definition=HubComponentCatalog.get(variant);return definition==null?"metric.reading":definition.layout;}
    static Structure get(String layout){Structure structure=STRUCTURES.get(layout);return structure==null?STRUCTURES.get("metric.reading"):structure;}
    private HubLayoutPolicy(){}
}
