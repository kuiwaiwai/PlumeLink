import { z } from "zod";
import { commandSchema, type Command } from "../protocol";
import { placeWidgets, validGrid, cellMask, supportedSizes as currentSizes, area, rotateWidgets, hubGrid, portraitGrid, validSize, widgetSizes, type WidgetSize } from "./grid";
import { shortcutIconNames } from "./icons";
import { widgetOptionsSchema } from "./migration-v7-options";



import {hubAppearanceSchema} from "./design";

const versionsSevenStyles:Record<string,string[]>={"metric": ["metric-value", "metric-edge", "metric-ring"], "action": ["action-tile", "action-capsule", "action-icon"], "clock": ["clock-editorial", "clock-stack", "clock-dial"], "text": ["text-note", "text-heading", "text-label"], "media": ["media-transport", "media-split", "media-focus"], "volume": ["volume-rocker", "volume-strip", "volume-column"]};
const validStyle=(kind:string,id:string)=>versionsSevenStyles[kind]?.includes(id)===true;
const supportedSizes=(kind:string)=>currentSizes(kind).filter(size=>!["media","volume"].includes(kind)||area(size)>=4);
export const hubLimits = { pages: 96, perPage: 32, widgets: 128, bytes: 128000, history: 60 } as const;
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
const commandBounds = (widget: z.infer<typeof widgetBase>) => (widget.kind !== "action" || widget.steps.length > 0) && widget.steps.reduce((sum, step) => sum + step.delay, 0) <= 5000 && (!widget.options?.variant||validStyle(widget.kind,widget.options.variant));
const widgetSchema = widgetBase.extend({size:z.custom<WidgetSize>(value=>typeof value==="string"&&validSize(value)),x:z.number().int().min(0).max(7),y:z.number().int().min(0).max(3)}).refine(commandBounds);
const interval = z.union([z.literal(1),z.literal(2),z.literal(5),z.literal(10)]);
const placementSchema=z.object({id,size:z.custom<WidgetSize>(value=>typeof value==="string"&&validSize(value)),x:z.number().int().min(0).max(3),y:z.number().int().min(0).max(7)}).strict();
const pageBase=z.object({id,title,interval,widgets:z.array(widgetSchema).max(hubLimits.perPage)}).strict();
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
const schema=z.object({version:z.literal(7),appearance:hubAppearanceSchema.optional(),mode:z.enum(["auto","separate"]).default("auto"),pages:pagesSchema,backup:z.object({pages:pagesSchema}).strict().optional()}).strict().refine(document=>document.mode!=="auto"||document.pages.every(page=>{
  if(page.widgets.length>32||page.portrait.length!==page.widgets.length||page.landscape.length!==page.widgets.length||!validGrid(page.widgets))return false;
  return page.widgets.every(w=>page.portrait.some(p=>p.id===w.id&&area(p.size)===area(w.size))&&page.landscape.some(p=>p.id===w.id&&p.size===w.size&&p.x===w.x&&p.y===w.y));
}));

export function parseVersionSeven(value:unknown){const result=schema.safeParse(value);return result.success?result.data:null;}
