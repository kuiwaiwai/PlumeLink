import type { HubWidget } from "./model";
import { widgetOptions, type WidgetOptions } from "./options";
import {tForLocale} from '../i18n';

export type WidgetReading = {value: string; unit: string; secondary: string; unitBefore?: boolean};
const metricFormats=new Map<string,Intl.NumberFormat>();
function metricFormat(locale:string,decimals:number){
  const key=locale+":"+decimals;
  let format=metricFormats.get(key);
  if(!format){
    format=new Intl.NumberFormat(locale,{minimumFractionDigits:decimals,maximumFractionDigits:decimals});
    if(metricFormats.size>=32)metricFormats.delete(metricFormats.keys().next().value!);
    metricFormats.set(key,format);
  }
  return format;
}
export function metricReading(widget: HubWidget, value: number | null | undefined, locale: string): WidgetReading {
  if(value == null || !Number.isFinite(value) || value < 0) return {value:"—",unit:"",secondary:""};
  const options=widgetOptions(widget);
  const number=(n:number)=>metricFormat(locale,widget.decimals).format(n);
  let unit="%",amount=value;
  if(widget.metric==="latency")unit="ms";
  else if(widget.metric==="uptime"){
    const primary=value>=86400?86400:value>=3600?3600:value>=60?60:1,unit=primary===86400?'d':primary===3600?'h':primary===60?'min':'s';
    const remainder=Math.floor(value%primary/(primary===86400?3600:primary===3600?60:1));
    return {value:metricFormat(locale,0).format(Math.floor(value/primary)),unit,secondary:remainder?remainder+' '+(primary===86400?'h':primary===3600?'min':'s'):''};
  }
  else if(["memoryUsed","diskFree","networkIn","networkOut"].includes(widget.metric)){
    const network=widget.metric.startsWith("network"),bits=network&&options.networkUnit==="bits",base=bits||options.unitSystem==="decimal"?1000:1024;
    const units=bits?["bit/s","kbit/s","Mbit/s","Gbit/s","Tbit/s"]:options.unitSystem==="decimal"?["B","kB","MB","GB","TB"]:["B","KiB","MiB","GiB","TiB"];
    amount=bits?value*8:value;let index=0;while(amount>=base&&index<units.length-1){amount/=base;index++;}unit=units[index]+(network&&!bits?"/s":"");
  }
  return {value:number(amount),unit,secondary:""};
}
export function monitorReading(widget:HubWidget,values:Record<string,number|null|undefined>,locale:string):WidgetReading {
  const reading=metricReading(widget,values[widget.metric],locale);
  if(reading.value!=='—'&&widget.metric==='disk'){
    const free=metricReading({...widget,metric:'diskFree',decimals:1},values.diskFree,locale);
    return free.value==='—'?reading:{...reading,secondary:tForLocale('可用 {0}',locale,free.value+' '+free.unit)};
  }
  if(reading.value!=='—'&&widget.metric==='diskFree'){
    const used=values.disk;
    return used!=null&&Number.isFinite(used)&&used>=0&&used<=100?{...reading,secondary:tForLocale('已用 {0}',locale,metricFormat(locale,0).format(used)+'%')}:reading;
  }
  if(!['memory','memoryUsed'].includes(widget.metric)||reading.value==='—')return reading;
  const total=values.memoryTotal,used=values.memoryUsed;
  if(total==null||used==null||!Number.isFinite(total)||!Number.isFinite(used)||total<=0||used<0||used>total)return reading;
  const capacity=metricReading({...widget,metric:'memoryUsed',decimals:1},total,locale),options=widgetOptions(widget),base=options.unitSystem==='decimal'?1000:1024;
  let scaled=total,divisor=1;while(scaled>=base&&divisor<base**4){scaled/=base;divisor*=base;}
  const number=metricFormat(locale,1);
  const amount=number.format(used/divisor)+' / '+capacity.value+' '+capacity.unit;
  return {...reading,secondary:widget.metric==='memoryUsed'?tForLocale('总计 {0}',locale,capacity.value+' '+capacity.unit)+' · '+metricFormat(locale,0).format(used/total*100)+'%':amount};
}
const clockFormats=new Map<string,Intl.DateTimeFormat>();
function clockFormat(locale:string,options:Intl.DateTimeFormatOptions){
  if(!options.timeZone)return new Intl.DateTimeFormat(locale,options);
  const key=locale+JSON.stringify(options);
  let format=clockFormats.get(key);
  if(!format){
    if(clockFormats.size>=96)clockFormats.delete(clockFormats.keys().next().value!);
    format=new Intl.DateTimeFormat(locale,options);clockFormats.set(key,format);
  }
  return format;
}
type HubZone=NonNullable<WidgetOptions['timeZone']>;
const cityNames={"Asia/Shanghai":"上海","Asia/Taipei":"台北","Asia/Tokyo":"东京","Asia/Singapore":"新加坡","Europe/London":"伦敦","Europe/Berlin":"柏林","America/New_York":"纽约","America/Los_Angeles":"洛杉矶","Australia/Sydney":"悉尼"} as const;
export function clockZoneLabel(zone:HubZone,locale:string){
  if(zone==='local')return tForLocale('设备本地时区',locale);
  return zone==='UTC'?zone:tForLocale(cityNames[zone],locale);
}
function calendarDay(zone:HubZone,now:number,localZone?:string){
  const parts=clockFormat('en-US',{timeZone:zone==='local'?localZone:zone,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(now);
  const part=(type:string)=>Number(parts.find(p=>p.type===type)?.value);
  return Date.UTC(part('year'),part('month')-1,part('day'))/86400000;
}
export function worldClockCities(widget:HubWidget,now:number,locale:string,primary:WidgetReading,localZone?:string){
  const options=widgetOptions(widget);
  const other=formatClock(widget.clockFormat,{...options,timeZone:options.secondTimeZone},now,locale,localZone,false,false);
  const days=calendarDay(options.secondTimeZone,now,localZone)-calendarDay(options.timeZone,now,localZone);
  const relative=days&&widget.clockFormat!=='date'?new Intl.RelativeTimeFormat(locale,{numeric:'auto'}).format(days,'day'):'';
  return [{label:clockZoneLabel(options.timeZone,locale),value:primary.value,unit:primary.unit,unitBefore:primary.unitBefore,secondary:''},
    {label:options.secondCity.trim()||clockZoneLabel(options.secondTimeZone,locale),value:other.value,unit:other.unit,unitBefore:other.unitBefore,secondary:relative}];
}
function formatClock(
  format: HubWidget['clockFormat'], options: ReturnType<typeof widgetOptions>, now: number,
  locale: string, localZone: string | undefined, includeDate: boolean, includeWeekday: boolean,
): WidgetReading {
  const timeZone = options.timeZone === 'local' ? localZone : options.timeZone;
  const day = includeDate || format === 'date'
    ? clockFormat(locale,{timeZone,year:'numeric',month:options.dateStyle==='long'?'long':'short',day:'numeric'}).format(now)
    : '';
  const weekday = includeWeekday ? clockFormat(locale,{timeZone,weekday:'long'}).format(now) : '';
  if (format === 'date') return {value:day, unit:'', secondary:weekday};

  const parts = clockFormat(locale, {
    timeZone, hour:'2-digit', minute:'2-digit', second:format==='seconds'?'2-digit':undefined,
    hourCycle:options.hourCycle==='system'?undefined:options.hourCycle==='12'?'h12':'h23',
  }).formatToParts(now);
  const period = parts.findIndex(part=>part.type==='dayPeriod');
  return {
    value:parts.filter(part=>part.type!=='dayPeriod').map(part=>part.value).join('').trim(),
    unit:parts[period]?.value ?? '',
    unitBefore:period>=0 && period<parts.findIndex(part=>part.type==='hour'),
    secondary:[day,weekday].filter(Boolean).join(' · '),
  };
}

export function clockReading(widget:HubWidget,now:number,locale:string):WidgetReading {
  const options=widgetOptions(widget);
  return formatClock(widget.clockFormat,options,now,locale,undefined,widget.clockFormat==='dateTime',options.showWeekday);
}

export function clockPresentation(widget:HubWidget,now:number,locale:string,localZone?:string):WidgetReading {
  const options=widgetOptions(widget);
  return formatClock(widget.clockFormat,options,now,locale,localZone,options.clockShowDate,options.clockShowDate && options.showWeekday);
}

export function dialTime(now:number,zone:HubZone,localZone?:string) {
  const parts=clockFormat('en-GB',{timeZone:zone==='local'?localZone:zone,hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(now);
  const value=(type:string)=>Number(parts.find(part=>part.type===type)?.value);
  return {hour:value('hour'),minute:value('minute'),second:value('second')};
}
