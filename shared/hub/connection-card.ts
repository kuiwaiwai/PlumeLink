import type { ResolvedWidgetOptions } from './options';
import { tForLocale } from '../i18n';

export type ReconnectIntent='details'|'pair'|'find'|'resume'|'restart';
export type ConnectionIntent=ReconnectIntent|'switch';
export function reconnectIntent(status:'connected'|'connecting'|'unpaired'|'offline',expired:boolean,protectedWork:boolean,recoverable:boolean):ReconnectIntent {
  if(expired||protectedWork||status==='connecting')return 'details';
  if(status==='unpaired')return 'pair';
  if(status==='connected')return 'restart';
  return recoverable?'find':'resume';
}

const actions={
  details:['连接详情','next'],switch:['切换电脑','switch'],pair:['输入配对码','keyboard'],
  find:['查找并重新连接','refresh'],resume:['重新连接','refresh'],restart:['重新连接','refresh'],
} as const;
export function connectionReading(options:Pick<ResolvedWidgetOptions,'connectionShowLatency'|'connectionShowRoute'|'connectionAction'>,online:boolean,status:string,transport:'USB'|'LAN'|undefined,latency:number|null,retry:ReconnectIntent,locale:string){
  const route=online&&options.connectionShowRoute?transport||'':'';
  const delay=online&&options.connectionShowLatency&&latency!==null&&Number.isFinite(latency)&&latency>=0?Math.round(latency)+' ms':'';
  const intent=options.connectionAction==='reconnect'?retry:options.connectionAction;
  const [label,icon]=actions[intent];
  const fields=[];
  if(route)fields.push({label:tForLocale('连接方式',locale),value:route,unit:''});
  if(delay)fields.push({label:tForLocale('连接延迟',locale),value:delay,unit:''});
  return {status,route,delay,fields,intent,icon,label:tForLocale(label,locale),summary:[status,route,delay].filter(Boolean).join(' · ')};
}
