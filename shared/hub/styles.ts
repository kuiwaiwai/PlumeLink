import {z} from 'zod';
import catalog from './catalog.json';
import {widgetOptionsSchema,type WidgetOptions} from './options-schema';
import {validSize,supportedSizes,type WidgetSize} from './grid';
export type WidgetKind=keyof typeof catalog.kinds;
export type LayoutKind=keyof typeof catalog.layouts;
const kinds=Object.keys(catalog.kinds);
const styleSchema=z.object({
 id:z.string().regex(/^[a-z]+-[a-z]+$/).max(32),
 kind:z.custom<WidgetKind>(value=>typeof value==='string'&&kinds.includes(value)),
 layout:z.custom<LayoutKind>(value=>typeof value==='string'&&Object.prototype.hasOwnProperty.call(catalog.layouts,value)),
 title:z.string().min(1).max(48),description:z.string().max(120),
 size:z.custom<WidgetSize>(value=>typeof value==='string'&&validSize(value)),
 align:z.enum(['start','center']).optional(),options:widgetOptionsSchema,
 presentation:z.enum(['value','history','ring','bar']).optional(),clockFormat:z.enum(['time','dateTime']).optional(),
}).strict().refine(style=>catalog.layouts[style.layout].kind===style.kind&&supportedSizes(style.kind).includes(style.size)&&(!style.options.variant||style.options.variant===style.id));
const layoutSchema=z.object({kind:z.string().refine(kind=>kinds.includes(kind)),minWidth:z.number().int().min(1).max(512),minHeight:z.number().int().min(1).max(512),recommendedSizes:z.array(z.string().refine(validSize)).min(1).max(32)}).strict();
const definition=z.object({version:z.literal(1),kinds:z.record(z.string(),z.object({label:z.string().min(1).max(48),data:z.enum(['telemetry','local-clock','local-text','media-session','audio-endpoint','none','connection','local-timer'])}).strict()),layouts:z.record(z.string(),layoutSchema),styles:z.array(styleSchema).min(1).max(128)}).strict().refine(data=>new Set(data.styles.map(style=>style.id)).size===data.styles.length&&data.styles.every(style=>data.layouts[style.layout].recommendedSizes.includes(style.size)));
export const componentCatalog=definition.parse(catalog);
export type WidgetStyle=z.infer<typeof styleSchema>;
export const widgetStyles:WidgetStyle[]=componentCatalog.styles;
export function layoutDefinition(widget:{kind:string;options?:WidgetOptions}){const style=baseStyle(widget.kind,widget.options?.variant);return style?componentCatalog.layouts[style.layout]:undefined;}
export function stylesFor(kind:string){return widgetStyles.filter(style=>style.kind===kind);}
export function baseStyle(kind:string,id?:string){return widgetStyles.find(style=>style.kind===kind&&style.id===id)||stylesFor(kind)[0];}
export function validStyle(kind:string,id:unknown){return typeof id==='string'&&widgetStyles.some(style=>style.kind===kind&&style.id===id);}
export function restyleWidget<T extends {kind:string;options?:WidgetOptions;presentation:string;clockFormat:string;metric:string}>(widget:T,id:string):T {
 const style=baseStyle(widget.kind,id),options={...widget.options,variant:style.id};
 for(const key of ['controlLayout','mediaButtons','textStyle','verticalAlign','showControlLabels','volumeStyle'] as const)delete options[key];
 const presentation=(style.presentation==='ring'||style.presentation==='bar')&&!['cpu','memory','disk'].includes(widget.metric)?'value':style.presentation||widget.presentation;
 return {...widget,options,presentation,clockFormat:style.clockFormat||widget.clockFormat};
}
