package com.kuiwaiwai.plumelink;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

// Generated from shared/hub/design-tokens.json.
final class HubDesignTokens {
    static final String REVISION = "f13facf00e2bdb93601357601ba06e744c52fb3cad9c0e3354741de0de568eb3";
    static final class Tone {final int surface,accent;Tone(int surface,int accent){this.surface=surface;this.accent=accent;}}
    static final class Palette {
        final boolean dark;
        final int canvas,surface,ink,muted,edge,accent,onAccent;
        final Map<String,Tone> tones;
        Palette(boolean dark,int canvas,int surface,int ink,int muted,int edge,int accent,int onAccent,String[] names,int[] surfaces,int[] accents){
            this.dark=dark;this.canvas=canvas;this.surface=surface;this.ink=ink;this.muted=muted;this.edge=edge;this.accent=accent;this.onAccent=onAccent;
            Map<String,Tone> map=new HashMap<>();for(int i=0;i<names.length;i++)map.put(names[i],new Tone(surfaces[i],accents[i]));tones=Collections.unmodifiableMap(map);
        }
    }
    static final class Preset {
        final String light,dark,fontFamily;final int radius,gap,shadow;final float gradient;
        Preset(String light,String dark,int radius,int gap,int shadow,float gradient,String fontFamily){this.light=light;this.dark=dark;this.radius=radius;this.gap=gap;this.shadow=shadow;this.gradient=gradient;this.fontFamily=fontFamily;}
    }
    static final class Density {final int inset,gap;Density(int inset,int gap){this.inset=inset;this.gap=gap;}}
    private static final Map<String,Palette> PALETTES=palettes();
    private static final Map<String,Preset> PRESETS=presets();
    private static final Map<String,Density> DENSITIES=densities();
    private static Map<String,Palette> palettes(){
        Map<String,Palette> map=new HashMap<>();
        map.put("system-light",new Palette(false,0xfff4f7fb,0xffffffff,0xff1a202c,0xff5f6b7e,0xffdbe3ef,0xff2563eb,0xffffffff,new String[]{"blue","green","amber","rose","violet","cyan"},new int[]{0xffe9efff,0xffe6f3ec,0xfffff2dc,0xffffe8ee,0xfff0eaff,0xffe4f4f7},new int[]{0xff2868e8,0xff217c54,0xff975a00,0xffa72e57,0xff7048b4,0xff14778b}));
        map.put("system-dark",new Palette(true,0xff111318,0xff1b1e26,0xffedf0f7,0xffa3adbf,0xff303642,0xffa5bdff,0xff122448,new String[]{"blue","green","amber","rose","violet","cyan"},new int[]{0xff24375c,0xff203d34,0xff443522,0xff443039,0xff312c51,0xff1e3943},new int[]{0xffa5bdff,0xff8bd8b1,0xffffcd85,0xffffacc4,0xffc3adff,0xff8ad7e8}));
        map.put("night",new Palette(true,0xff0c1b18,0xff152a25,0xffe3f4e9,0xffa7bdb1,0xff37534a,0xff93d4b6,0xff17362b,new String[]{"blue","green","amber","rose","violet","cyan"},new int[]{0xff1d2228,0xff1d2228,0xff1d2228,0xff1d2228,0xff1d2228,0xff1d2228},new int[]{0xffa2bbdb,0xff90d6c1,0xffe0bf88,0xffdba9b5,0xffb8aedc,0xff90c9d1}));
        map.put("paper",new Palette(false,0xffeee3d4,0xfffff8ec,0xff43382d,0xff75634e,0xffc9b49a,0xff94613c,0xffffffff,new String[]{"blue","green","amber","rose","violet","cyan"},new int[]{0xffeaedf6,0xffe9efe7,0xfff5ecde,0xfff6e7e7,0xfff1eaf0,0xffe8efec},new int[]{0xff2868e8,0xff217c54,0xff975a00,0xffa72e57,0xff7048b4,0xff14778b}));
        map.put("studio-light",new Palette(false,0xffdce7f5,0xfff7fbff,0xff17283e,0xff52647a,0xffb8cbe3,0xff315ea6,0xffffffff,new String[]{"blue","green","amber","rose","violet","cyan"},new int[]{0xffeaf0fd,0xffe9f2ee,0xfff5efe6,0xfff6eaee,0xfff1edf8,0xffe8f1f3},new int[]{0xff2868e8,0xff217c54,0xff975a00,0xffa72e57,0xff7048b4,0xff14778b}));
        map.put("studio-dark",new Palette(true,0xff12131c,0xff1d1e2a,0xfff1effb,0xffb2adc5,0xff353345,0xffbab4ff,0xff21194e,new String[]{"blue","green","amber","rose","violet","cyan"},new int[]{0xff2b2e3f,0xff283138,0xff343033,0xff342c39,0xff2e2c3f,0xff28313d},new int[]{0xffa5bdff,0xff8bd8b1,0xffffcd85,0xffffacc4,0xffc3adff,0xff8ad7e8}));
        map.put("mono-light",new Palette(false,0xffececec,0xffffffff,0xff151515,0xff565656,0xff777777,0xff202020,0xffffffff,new String[]{"blue","green","amber","rose","violet","cyan"},new int[]{0xffffffff,0xffffffff,0xffffffff,0xffffffff,0xffffffff,0xffffffff},new int[]{0xff202020,0xff202020,0xff202020,0xff202020,0xff202020,0xff202020}));
        map.put("mono-dark",new Palette(true,0xff0c0c0c,0xff1b1b1b,0xfff4f4f4,0xffb0b0b0,0xff393939,0xffe9e9e9,0xff111111,new String[]{"blue","green","amber","rose","violet","cyan"},new int[]{0xff303030,0xff303030,0xff303030,0xff303030,0xff303030,0xff303030},new int[]{0xffe9e9e9,0xffe9e9e9,0xffe9e9e9,0xffe9e9e9,0xffe9e9e9,0xffe9e9e9}));
        map.put("graphite",new Palette(true,0xff000000,0xff161616,0xfffafafa,0xffbbbbbb,0xff888888,0xfff0f0f0,0xff151515,new String[]{"blue","green","amber","rose","violet","cyan"},new int[]{0xff202020,0xff202020,0xff202020,0xff202020,0xff202020,0xff202020},new int[]{0xffeeeeee,0xffeeeeee,0xffeeeeee,0xffeeeeee,0xffeeeeee,0xffeeeeee}));
        map.put("pastel",new Palette(false,0xfff0ebf8,0xfffffcff,0xff332b46,0xff71617e,0xffd4c3e9,0xff8758bb,0xffffffff,new String[]{"blue","green","amber","rose","violet","cyan"},new int[]{0xffe9efff,0xffe6f3ec,0xfffff2dc,0xffffe8ee,0xfff0eaff,0xffe4f4f7},new int[]{0xff2868e8,0xff217c54,0xff975a00,0xffa72e57,0xff7048b4,0xff14778b}));
        return Collections.unmodifiableMap(map);
    }
    private static Map<String,Preset> presets(){
        Map<String,Preset> map=new HashMap<>();
        map.put("system",new Preset("system-light","system-dark",18,6,0,0f,"system"));
        map.put("night",new Preset("night","night",24,8,0,0f,"system"));
        map.put("paper",new Preset("paper","paper",28,10,0,0.03f,"serif"));
        map.put("studio",new Preset("studio-light","studio-dark",14,10,3,0.04f,"system"));
        map.put("mono",new Preset("mono-light","mono-dark",4,4,0,0f,"mono"));
        map.put("graphite",new Preset("graphite","graphite",12,6,0,0f,"system"));
        map.put("pastel",new Preset("pastel","pastel",30,10,1,0.08f,"rounded"));
        return Collections.unmodifiableMap(map);
    }
    private static Map<String,Density> densities(){
        Map<String,Density> map=new HashMap<>();
        map.put("compact",new Density(-2,-2));
        map.put("standard",new Density(0,0));
        map.put("relaxed",new Density(2,2));
        return Collections.unmodifiableMap(map);
    }
    static boolean hasPreset(String id){return PRESETS.containsKey(id);}
    static boolean hasDensity(String id){return DENSITIES.containsKey(id);}
    static Preset preset(String id){Preset p=PRESETS.get(id);return p==null?PRESETS.get("system"):p;}
    static Density density(String id){Density d=DENSITIES.get(id);return d==null?DENSITIES.get("standard"):d;}
    static Palette palette(String id){return PALETTES.get(id);}
    private HubDesignTokens(){}
}
