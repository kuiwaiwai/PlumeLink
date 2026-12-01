package com.kuiwaiwai.plumelink;

import org.json.JSONObject;

final class HubBoardStyle {
    final HubDesignTokens.Palette palette;
    final boolean dark,customAccent,customSurface;
    final int canvas,surface,ink,muted,accent,onAccent,canvasInk,canvasMuted,radius,gap,insetOffset,shadow;
    final float gradient;
    final String fontFamily,signature;
    private HubBoardStyle(JSONObject appearance){
        JSONObject a=appearance==null?new JSONObject():appearance;
        HubDesignTokens.Preset preset=HubDesignTokens.preset(a.optString("preset","system"));
        HubDesignTokens.Density density=HubDesignTokens.density(a.optString("density","standard"));
        palette=HubDesignTokens.palette(preset.light);dark=palette.dark;
        canvas=color(a,"canvasColor",palette.canvas);surface=color(a,"surfaceColor",palette.surface);customSurface=a.has("surfaceColor");accent=color(a,"accentColor",palette.accent);customAccent=a.has("accentColor");
        ink=color(a,"textColor",readable(surface,palette.ink));muted=color(a,"mutedColor",readable(surface,palette.muted));onAccent=readable(accent,palette.onAccent);canvasInk=color(a,"textColor",readable(canvas,palette.ink));canvasMuted=color(a,"mutedColor",readable(canvas,palette.muted));
        radius=Math.max(0,Math.min(40,a.optInt("cornerRadius",preset.radius)));gap=Math.max(4,Math.min(12,a.optInt("gap",preset.gap+density.gap)));
        insetOffset=density.inset;shadow=preset.shadow;gradient=preset.gradient;fontFamily=a.optString("fontFamily",preset.fontFamily);
        signature=a.toString();
    }
    static HubBoardStyle resolve(JSONObject appearance){return new HubBoardStyle(appearance);}
    int toneSurface(String name){if(customSurface)return surface;if(customAccent&&name.equals("blue"))return mix(surface,accent,.10f);HubDesignTokens.Tone tone=palette.tones.get(name);return tone==null?surface:tone.surface;}
    int toneAccent(String name){if(customAccent&&name.equals("blue"))return accent;HubDesignTokens.Tone tone=palette.tones.get(name);return tone==null?accent:tone.accent;}
    boolean hasBorder(String surface){return surface.equals("outline")||surface.equals("filled")&&shadow==0;}
    boolean hasBorder(String surface,JSONObject options){return options.has("showBorder")?options.optBoolean("showBorder"):hasBorder(surface);}
    static int color(JSONObject object,String key,int fallback){String value=object.optString(key);return value.matches("#[0-9a-fA-F]{6}")?(int)(0xff000000L|Long.parseLong(value.substring(1),16)):fallback;}
    static int mix(int background,int foreground,float amount){int result=0xff000000;for(int shift:new int[]{16,8,0})result|=Math.round(((background>>shift)&255)*(1-amount)+((foreground>>shift)&255)*amount)<<shift;return result;}
    private static double luminance(int color){double result=0;double[] weights={.2126,.7152,.0722};for(int i=0;i<3;i++){double value=((color>>(16-i*8))&255)/255.0;result+=(value<=.04045?value/12.92:Math.pow((value+.055)/1.055,2.4))*weights[i];}return result;}
    static double contrast(int a,int b){double x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
    static int readable(int background,int preferred){return contrast(background,preferred)>=4.5?preferred:contrast(background,0xffffffff)>contrast(background,0xff111111)?0xffffffff:0xff111111;}
}
