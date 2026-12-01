export type CivilDate={year:number;month:number;day:number};
const formatters=new Map<string,Intl.DateTimeFormat>();
function formatter(language:string,options:Intl.DateTimeFormatOptions){
 if(!options.timeZone)return new Intl.DateTimeFormat(language,options);
 const key=language+JSON.stringify(options),saved=formatters.get(key);if(saved)return saved;
 const next=new Intl.DateTimeFormat(language,options);if(formatters.size>=48)formatters.delete(formatters.keys().next().value!);formatters.set(key,next);return next;
}
export function validDate(value:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const [year,month,day]=value.split('-').map(Number),date=new Date(Date.UTC(year,month-1,day));
 return year>=1900&&year<=2199&&date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day;
}
export function civilDate(now:number,timeZone='local'):CivilDate{
 if(timeZone==='local'){const date=new Date(now);return {year:date.getFullYear(),month:date.getMonth()+1,day:date.getDate()};}
 const parts=formatter('en-US-u-ca-gregory-nu-latn',{year:'numeric',month:'numeric',day:'numeric',...(timeZone==='local'?{}:{timeZone})}).formatToParts(now);
 const part=(type:string)=>Number(parts.find(p=>p.type===type)?.value);
 return {year:part('year'),month:part('month'),day:part('day')};
}
const serial=(date:CivilDate)=>Date.UTC(date.year,date.month-1,date.day)/86400000;
export function dateString(date:CivilDate){return `${date.year}-${String(date.month).padStart(2,'0')}-${String(date.day).padStart(2,'0')}`;}
export function defaultTarget(now=Date.now()){
 const today=civilDate(now),date=new Date((serial(today)+30)*86400000);
 return dateString({year:date.getUTCFullYear(),month:date.getUTCMonth()+1,day:date.getUTCDate()});
}
export type CalendarReading={month:string;todayDay:string;ordinal:number;weekdays:string[];days:{label:string;current:boolean;today:boolean;weekend:boolean}[];summary:string};
export function calendarReading(now:number,language:string,timeZone='local',monday=true,ordinal?:number):CalendarReading{
 const today=civilDate(now,timeZone),month=Math.max(1900*12,Math.min(2199*12+11,ordinal??today.year*12+today.month-1));
 const year=Math.floor(month/12),index=month%12,start=Date.UTC(year,index,1),offset=(new Date(start).getUTCDay()-(monday?1:0)+7)%7;
 const format=formatter(language,{month:'long',year:'numeric',timeZone:'UTC'});
 const days=Array.from({length:42},(_,i)=>{const date=new Date(start+(i-offset)*86400000);return {label:String(date.getUTCDate()),current:date.getUTCMonth()===index,today:date.getUTCFullYear()===today.year&&date.getUTCMonth()===today.month-1&&date.getUTCDate()===today.day,weekend:[0,6].includes(date.getUTCDay())};});
 const weekFormat=formatter(language,{weekday:'narrow',timeZone:'UTC'});
 const weekdays=Array.from({length:7},(_,i)=>weekFormat.format(Date.UTC(2024,0,monday?1+i:7+i)));
 return {month:format.format(start),todayDay:String(today.day),ordinal:month,weekdays,days,summary:formatter(language,{dateStyle:'long',...(timeZone==='local'?{}:{timeZone})}).format(now)};
}
export function countdownReading(now:number,target:string,language:string,timeZone='local',annual=false,includeToday=false,weeks=false){
 if(!validDate(target))return {value:'—',unit:'',unitLabel:'',target:'',days:0,past:false};
 const today=civilDate(now,timeZone),[year,month,day]=target.split('-').map(Number);
 const occurrence=(year:number):CivilDate=>({year,month,day:Math.min(day,new Date(Date.UTC(year,month,0)).getUTCDate())});
 let date=annual?occurrence(today.year):{year,month,day};
 if(annual&&serial(date)<serial(today))date=occurrence(today.year+1);
 let days=serial(date)-serial(today);if(includeToday&&days>=0)days++;
 const amount=weeks?Math.floor(Math.abs(days)/7):Math.abs(days),unitLabel=new Intl.NumberFormat(language,{style:'unit',unit:weeks?'week':'day',unitDisplay:'long'}).formatToParts(amount).find(part=>part.type==='unit')?.value||'';
 return {value:new Intl.NumberFormat(language).format(amount),unit:weeks?'weeks':'days',unitLabel,remainder:weeks?Math.abs(days)%7:0,days,past:days<0,target:formatter(language,{dateStyle:'long',timeZone:'UTC'}).format(serial(date)*86400000)};
}
