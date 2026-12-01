import {defaultTarget} from "./calendar";
import { z } from "zod";
import {restorePages,updatedBackup} from "./independent-pages";
import { placeWidgets, validGrid, cellMask, supportedSizes, area, rotateWidgets, hubGrid, portraitGrid, validSize, widgetSizes, type WidgetSize } from "./grid";
import { shortcutIconNames } from "./icons";
import { widgetOptionsSchema } from "./options";
import {baseStyle,validStyle} from "./styles";
import {parseLegacyHub} from "./migration";
import {parseVersionSix} from "./migration-v6";
import {parseVersionSeven} from './migration-v7';
import {allowedHubAction,hubStepSchema,defaultActionKeys,defaultLaunchItems} from './actions';
import {hubAppearanceSchema} from "./design";

export const hubLimits = { pages: 96, perPage: 32, widgets: 256, bytes: 256000, history: 60 } as const;
export const metrics = ["cpu", "memory", "memoryUsed", "disk", "diskFree", "networkIn", "networkOut", "uptime", "latency"] as const;
export const metricNames = ["CPU 使用率", "内存使用率", "已用内存", "系统盘使用率", "系统盘剩余空间", "网络接收", "网络发送", "电脑运行时间", "连接延迟"] as const;
export const allowedAction = allowedHubAction;
const title = z.string().trim().min(1).max(48).refine(value => !/[\x00-\x1f\x7f]/.test(value));
const id = z.string().regex(/^[a-f0-9]{16}$/);
const widgetBase = z.object({
  id, title, kind: z.enum(["metric", "action", "clock", "text", "media", "volume", "system", "launcher", "connection", "timer", "pet", "calendar", "countdown", "dpad", "image"]),
  icon: z.string().refine(value => shortcutIconNames.includes(value)),
  tone: z.enum(["neutral", "blue", "green", "amber", "rose", "violet", "cyan"]),
  align: z.enum(["start", "center"]), fontSize: z.enum(["small", "normal", "large"]), showLabel: z.boolean(),
  clockFormat: z.enum(["time", "date", "dateTime", "seconds"]),
  metric: z.enum(metrics), presentation: z.enum(["value", "bar", "history", "ring"]),
  options: widgetOptionsSchema.optional(),
  threshold: z.number().int().min(0).max(100), decimals: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  text: z.string().max(1000).refine(value => !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)),
  confirm: z.boolean(), steps: z.array(hubStepSchema).max(8),
}).strict();
const commandBounds = (widget: z.infer<typeof widgetBase>) => (widget.kind !== "action" || widget.steps.length > 0) && (widget.kind!=="dpad"||!widget.options?.actionKeys||widget.options.actionKeys.length===5) && widget.steps.reduce((sum, step) => sum + step.delay, 0) <= 5000 && (!widget.options?.variant||validStyle(widget.kind,widget.options.variant));
const widgetSchema = widgetBase.extend({size:z.custom<WidgetSize>(value=>typeof value==="string"&&validSize(value)),x:z.number().int().min(0).max(7),y:z.number().int().min(0).max(3)}).refine(commandBounds);
const interval = z.union([z.literal(1),z.literal(2),z.literal(5),z.literal(10)]);
const placementSchema=z.object({id,size:z.custom<WidgetSize>(value=>typeof value==="string"&&validSize(value)),x:z.number().int().min(0).max(3),y:z.number().int().min(0).max(7)}).strict();
const pageBase=z.object({id,title,interval,compact:z.literal(true).optional(),widgets:z.array(widgetSchema).max(hubLimits.perPage)}).strict();
const uniqueIds = (value:{pages:{id:string;widgets:{id:string}[]}[]}) => {const ids=value.pages.flatMap(page=>[page.id,...page.widgets.map(widget=>widget.id)]);return new Set(ids).size===ids.length;};
const landscapePlacement=placementSchema.extend({x:z.number().int().min(0).max(7),y:z.number().int().min(0).max(3)});
const pageSchema=pageBase.extend({widgets:z.array(widgetSchema).max(64),portrait:z.array(placementSchema).max(32),landscape:z.array(landscapePlacement).max(32)}).refine(page=>{
  if(!validGrid(page.landscape)||!validGrid(page.portrait,portraitGrid))return false;
  const used=new Set<string>();
  for(const layout of [page.portrait,page.landscape]){
    const ids=new Set<string>();
    for(const position of layout){const widget=page.widgets.find(w=>w.id===position.id);if(!widget||ids.has(position.id)||!supportedSizes(widget.kind).includes(position.size))return false;ids.add(position.id);used.add(position.id);}
  }
  return page.widgets.every(w=>used.has(w.id)&&supportedSizes(w.kind).includes(w.size)&&cellMask(w.size,w.x,w.y)!==0);
});
const pagesSchema=z.array(pageSchema).min(1).max(hubLimits.pages)
  .refine(pages=>pages.reduce((sum,page)=>sum+page.widgets.length,0)<=hubLimits.widgets)
  .refine(pages=>uniqueIds({pages}));
