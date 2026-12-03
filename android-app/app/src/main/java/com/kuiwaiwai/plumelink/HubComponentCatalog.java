package com.kuiwaiwai.plumelink;

import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

// Generated from shared/hub/catalog.json.
final class HubComponentCatalog {
    static final String REVISION = "6401ba9aaa6f7c40522692faea1943a5075f9d361541c4e8d0e874080f921902";
    static boolean legacy(String id){return java.util.Arrays.asList("metric-value","metric-edge","metric-ring","clock-editorial","clock-stack","clock-dial","media-transport","media-split","media-focus","volume-rocker","volume-strip","volume-column","action-tile","action-capsule","action-icon","text-note","text-heading","text-label").contains(id);}
    static boolean icon(String id){return java.util.Arrays.asList("star","bolt","bell","grid","monitor","pointer","volume","search","switch","left","up","down","right","layers","keyboard","command","mic","gamepad","settings","activity","heart","idea","play","previous","nexttrack","stop","clock","text","scissors","lock","browser","terminal","folder","music","copy","paste","disc").contains(id);}
    static final class Definition {
        final String id,kind,layout;
        final int minimumWidth,minimumHeight;
        final List<String> recommendedSizes;
        Definition(String id,String kind,String layout,int width,int height,String[] sizes){
            this.id=id;this.kind=kind;this.layout=layout;minimumWidth=width;minimumHeight=height;
            recommendedSizes=Collections.unmodifiableList(Arrays.asList(sizes));
        }
    }
    private static final Map<String,Definition> STYLES=create();
    private static Map<String,Definition> create(){
        Map<String,Definition> styles=new HashMap<>();
        Definition[] definitions={
        new Definition("metric-value", "metric", "metric.reading", 48, 48, new String[]{"1x1", "2x1", "1x2", "2x2", "4x2", "2x4"}),
        new Definition("metric-edge", "metric", "metric.trend", 80, 72, new String[]{"2x1", "1x2", "2x2", "4x2", "2x4"}),
        new Definition("metric-ring", "metric", "metric.gauge", 96, 96, new String[]{"2x2", "3x3", "4x4"}),
        new Definition("clock-editorial", "clock", "clock.editorial", 132, 88, new String[]{"2x1", "2x2", "4x2", "2x4", "4x3", "3x4", "1x2"}),
        new Definition("clock-stack", "clock", "clock.digits", 80, 120, new String[]{"2x2", "2x4", "4x2", "4x4"}),
        new Definition("clock-dial", "clock", "clock.dial", 96, 96, new String[]{"2x2", "3x3", "4x4"}),
        new Definition("media-transport", "media", "media.transport", 152, 48, new String[]{"2x2", "4x1", "1x4", "4x2", "2x4"}),
        new Definition("media-split", "media", "media.panel", 100, 100, new String[]{"2x2", "4x2", "2x4", "4x3", "3x4"}),
        new Definition("media-focus", "media", "media.primary", 48, 48, new String[]{"2x2", "2x4", "4x2"}),
        new Definition("volume-rocker", "volume", "volume.panel", 100, 100, new String[]{"2x2", "4x2", "2x4", "3x3"}),
        new Definition("volume-strip", "volume", "volume.transport", 152, 48, new String[]{"2x2", "4x1", "1x4", "4x2", "2x4"}),
        new Definition("volume-column", "volume", "volume.column", 48, 152, new String[]{"1x4", "2x2", "2x4", "4x2", "4x1"}),
        new Definition("action-tile", "action", "action.tile", 72, 88, new String[]{"1x2", "2x1", "2x2", "4x2", "2x4"}),
        new Definition("action-capsule", "action", "action.capsule", 104, 48, new String[]{"2x1", "1x2", "2x2", "4x2", "2x4"}),
        new Definition("action-icon", "action", "action.icon", 48, 48, new String[]{"1x2", "2x1", "2x2"}),
        new Definition("text-note", "text", "text.note", 96, 96, new String[]{"2x2", "3x3", "4x2", "2x4", "4x4"}),
        new Definition("text-heading", "text", "text.heading", 96, 48, new String[]{"2x2", "4x2", "2x4"}),
        new Definition("text-label", "text", "text.label", 96, 48, new String[]{"2x2", "3x2", "2x3", "4x2", "2x4"}),
        new Definition("media-poster", "media", "media.poster", 48, 48, new String[]{"4x2", "2x4", "2x2", "2x1", "1x2"}),
        new Definition("media-vinyl", "media", "media.vinyl", 48, 48, new String[]{"2x2", "4x2", "2x4", "2x1", "1x2"}),
        new Definition("media-editorial", "media", "media.editorial", 48, 48, new String[]{"4x2", "2x4", "2x2", "2x1", "1x2"}),
        new Definition("metric-spark", "metric", "metric.spark", 48, 48, new String[]{"2x2", "4x2", "2x4"}),
        new Definition("metric-led", "metric", "metric.led", 48, 48, new String[]{"2x1", "1x2", "2x2", "4x2", "2x4"}),
        new Definition("system-split", "system", "system.split", 96, 48, new String[]{"2x2", "4x2", "2x4", "4x4"}),
        new Definition("system-quad", "system", "system.quad", 96, 48, new String[]{"4x4", "2x2", "4x2", "2x4"}),
        new Definition("system-stack", "system", "system.stack", 96, 48, new String[]{"2x2", "4x2", "2x4", "4x4"}),
        new Definition("action-deck", "action", "action.deck", 48, 48, new String[]{"2x2", "4x2", "2x4"}),
        new Definition("action-keys", "action", "action.keys", 48, 48, new String[]{"2x2", "4x2", "2x4"}),
        new Definition("action-list", "action", "action.list", 48, 48, new String[]{"2x4", "4x2", "2x2"}),
        new Definition("launch-grid", "launcher", "launcher.grid", 48, 48, new String[]{"2x2", "4x2", "2x4"}),
        new Definition("launch-dock", "launcher", "launcher.dock", 48, 48, new String[]{"4x1", "1x4", "2x2", "4x2", "2x4"}),
        new Definition("launch-list", "launcher", "launcher.list", 48, 48, new String[]{"2x4", "4x2", "2x2"}),
        new Definition("clock-world", "clock", "clock.world", 48, 48, new String[]{"4x2", "2x4", "2x2"}),
        new Definition("text-checklist", "text", "text.checklist", 96, 48, new String[]{"2x2", "4x2", "2x4", "4x4"}),
        new Definition("text-terminal", "text", "text.terminal", 96, 48, new String[]{"4x2", "2x4", "2x2", "4x4"}),
        new Definition("connection-card", "connection", "connection.card", 48, 48, new String[]{"2x1", "1x2", "2x2", "4x2", "2x4"}),
        new Definition("connection-minimal", "connection", "connection.minimal", 48, 48, new String[]{"2x1", "1x2", "2x2", "4x2", "2x4"}),
        new Definition("connection-detail", "connection", "connection.detail", 48, 48, new String[]{"2x1", "1x2", "2x2", "4x2", "2x4"}),
        new Definition("timer-capsule", "timer", "timer.capsule", 48, 48, new String[]{"2x1", "1x2", "2x2", "4x2", "2x4"}),
        new Definition("timer-digital", "timer", "timer.digital", 48, 48, new String[]{"2x1", "1x2", "2x2", "4x2", "2x4"}),
        new Definition("timer-ring", "timer", "timer.ring", 48, 48, new String[]{"2x2", "4x2", "2x4", "2x1", "1x2"}),
        new Definition("volume-mute", "volume", "volume.mute", 48, 48, new String[]{"1x2", "2x1", "2x2", "4x2", "2x4"}),
        new Definition("pet-companion", "pet", "pet-companion", 96, 104, new String[]{"2x2", "4x2", "2x4", "4x4"}),
        new Definition("pet-stage", "pet", "pet-stage", 96, 104, new String[]{"2x2", "4x2", "2x4", "4x4"}),
        new Definition("calendar-month", "calendar", "calendar.month", 260, 260, new String[]{"3x3", "3x4", "4x3", "4x4"}),
        new Definition("calendar-agenda", "calendar", "calendar.agenda", 260, 260, new String[]{"3x3", "3x4", "4x3", "4x4"}),
        new Definition("countdown-days", "countdown", "countdown.days", 180, 180, new String[]{"2x2", "2x3", "3x2", "3x3", "3x4", "4x3", "4x4"}),
        new Definition("countdown-weeks", "countdown", "countdown.weeks", 180, 180, new String[]{"2x2", "2x3", "3x2", "3x3", "3x4", "4x3", "4x4"}),
        new Definition("dpad-cross", "dpad", "dpad.cross", 260, 260, new String[]{"3x3", "3x4", "4x3", "4x4"}),
        new Definition("dpad-round", "dpad", "dpad.round", 260, 260, new String[]{"3x3", "3x4", "4x3", "4x4"}),
        new Definition("image-picture", "image", "image.picture", 64, 64, new String[]{"2x2", "4x2", "2x4", "4x4", "1x1", "4x3", "3x4"})
        };
        for(Definition definition:definitions)styles.put(definition.id,definition);
        return Collections.unmodifiableMap(styles);
    }
    static Definition get(String id){return STYLES.get(id);}
    static boolean contains(String id){return STYLES.containsKey(id);}
    static boolean matches(String kind,String id){Definition definition=get(id);return definition!=null&&definition.kind.equals(kind);}
    private HubComponentCatalog(){}
}
