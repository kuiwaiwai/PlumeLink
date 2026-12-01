import {z} from 'zod';
import source from './design-tokens.json';

const color=z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const hubAppearanceSchema=z.object({
 preset:z.enum(['system','night','paper','studio','mono','graphite','pastel']),
 custom:z.boolean().optional(),
 density:z.enum(['compact','standard','relaxed']),
 gap:z.number().int().min(4).max(12).optional(),
 canvasColor:color.optional(),surfaceColor:color.optional(),accentColor:color.optional(),textColor:color.optional(),mutedColor:color.optional(),
 cornerRadius:z.number().int().min(0).max(40).optional(),
 fontFamily:z.enum(['system','rounded','serif','mono']).optional(),
}).strict();
export type HubAppearance=z.infer<typeof hubAppearanceSchema>;
export function isCustomAppearance(value:HubAppearance|undefined){
 return !!value&&(value.custom===true||value.density!=='standard'||Object.keys(value).some(key=>!['preset','density','custom'].includes(key)));
}
export function changeBoardAppearance<K extends keyof HubAppearance>(appearance:HubAppearance|undefined,key:K,value:HubAppearance[K]):HubAppearance{
 return key==='preset'?{preset:value as HubAppearance['preset'],density:'standard'}:{preset:'system',density:'standard',...appearance,[key]:value,custom:true};
}
const paletteSchema=z.object({dark:z.boolean(),canvas:color,surface:color,ink:color,muted:color,edge:color,accent:color,onAccent:color,tones:z.record(z.string(),z.object({accent:color,surface:color}).strict())}).strict();
const presetSchema=z.object({label:z.string(),light:z.string(),dark:z.string(),radius:z.number().int().min(0).max(40),gap:z.number().int().min(4).max(12),shadow:z.number().int().min(0).max(4),gradient:z.number().min(0).max(.5),fontFamily:z.enum(['system','rounded','serif','mono'])}).strict();
export const hubDesign=z.object({version:z.literal(1),presets:z.record(z.string(),presetSchema),densities:z.record(z.string(),z.object({label:z.string(),inset:z.number().int().min(-4).max(4),gap:z.number().int().min(-4).max(4)}).strict()),palettes:z.record(z.string(),paletteSchema)}).strict().parse(source);
const channels=(color:string)=>[1,3,5].map(index=>parseInt(color.slice(index,index+2),16));
export function mixColor(background:string,foreground:string,amount:number){const a=channels(background),b=channels(foreground);return '#'+a.map((value,i)=>Math.round(value*(1-amount)+b[i]*amount).toString(16).padStart(2,'0')).join('');}
const luminance=(color:string)=>channels(color).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((sum,n,i)=>sum+n*[.2126,.7152,.0722][i],0);
export function contrastRatio(a:string,b:string){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
export function readableInk(background:string,preferred:string){return contrastRatio(background,preferred)>=4.5?preferred:contrastRatio(background,'#ffffff')>contrastRatio(background,'#111111')?'#ffffff':'#111111';}
export function resolveBoardDesign(appearance:HubAppearance|undefined){
 const preset=hubDesign.presets[appearance?.preset||'system'],density=hubDesign.densities[appearance?.density||'standard'];
 const palette=hubDesign.palettes[preset.light];
 const canvas=appearance?.canvasColor||palette.canvas,surface=appearance?.surfaceColor||palette.surface,accent=appearance?.accentColor||palette.accent;
 const tones:typeof palette.tones={...palette.tones,...(appearance?.accentColor?{blue:{accent,surface:mixColor(surface,accent,.10)}}:{})};
 if(appearance?.surfaceColor)for(const key of Object.keys(tones))tones[key]={...tones[key],surface};
 return {...palette,tones,canvas,surface,customSurface:!!appearance?.surfaceColor,accent,ink:appearance?.textColor||readableInk(surface,palette.ink),muted:appearance?.mutedColor||readableInk(surface,palette.muted),onAccent:readableInk(accent,palette.onAccent),
   canvasInk:appearance?.textColor||readableInk(canvas,palette.ink),canvasMuted:appearance?.mutedColor||readableInk(canvas,palette.muted),
   radius:appearance?.cornerRadius??preset.radius,gap:appearance?.gap??Math.max(4,Math.min(12,preset.gap+density.gap)),
   insetOffset:density.inset,shadow:preset.shadow,gradient:preset.gradient,fontFamily:appearance?.fontFamily||preset.fontFamily};
}
export function hasWidgetBorder(design:Pick<ReturnType<typeof resolveBoardDesign>,'shadow'>,surface:string,showBorder?:boolean){
 return showBorder??(surface==='outline'||surface==='filled'&&design.shadow===0);
}
export function resolveTileColors(design:ReturnType<typeof resolveBoardDesign>,tone:string,surface:string,overrides:{backgroundColor?:string;accentColor?:string;textColor?:string;mutedColor?:string;showBorder?:boolean}){
 const tint=design.tones[tone];
 const background=overrides.backgroundColor||tint?.surface||design.surface,accent=overrides.accentColor||tint?.accent||design.accent;
 return {border:overrides.showBorder===false||surface==='bare'&&overrides.showBorder!==true?'transparent':accent,background,backgroundEnd:overrides.backgroundColor||design.customSurface?background:mixColor(background,design.canvas,design.gradient),accent,
   ink:overrides.textColor||(surface!=='filled'?design.canvasInk:design.ink),muted:overrides.mutedColor||(surface!=='filled'?design.canvasMuted:design.muted),
   onAccent:readableInk(accent,design.onAccent)};
}