const schema=z.object({version:z.literal(8),appearance:hubAppearanceSchema.optional(),appearances:z.object({portrait:hubAppearanceSchema.nullable(),landscape:hubAppearanceSchema.nullable()}).strict().optional(),mode:z.enum(["auto","separate"]).default("auto"),pages:pagesSchema,backup:z.object({pages:pagesSchema}).strict().optional()}).strict().refine(document=>document.mode!=="auto"||document.pages.every(page=>{
  if(page.widgets.length>32||page.portrait.length!==page.widgets.length||page.landscape.length!==page.widgets.length||!validGrid(page.widgets))return false;
  return page.widgets.every(w=>page.portrait.some(p=>p.id===w.id&&area(p.size)===area(w.size))&&page.landscape.some(p=>p.id===w.id&&p.size===w.size&&p.x===w.x&&p.y===w.y));
}));
export type HubWidget = z.infer<typeof widgetSchema>;
export type HubPage = z.infer<typeof pageSchema>;
export type HubDocument = z.infer<typeof schema>;
export function hubId() { const bytes = new Uint8Array(8); crypto.getRandomValues(bytes); return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join(""); }
type Position=z.infer<typeof placementSchema>;
const positions=(widgets:HubWidget[]):Position[]=>widgets.map(({id,size,x,y})=>({id,size,x,y}));
export function viewHub(document:HubDocument,landscape:boolean):HubDocument {
  return {...document,appearance:document.appearances?(document.appearances[landscape?'landscape':'portrait']??undefined):document.appearance,pages:document.pages.map(page=>({...page,widgets:(landscape?page.landscape:page.portrait).map(position=>({...page.widgets.find(w=>w.id===position.id)!,...position}))}))};
}
export function normalizeHub(document:HubDocument,landscape:boolean,previous?:HubDocument):HubDocument|null {
  const pages:HubPage[]=[];
  for(const page of document.pages) {
    if(page.widgets.some(w=>!supportedSizes(w.kind).includes(w.size)))return null;
    const visible=placeWidgets(page.widgets,undefined,landscape?hubGrid:portraitGrid);if(!visible)return null;
    const old=previous?.pages.find(p=>p.id===page.id);
    if(document.mode==="separate"){
      const other=old?(landscape?old.portrait:old.landscape):[];
      const current=positions(visible),used=new Set([...current,...other].map(p=>p.id));
      const originals=[...(old?.widgets||[]),...visible.filter(w=>!old?.widgets.some(o=>o.id===w.id))];
      const land=landscape?current:other;
      const bank=originals.filter(w=>used.has(w.id)).map(w=>{const shared=visible.find(v=>v.id===w.id)||w,p=land.find(p=>p.id===w.id);const size=p?.size||(cellMask(shared.size,0,0)?shared.size:`${widgetSizes[shared.size][1]}x${widgetSizes[shared.size][0]}` as WidgetSize);return {...shared,size,x:p?.x||0,y:p?.y||0};});
      pages.push({...page,widgets:bank,portrait:landscape?other:current,landscape:land});continue;
    }
    const oldVisible=old&&(landscape?old.landscape:old.portrait);
    const unchanged=oldVisible?.length===visible.length&&visible.every(w=>oldVisible.some(p=>p.id===w.id&&p.size===w.size&&p.x===w.x&&p.y===w.y));
    const oldOpposite=old&&(landscape?old.portrait:old.landscape);
    const opposite=unchanged&&oldOpposite?visible.map(w=>{const p=oldOpposite.find(p=>p.id===w.id)!;return {...w,size:p.size,x:p.x,y:p.y};}):rotateWidgets(visible,landscape?portraitGrid:hubGrid);
    if(!opposite)return null;
    const land=landscape?visible:opposite;
    pages.push({...page,widgets:land,landscape:positions(land),portrait:positions(landscape?opposite:visible)});
  }
  const backup=updatedBackup(document.backup,previous,pages);
  try{return schema.parse({...document,appearance:document.appearances?undefined:document.appearance,version:8,pages,...(document.backup?{backup}:{})});}catch{return null;}
}
export function setHubMode(document:HubDocument,mode:HubDocument["mode"],landscape:boolean):HubDocument|null {
  if(mode===document.mode)return document;
  if(mode==="auto")return normalizeHub({...viewHub(document,landscape),mode,backup:{pages:document.pages}},landscape);
  if(!document.backup)return schema.parse({...document,mode});
  const restored=restorePages(document.pages,document.backup.pages,hubId);
  try{return schema.parse({...document,mode,pages:restored,backup:undefined});}catch{return null;}
}
function migrateLegacy(value:string):HubDocument|null {
 const old=parseLegacyHub(value);if(!old)return null;
 const scale=(position:{id:string;size:string;x:number;y:number},portrait:boolean)=>{const [w,h]=position.size.split('x').map(Number),sx=portrait?4/3:2,sy=portrait?2:4/3,x=Math.round(position.x*sx),y=Math.round(position.y*sy);return {id:position.id,x,y,size:`${Math.round((position.x+w)*sx)-x}x${Math.round((position.y+h)*sy)-y}` as WidgetSize};};
 const pages=(source:typeof old.pages)=>source.map(page=>{const landscape=page.landscape.map(p=>scale(p,false)),portrait=page.portrait.map(p=>scale(p,true));const widgets=page.widgets.map(w=>{const p=landscape.find(p=>p.id===w.id)||scale(w,false);return {...w,...p};});return {...page,widgets,landscape,portrait};});
 const migrated={version:8 as const,mode:old.mode,pages:pages(old.pages),...(old.backup?{backup:{pages:pages(old.backup.pages)}}:{})};
 // Automatic layouts keep equal areas after changing grid proportions.
 if(old.mode==='auto')for(const page of migrated.pages){const rotated=rotateWidgets(page.widgets,portraitGrid);if(!rotated)return null;page.portrait=positions(rotated);}
 return schema.parse(migrated);
}
function migrateVersionSix(value:unknown):HubDocument|null{const old=parseVersionSix(value);return old?schema.parse({...old,version:8}):null;}
function migrateVersionSeven(value:unknown):HubDocument|null{const old=parseVersionSeven(value);return old?schema.parse({...old,version:8}):null;}
export function parseHub(value:string):HubDocument|null {
 if(new TextEncoder().encode(value).length>hubLimits.bytes)return null;
 try{const data=JSON.parse(value);return data?.version===8?schema.parse(data):data?.version===7?migrateVersionSeven(data):data?.version===6?migrateVersionSix(data):migrateLegacy(value);}catch{return null;}
}
export function newWidget(kind: HubWidget["kind"], title: string,styleId?:string): HubWidget {
  const style=baseStyle(kind,styleId);return { options:{variant:style.id,...(kind==='countdown'?{countdownDate:defaultTarget()}:{} )},id: hubId(), title, kind, icon: {metric:"activity",action:"bolt",clock:"clock",text:"text",media:"play",volume:"volume",system:"activity",launcher:"grid",connection:"monitor",timer:"clock",pet:"star",calendar:"grid",countdown:"clock",dpad:"gamepad",image:"layers"}[kind], size:style.size, x: 0, y: 0, tone: kind === "action" ? "blue" : "neutral", align: style.align||"start", fontSize: "normal", showLabel: kind!=="image"&&style.id!=="clock-editorial"&&style.id!=="action-icon", clockFormat:style.clockFormat||"time", metric: "cpu", presentation:style.presentation||"value", threshold: 85, decimals: 0, text: "", confirm: false, steps: kind === "action" ? [{ command: { type: "desktop" }, delay: 0 }] : [] };
}
export function defaultHub():HubDocument {
 const definitions=[
  {kind:'clock',title:'时钟',style:'clock-editorial',portrait:[0,0,2,2],landscape:[0,0,2,2],options:{surface:'bare',fontWeight:300,clockCaption:'PLUMELINK',showIcon:false,clockShowDate:true}},
  {kind:'system',title:'系统概览',style:'system-split',portrait:[2,0,2,2],landscape:[0,2,2,2],options:{metricFields:['networkIn','disk'],showIcon:false}},
  {kind:'media',title:'媒体控制',style:'media-editorial',portrait:[0,2,4,2],landscape:[2,0,4,2],options:{showIcon:false,fontFamily:'system'}},
  {kind:'metric',title:'CPU',style:'metric-spark',portrait:[0,4,2,2],landscape:[2,2,2,2],metric:'cpu',options:{showIcon:false}},
  {kind:'metric',title:'内存',style:'metric-ring',portrait:[2,4,1,2],landscape:[4,2,1,2],metric:'memory',options:{showIcon:false}},
  {kind:'volume',title:'音量',style:'volume-column',portrait:[3,4,1,2],landscape:[5,2,1,2],options:{volumeStyle:'slider',showIcon:false}},
  {kind:'action',title:'快捷操作',style:'action-deck',portrait:[0,6,2,2],landscape:[6,0,2,2],options:{actionKeys:defaultActionKeys(),showIcon:false}},
  {kind:'launcher',title:'快捷启动',style:'launch-grid',portrait:[2,6,2,2],landscape:[6,2,2,2],options:{launchItems:defaultLaunchItems(),showIcon:false}},
 ] as const;
 const widgets:HubWidget[]=definitions.map(item=>({...newWidget(item.kind,item.title,item.style),size:(item.landscape[2]+'x'+item.landscape[3]) as WidgetSize,x:item.landscape[0],y:item.landscape[1],tone:'neutral',metric:'metric' in item?item.metric:'cpu',options:{variant:item.style,followBoardColors:true,...JSON.parse(JSON.stringify(item.options))}}));
 const placements=(key:'portrait'|'landscape')=>widgets.map((w,i)=>({id:w.id,x:definitions[i][key][0],y:definitions[i][key][1],size:(definitions[i][key][2]+'x'+definitions[i][key][3]) as WidgetSize}));
 return schema.parse({version:8,appearance:{preset:'night',density:'standard'},mode:'separate',pages:[{id:hubId(),title:'HuB',interval:1,compact:true,portrait:placements('portrait'),landscape:placements('landscape'),widgets}]});
}
export function safeMetric(value: unknown) { return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER ? value : null; }
