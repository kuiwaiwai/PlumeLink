import { z } from "zod";
import { commandSchema, type Command } from "../protocol";
import { placeWidgets, validGrid, cellMask, supportedSizes, area, rotateWidgets, hubGrid, portraitGrid, type WidgetSize } from "./migration-grid";
import { shortcutIconNames } from "./icons";
import { legacyWidgetOptionsSchema as widgetOptionsSchema } from "./options";

export const hubLimits = { pages: 96, perPage: 6, widgets: 128, bytes: 128000, history: 60 } as const;
export const metrics = ["cpu", "memory", "memoryUsed", "disk", "diskFree", "networkIn", "networkOut", "uptime", "latency"] as const;
export const metricNames = ["CPU 使用率", "内存使用率", "已用内存", "系统盘使用率", "系统盘剩余空间", "网络接收", "网络发送", "电脑运行时间", "连接延迟"] as const;
export const allowedAction = (command: Command) => ["media", "launch", "key", "combo", "volume", "desktop", "taskview", "appswitch", "virtualdesktop", "notifications", "zoom", "text"].includes(command.type);
const safeCommand = commandSchema.refine(allowedAction);
const title = z.string().trim().min(1).max(48).refine(value => !/[\x00-\x1f\x7f]/.test(value));
const id = z.string().regex(/^[a-f0-9]{16}$/);
const widgetBase = z.object({
  id, title, kind: z.enum(["metric", "action", "clock", "text", "media", "volume"]),
  icon: z.string().refine(value => shortcutIconNames.includes(value)),
  tone: z.enum(["neutral", "blue", "green", "amber", "rose", "violet", "cyan"]),
  align: z.enum(["start", "center"]), fontSize: z.enum(["small", "normal", "large"]), showLabel: z.boolean(),
  clockFormat: z.enum(["time", "date", "dateTime", "seconds"]),
  metric: z.enum(metrics), presentation: z.enum(["value", "bar", "history", "ring"]),
  options: widgetOptionsSchema.optional(),
  threshold: z.number().int().min(0).max(100), decimals: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  text: z.string().max(1000).refine(value => !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)),
  confirm: z.boolean(), steps: z.array(z.object({ command: safeCommand, delay: z.number().int().min(0).max(1000) }).strict()).max(8),
}).strict();
const commandBounds = (widget: z.infer<typeof widgetBase>) => (widget.kind !== "action" || widget.steps.length > 0) && widget.steps.reduce((sum, step) => sum + step.delay, 0) <= 5000;
const widgetSchema = widgetBase.extend({size:z.enum(["1x2","2x1","2x2","2x3","3x2"]),x:z.number().int().min(0).max(3),y:z.number().int().min(0).max(2)}).refine(commandBounds);
const interval = z.union([z.literal(1),z.literal(2),z.literal(5),z.literal(10)]);
const placementSchema=z.object({id,size:z.enum(["1x2","2x1","2x2","2x3","3x2"]),x:z.number().int().min(0).max(2),y:z.number().int().min(0).max(3)}).strict();
const pageBase=z.object({id,title,interval,widgets:z.array(widgetSchema).max(hubLimits.perPage)}).strict();
const linkedPageSchema=pageBase.extend({portrait:z.array(placementSchema).max(6)}).refine(page=>{
  if(!validGrid(page.widgets)||!validGrid(page.portrait,portraitGrid)||page.portrait.length!==page.widgets.length)return false;
  return page.widgets.every(w=>supportedSizes(w.kind).includes(w.size)&&page.portrait.some(p=>p.id===w.id&&area(p.size)===area(w.size)&&supportedSizes(w.kind).includes(p.size)));
});
const uniqueIds = (value:{pages:{id:string;widgets:{id:string}[]}[]}) => {const ids=value.pages.flatMap(page=>[page.id,...page.widgets.map(widget=>widget.id)]);return new Set(ids).size===ids.length;};
const landscapePlacement=placementSchema.extend({x:z.number().int().min(0).max(3),y:z.number().int().min(0).max(2)});
const pageSchema=pageBase.extend({widgets:z.array(widgetSchema).max(12),portrait:z.array(placementSchema).max(6),landscape:z.array(landscapePlacement).max(6)}).refine(page=>{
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
const schema=z.object({version:z.literal(5),mode:z.enum(["auto","separate"]).default("auto"),pages:pagesSchema,backup:z.object({pages:pagesSchema}).strict().optional()}).strict().refine(document=>document.mode!=="auto"||document.pages.every(page=>{
  if(page.widgets.length>6||page.portrait.length!==page.widgets.length||page.landscape.length!==page.widgets.length||!validGrid(page.widgets))return false;
  return page.widgets.every(w=>page.portrait.some(p=>p.id===w.id&&area(p.size)===area(w.size))&&page.landscape.some(p=>p.id===w.id&&p.size===w.size&&p.x===w.x&&p.y===w.y));
}));
const linkedSchema=z.object({version:z.union([z.literal(3),z.literal(4)]),pages:z.array(linkedPageSchema).min(1).max(hubLimits.pages)}).strict()
  .refine(value=>value.pages.reduce((sum,page)=>sum+page.widgets.length,0)<=hubLimits.widgets).refine(uniqueIds);
const versionTwo=z.object({version:z.literal(2),pages:z.array(pageBase.refine(page=>validGrid(page.widgets))).min(1).max(32)}).strict()
  .refine(value=>value.pages.reduce((sum,page)=>sum+page.widgets.length,0)<=128).refine(uniqueIds);
const legacyWidget=widgetBase.extend({span:z.union([z.literal(1),z.literal(2),z.literal(3),z.literal(4)]),height:z.enum(["compact","standard","large"])}).refine(commandBounds);
const legacySchema=z.object({version:z.literal(1),pages:z.array(z.object({id,title,columns:z.union([z.literal(2),z.literal(3),z.literal(4)]),interval,widgets:z.array(legacyWidget).max(32)}).strict()).min(1).max(8)}).strict()
  .refine(value=>value.pages.reduce((sum,page)=>sum+page.widgets.length,0)<=128).refine(uniqueIds);
export type HubWidget = z.infer<typeof widgetSchema>;
export type HubPage = z.infer<typeof pageSchema>;
export type HubDocument = z.infer<typeof schema>;
export function hubId() { const bytes = new Uint8Array(8); crypto.getRandomValues(bytes); return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join(""); }
type Position=z.infer<typeof placementSchema>;
const positions=(widgets:HubWidget[]):Position[]=>widgets.map(({id,size,x,y})=>({id,size,x,y}));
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
      const bank=originals.filter(w=>used.has(w.id)).map(w=>{const shared=visible.find(v=>v.id===w.id)||w,p=land.find(p=>p.id===w.id);return {...shared,size:p?.size||shared.size,x:p?.x||0,y:p?.y||0};});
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
  try{return schema.parse({...document,version:5,pages});}catch{return null;}
}
export function parseLegacyHub(value: string): HubDocument | null {
  if (new TextEncoder().encode(value).length > hubLimits.bytes) return null;
  try {
    const data=JSON.parse(value);
    if(data?.version===5)return schema.parse(data);
    if(data?.version===3||data?.version===4){const linked=linkedSchema.parse(data);const parsed=schema.parse({version:5,mode:"auto",pages:linked.pages.map(p=>({...p,landscape:positions(p.widgets)}))});return data.version===3?normalizeHub(parsed,true):parsed;}
    const legacy=data?.version===1?legacySchema.parse(data):versionTwo.parse(data);
    const pages:HubPage[]=[];
    for(const page of legacy.pages) {
      let current:HubPage={id:page.id,title:page.title,interval:page.interval,widgets:[],portrait:[],landscape:[]},number=1;
      for(const source of page.widgets) {
        const {span:_span,height:_height,...base}=source as typeof source & {span?:number;height?:string};
        const size="size" in source&&supportedSizes(source.kind).includes(source.size as WidgetSize)?source.size as WidgetSize:supportedSizes(source.kind)[0];
        const widget={...base,size,x:0,y:0} as HubWidget;
        let fitted=normalizeHub({version:5,mode:"auto",pages:[{...current,widgets:[...current.widgets,widget]}]},true);
        if(!fitted) {
          if(!current.widgets.length)return null;pages.push(current);number++;
          const suffix=" "+number;current={id:hubId(),title:page.title.slice(0,48-suffix.length).replace(/[\uD800-\uDBFF]$/,'')+suffix,interval:page.interval,widgets:[],portrait:[],landscape:[]};
          fitted=normalizeHub({version:5,mode:"auto",pages:[{...current,widgets:[widget]}]},true);
        }
        if(!fitted)return null;current=fitted.pages[0];
      }
      pages.push(current);
    }
    return schema.parse({version:5,mode:"auto",pages});
  } catch { return null; }
}
