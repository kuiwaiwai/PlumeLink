import {readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const hex=value=>'0xff'+value.slice(1);
export async function generateHubDesign({check=false}={}){
 const design=JSON.parse(await readFile(resolve(root,'shared/hub/design-tokens.json'),'utf8'));
 const roles=['canvas','surface','ink','muted','edge','accent','onAccent'];
 if(design.version!==1||!design.presets||!design.palettes||!design.densities)throw new Error('Invalid HuB design');
 for(const palette of Object.values(design.palettes))if(typeof palette.dark!=='boolean'||roles.some(key=>!/^#[0-9a-fA-F]{6}$/.test(palette[key]))||Object.values(palette.tones).some(tone=>!/^#[0-9a-fA-F]{6}$/.test(tone.surface)||!/^#[0-9a-fA-F]{6}$/.test(tone.accent)))throw new Error('Invalid HuB palette');
 for(const preset of Object.values(design.presets))if(!design.palettes[preset.light]||!design.palettes[preset.dark]||!Number.isInteger(preset.radius)||preset.radius<0||preset.radius>40||!Number.isInteger(preset.gap)||preset.gap<4||preset.gap>12||!Number.isInteger(preset.shadow)||preset.shadow<0||preset.shadow>4||!Number.isFinite(preset.gradient)||preset.gradient<0||preset.gradient>.5)throw new Error('Invalid HuB preset');
 for(const density of Object.values(design.densities))if(!Number.isInteger(density.inset)||Math.abs(density.inset)>4||!Number.isInteger(density.gap)||Math.abs(density.gap)>4)throw new Error('Invalid HuB density');
 const hash=createHash('sha256').update(JSON.stringify(design)).digest('hex');
 const source=`package com.kuiwaiwai.plumelink;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

// Generated from shared/hub/design-tokens.json.
final class HubDesignTokens {
    static final String REVISION = "${hash}";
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
${Object.entries(design.palettes).map(([id,p])=>`        map.put(${JSON.stringify(id)},new Palette(${p.dark},${roles.map(key=>hex(p[key])).join(',')},new String[]{${Object.keys(p.tones).map(JSON.stringify).join(',')}},new int[]{${Object.values(p.tones).map(t=>hex(t.surface)).join(',')}},new int[]{${Object.values(p.tones).map(t=>hex(t.accent)).join(',')}}));`).join('\n')}
        return Collections.unmodifiableMap(map);
    }
    private static Map<String,Preset> presets(){
        Map<String,Preset> map=new HashMap<>();
${Object.entries(design.presets).map(([id,p])=>`        map.put(${JSON.stringify(id)},new Preset(${JSON.stringify(p.light)},${JSON.stringify(p.dark)},${p.radius},${p.gap},${p.shadow},${p.gradient}f,${JSON.stringify(p.fontFamily)}));`).join('\n')}
        return Collections.unmodifiableMap(map);
    }
    private static Map<String,Density> densities(){
        Map<String,Density> map=new HashMap<>();
${Object.entries(design.densities).map(([id,d])=>`        map.put(${JSON.stringify(id)},new Density(${d.inset},${d.gap}));`).join('\n')}
        return Collections.unmodifiableMap(map);
    }
    static boolean hasPreset(String id){return PRESETS.containsKey(id);}
    static boolean hasDensity(String id){return DENSITIES.containsKey(id);}
    static Preset preset(String id){Preset p=PRESETS.get(id);return p==null?PRESETS.get("system"):p;}
    static Density density(String id){Density d=DENSITIES.get(id);return d==null?DENSITIES.get("standard"):d;}
    static Palette palette(String id){return PALETTES.get(id);}
    private HubDesignTokens(){}
}
`;
 const path=resolve(root,'android-app/app/src/main/java/com/kuiwaiwai/plumelink/HubDesignTokens.java');
 let old='';try{old=await readFile(path,'utf8');}catch(error){if(error.code!=='ENOENT')throw error;}
 if(old.replace(/\r\n/g,'\n')!==source){if(check)throw new Error('HuB design tokens are out of date. Run npm run generate:hub-catalog.');await writeFile(path,source);}
 return {revision:hash};
}
