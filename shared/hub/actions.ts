import {z} from 'zod';
import {commandSchema,type Command} from '../protocol';
import {shortcutIconNames} from './icons';
export const allowedHubAction=(command:Command)=>['media','launch','key','combo','volume','desktop','taskview','appswitch','virtualdesktop','notifications','zoom','text'].includes(command.type);
export const hubStepSchema=z.object({command:commandSchema.refine(allowedHubAction),delay:z.number().int().min(0).max(1000)}).strict();
export const hubStepsSchema=z.array(hubStepSchema).min(1).max(8).refine(steps=>steps.reduce((sum,step)=>sum+step.delay,0)<=5000);
const label=z.string().trim().min(1).max(32).refine(value=>!/[\x00-\x1f\x7f]/.test(value));
export const actionKeySchema=z.object({id:z.string().regex(/^[a-z0-9-]{1,24}$/),title:label,icon:z.string().refine(value=>shortcutIconNames.includes(value)),activation:z.enum(['tap','hold']),confirm:z.boolean(),steps:hubStepsSchema}).strict();
export const launchItemSchema=z.object({id:z.string().regex(/^[a-z0-9-]{1,24}$/),title:label,icon:z.string().refine(value=>shortcutIconNames.includes(value)),application:z.string().regex(/^[a-f0-9]{32}$/).optional()}).strict();
export type HubActionKey=z.infer<typeof actionKeySchema>;
export type HubLaunchItem=z.infer<typeof launchItemSchema>;
export function defaultActionKeys():HubActionKey[]{return [
 {id:'capture',title:'截图',icon:'scissors',activation:'tap',confirm:false,steps:[{command:{type:'combo',key:'s',modifiers:['win','shift']},delay:0}]},
 {id:'desktop',title:'桌面',icon:'monitor',activation:'tap',confirm:false,steps:[{command:{type:'desktop'},delay:0}]},
 {id:'switch',title:'切换',icon:'switch',activation:'tap',confirm:false,steps:[{command:{type:'appswitch',direction:'right'},delay:0}]},
 {id:'lock',title:'锁屏',icon:'lock',activation:'hold',confirm:false,steps:[{command:{type:'combo',key:'l',modifiers:['win']},delay:0}]},
];}
export function defaultLaunchItems():HubLaunchItem[]{return [
 {id:'browser',title:'浏览器',icon:'browser'},{id:'terminal',title:'终端',icon:'terminal'},{id:'files',title:'文件',icon:'folder'},{id:'music',title:'音乐',icon:'music'},
];}
