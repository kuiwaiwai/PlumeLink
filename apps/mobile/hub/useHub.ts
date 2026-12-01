import {calendarReading,countdownReading} from "../../../shared/hub/calendar";
import {connectionReading,type ConnectionIntent,type ReconnectIntent} from '../../../shared/hub/connection-card';
import { computed, nextTick, onScopeDispose, ref, watch, type Ref } from "vue";
import { t, locale } from "../../../shared/i18n";
import type { Command } from "../../../shared/protocol";
import type { AndroidBridge } from "../native/bridge";
import type { NativeControl } from "../native/ui";
import type { NativeActions } from "../native/actions";
import { storage } from "../storage";
import { viewHub, metricNames, type HubWidget } from "./model";
import {flowLayout} from "../../../shared/hub/flow-layout";
import {resolveBoardDesign} from "../../../shared/hub/design";
import { widgetSizes } from "./grid";
import { widgetOptions, type ResolvedWidgetOptions } from "../../../shared/hub/options";
import { worldClockCities, clockPresentation, dialTime, monitorReading } from "../../../shared/hub/presentation";
import {useHubAv} from "./av";
import {useHubPetAssets} from "./pet-assets";
import {useHubImageAssets} from "./image-assets";
import {useHubArtwork} from "./artwork";
import {useHubVolume} from "./volume";
import { useHubRuntime } from "./runtime";
import {displayHubTitle} from "../../../shared/hub/labels";
import {hubKeyHint} from "../../../shared/hub/key-presentation";
import {useHubLocal} from "./local";
import { useHubCatalog } from "./catalog";
import { displayHubPlanId } from "../../../shared/hub/library";
import {useHubDeviceExchange} from "./device-exchange";
type Key=Parameters<typeof t>[0];
const names:Key[]=["监控组件","操作按钮","时钟","文字卡片","媒体控制","音量","复合监控","应用启动器","电脑连接","专注计时","快捷操作","快捷启动"];
function nativeMetricStyle(o:ResolvedWidgetOptions){
  return {
    variant:o.variant,surface:o.surface,showBorder:o.showBorder,cornerRadius:o.cornerRadius,padding:o.padding,
    backgroundColor:o.backgroundColor,textColor:o.textColor,mutedColor:o.mutedColor,accentColor:o.accentColor,
    fontFamily:o.fontFamily,fontWeight:o.fontWeight,titleFontSize:o.titleFontSize,valueFontSize:o.valueFontSize,
    verticalAlign:o.verticalAlign,showIcon:o.showIcon,chartHeight:o.chartHeight,chartStroke:o.chartStroke,
    chartFill:o.chartFill,chartGrid:o.chartGrid,
  };
}

export function useHub(android:AndroidBridge|undefined,remote:{apiBytes(path:string,init?:RequestInit,maximum?:number):Promise<Uint8Array>;api(path:string,init?:RequestInit,maximum?:number):Promise<Response>;send(command:Command):Promise<void>},context:{
  managing:Readonly<Ref<boolean>>;finish():void;visible:Readonly<Ref<boolean>>;foreground:Readonly<Ref<boolean>>;online:Readonly<Ref<boolean>>;monitorAllowed:Readonly<Ref<boolean>>;
  allowed(command:Command):boolean;connection?:{status:Readonly<Ref<string>>;transport:"USB"|"LAN";retry():ReconnectIntent;activate(intent:ConnectionIntent):void};latency():number|null;open():void;close():void;notice(message:string):void;
}){
  const calendarMonths=ref<Record<string,number>>({});
  const enabled=ref(android?.getHubEnabled?.()??storage.getItem("plumelink-hub-enabled")==="true"),landscape=ref(android?.isHubLandscape?.()??window.innerWidth>window.innerHeight);
  const mediaBusy=ref(false);let mediaAbort:AbortController|undefined;
  const hold=ref(false),stage=ref(""),running=ref(""),confirm=ref<HubWidget>();
  const catalog=useHubCatalog(android,remote,computed(()=>enabled.value&&context.foreground.value&&context.online.value&&(context.visible.value||context.managing.value||stage.value==="confirm")),hold);
  useHubDeviceExchange(android,remote,catalog.library,computed(()=>context.foreground.value&&context.online.value));
  const document=computed(()=>{const view=viewHub(catalog.document.value,landscape.value),pages=view.pages.filter(p=>p.widgets.length);return {...view,pages:pages.length?pages:view.pages.slice(0,1)};});
  const selected=ref(document.value.pages[0].id),page=computed(()=>document.value.pages.find(p=>p.id===selected.value)||document.value.pages[0]);
  const flow=computed(()=>page.value.compact
    ?flowLayout(page.value.widgets,landscape.value?8:4,resolveBoardDesign(document.value.appearance).gap)
    :undefined);
  const timerIds=computed(()=>page.value.widgets.filter(w=>w.kind==="timer").map(w=>localKey(w.id)));
  const local=useHubLocal(android?.getComputerIdentity?.()||android?.getComputerName?.()||"local",
    computed(()=>enabled.value&&context.visible.value&&context.foreground.value),
    android?.getMonotonicTime?()=>android.getMonotonicTime!():undefined,timerIds,android);
  watch(catalog.library,library=>{if(library.plans.length){const widgets=library.plans.flatMap(plan=>plan.document.pages.flatMap(page=>page.widgets.map(widget=>({id:plan.id+':'+widget.id,widget}))));local.retain(new Set(widgets.map(entry=>entry.id)),new Map(widgets.filter(entry=>entry.widget.kind==='text').map(entry=>[entry.id,new Set((entry.widget.options?.checklist||[]).map(item=>item.id))])));}},{immediate:true});
  const active=computed(()=>enabled.value&&context.visible.value&&context.foreground.value&&context.online.value&&!stage.value);
  const runtime=useHubRuntime(remote,active,page,context.allowed,computed(()=>enabled.value&&context.visible.value&&context.foreground.value),context.monitorAllowed,context.latency);
  useHubPetAssets(android,remote,computed(()=>page.value.widgets.filter(w=>w.kind==='pet').map(w=>w.options?.petAsset).filter((id):id is string=>!!id)),active);
  useHubImageAssets(android,remote,computed(()=>page.value.widgets.map(w=>w.options?.imageAsset).filter((id):id is string=>!!id)),active);
  const av=useHubAv(remote,computed(()=>active.value&&context.monitorAllowed.value&&page.value.widgets.some(w=>w.kind==="media"||w.kind==="volume")));
  const visibleAv=computed(()=>active.value&&context.monitorAllowed.value?av.state.value:{
    media:{state:"unavailable" as const},volume:{state:"unavailable" as const},
  });
  useHubArtwork(android,remote,av.state,computed(()=>active.value&&context.monitorAllowed.value&&page.value.widgets.some(w=>w.kind==='media'&&widgetOptions(w,document.value.appearance).mediaArtwork)));
  const volume=useHubVolume(remote,av.state,computed(()=>active.value&&context.monitorAllowed.value&&!runtime.busy.value),context.allowed,()=>context.notice(t('音量设置未能完成')),()=>av.refresh());
  watch([runtime.busy,volume.busy,mediaBusy],()=>{hold.value=runtime.busy.value||volume.busy.value||mediaBusy.value;},{flush:"sync"});
  watch([()=>page.value.id,catalog.document,catalog.selected,landscape],volume.invalidate,{flush:"sync"});
  function localKey(id:string){return (catalog.selected.value||'local')+':'+id;}
  let lastSyncIssue='';watch([catalog.issue,context.visible],([message,visible])=>{if(!visible){lastSyncIssue='';return;}if(message&&message!==lastSyncIssue)context.notice(message);lastSyncIssue=message;});
  const commandRevision=ref(0);
  watch([catalog.document,catalog.selected,()=>page.value.id,landscape,enabled,context.online,context.foreground,
    ()=>context.allowed({type:"key",key:"enter"}),()=>context.allowed({type:"text",text:""})],()=>{
    commandRevision.value++;runtime.cancel();
    if(confirm.value){close();context.notice(t("配置已更新，请重新确认此操作。"));}
  },{flush:"sync"});
  function refresh(){landscape.value=android?.isHubLandscape?.()??window.innerWidth>window.innerHeight;}
  window.addEventListener("plumelink-appearance",refresh);window.addEventListener("resize",refresh);
  onScopeDispose(()=>{window.removeEventListener("plumelink-appearance",refresh);window.removeEventListener("resize",refresh);});
  watch(enabled,value=>{android?.setHubEnabled?.(value);storage.setItem("plumelink-hub-enabled",String(value));if(!value){close();runtime.stop();}});
  function close(){stage.value="";confirm.value=undefined;context.close();}
  function title(value:string){return displayHubTitle(value);}
  function missingMetric(metric:HubWidget["metric"]){
    if(!context.online.value)return t("电脑离线");
    if(metric==="latency")return t("等待数据");
    if(!context.monitorAllowed.value||runtime.issue.value==="forbidden")return t("无遥控权限");
    if(runtime.issue.value==="unsupported")return t("请更新电脑端以使用 HuB 监控。");
    if(runtime.issue.value)return t("数据暂不可用");
    const needsBaseline=metric==="cpu"||metric==="networkIn"||metric==="networkOut";
    return t(runtime.sampleCount.value===0||needsBaseline&&runtime.sampleCount.value===1?"等待数据":"数据暂不可用");
  }
  function avUnavailable() {
    if(!context.online.value)return t("电脑离线");
    if(!context.monitorAllowed.value||av.issue.value==="forbidden")return t("无遥控权限");
    if(av.issue.value==="unsupported")return t("请更新电脑端以使用系统媒体控制");
    return "";
  }
  const runNumber=ref(0);
  const outcome=ref<{id:string;message:string}>();let outcomeTimer:ReturnType<typeof setTimeout>|undefined,disposed=false;
  onScopeDispose(()=>{disposed=true;mediaAbort?.abort();clearTimeout(outcomeTimer);});
  watch([active,context.monitorAllowed,()=>page.value.id,catalog.selected,landscape],()=>mediaAbort?.abort(),{flush:"sync"});
  const mediaRevision=ref(0);
  watch(()=>{
    const media=visibleAv.value.media;
    return media.state==="ready"?JSON.stringify([media.session,media.item,media.title,media.artist,media.album]):"";
  },()=>{mediaRevision.value++;},{flush:"sync"});
  async function mediaControl(session:string, action:"previous"|"playpause"|"next", playing:boolean,revision:number){
    if(revision!==mediaRevision.value||disposed||mediaBusy.value||runtime.busy.value||volume.busy.value||!active.value||!context.monitorAllowed.value||!context.allowed({type:"media",action}))return;
    const current=av.state.value.media;
    if(current.state!=="ready"||current.session!==session||!current.controls[action])return;
    if(action==="playpause"&&current.playing!==playing)return;
    const intent=action==="playpause"?(playing?"pause":"play"):action;
    const abort=new AbortController();mediaAbort=abort;mediaBusy.value=true;let timedOut=false;const deadline=setTimeout(()=>{timedOut=true;abort.abort();},4000);
    try{
      const headers:Record<string,string>={"Content-Type":"application/json"};
      if(current.item)headers["X-PlumeLink-Media-Item"]=current.item;
      const response=await remote.api("/api/hub/media",{method:"POST",signal:abort.signal,headers,body:JSON.stringify({session,action:intent})},1024);
      if(response.status===412){if(!disposed&&active.value&&!abort.signal.aborted){av.refresh();context.notice(t("播放内容已切换，请重新操作。"));}return;}
      if(!response.ok)throw new Error("media");
      if(!disposed&&!abort.signal.aborted&&active.value&&revision===mediaRevision.value){
        av.refresh(action==="playpause"?!playing:undefined);
      }
    }
    catch{if(!disposed&&(!abort.signal.aborted||timedOut))context.notice(t("媒体操作未能完成，请检查电脑当前播放器。"));}
    finally{clearTimeout(deadline);if(mediaAbort===abort)mediaAbort=undefined;mediaBusy.value=false;}
  }
  function requestAction(widget:HubWidget,revision:number){
    if(disposed||revision!==commandRevision.value||!active.value||runtime.busy.value||volume.busy.value||mediaBusy.value
        ||!widget.steps.length||!widget.steps.every(step=>context.allowed(step.command)))return;
    if(widget.confirm){confirm.value=widget;stage.value="confirm";context.open();return;}
    return execute(widget,revision);
  }
  async function execute(widget:HubWidget,revision:number){
    await nextTick();
    if(disposed||revision!==commandRevision.value||runtime.busy.value||volume.busy.value||mediaBusy.value||!active.value
        ||!widget.steps.every(step=>context.allowed(step.command)))return;
    runNumber.value++;running.value=widget.id;clearTimeout(outcomeTimer);outcome.value=undefined;
    try{await runtime.execute(widget);if(widget.steps.some(step=>["media","volume","volume-set"].includes(step.command.type)))av.refresh();if(!disposed)outcome.value={id:widget.id,message:t("已完成")};}catch(error){if(!disposed){const cancelled=error instanceof Error&&error.message==="cancelled";outcome.value={id:widget.id,message:t(cancelled?"已停止":"操作失败")};if(!cancelled)context.notice(t("操作未能完成，请检查电脑后再重试。"));}}finally{running.value="";if(!disposed)outcomeTimer=setTimeout(()=>outcome.value=undefined,2000);}
  }
  function render(actions:NativeActions):{controls:NativeControl[];sheet:NativeControl[];footer:NativeControl[];title:string}{
    const button=(id:string,label:string,callback:()=>unknown,enabled=true,icon?:string,detail?:string):NativeControl=>{if(enabled)actions.set(id,callback);return {kind:"button",id,label,enabled,icon,detail};};
    const revision=commandRevision.value,run=runNumber.value;
    function localButton(id:string,label:string,intent:string,icon:string,apply:()=>void,available=true):NativeControl {
      const actionId=id+'-'+revision+'-'+intent;
      if(available)actions.set(actionId,()=>{
        if(!disposed&&revision===commandRevision.value&&enabled.value&&context.foreground.value&&context.visible.value)apply();
      });
      return {kind:'button',id,actionId,label,enabled:available,icon};
    }
    const controls:NativeControl[]=[],sheet:NativeControl[]=[],footer:NativeControl[]=[];
    if(context.managing.value){
      controls.push({kind:"text",id:"hub-pc-edit-hint",label:t("在电脑端的 HuB 中新建和编辑方案，手机连接后自动同步。")},
        {...button("hub-sync",t(catalog.syncing.value?"正在同步…":"同步方案"),catalog.sync,context.online.value&&!catalog.syncing.value,"refresh",context.online.value?undefined:t("电脑离线，可使用已保存的方案")),kind:"action-row",disclosure:false});
      for(const plan of catalog.library.value.plans)controls.push({...button("hub-plan-"+plan.id,plan.name,()=>{runtime.cancel();catalog.select(plan.id);},true,"grid",t('方案 ID：{0}',displayHubPlanId(plan.id))),kind:"action-row",selected:catalog.selected.value===plan.id,disclosure:false});
      if(!catalog.library.value.plans.length)controls.push({kind:"text",id:"hub-no-plans",label:t("尚无电脑端方案。请在电脑端打开 HuB 并保存方案。")});
      if(catalog.issue.value)controls.push({kind:"notice",id:"hub-sync-error",label:catalog.issue.value,tone:"error"});
    }else{
      const readings:Record<string,number|null>={...(active.value&&context.monitorAllowed.value?runtime.values.value:{}),latency:active.value?context.latency():null};
      let localZone: string | undefined, systemCycle: string | undefined;
      const tiles:NativeControl[]=page.value.widgets.map(widget=>{
        const id="hub-widget-"+widget.id,stopping=runtime.busy.value&&running.value===widget.id;
        const tileEnabled=widget.kind!=="action"||stopping||!runtime.busy.value&&!mediaBusy.value&&!volume.busy.value&&active.value&&widget.steps.every(step=>context.allowed(step.command));
        const actionId=id+(stopping?"-stop-":"-run-")+run+"-"+revision;
        const metricAvailable=active.value&&(widget.metric==="latency"||context.monitorAllowed.value);
        const value=readings[widget.metric],percent=["cpu","memory","disk"].includes(widget.metric);
        const options=widgetOptions(widget,document.value.appearance);
        let clock=widget;
        if(widget.kind==='clock'){
          if(options.timeZone==='local'||options.variant==='clock-world'&&options.secondTimeZone==='local')
            localZone ??= Intl.DateTimeFormat().resolvedOptions().timeZone;
          if(options.hourCycle==='system'){
            systemCycle ??= android?.getClockHourCycle?.() ?? '';
            if(systemCycle==='12'||systemCycle==='24')clock={...widget,options:{...widget.options,hourCycle:systemCycle}};
          }
        }
        const reading=widget.kind==='clock'?clockPresentation(clock,runtime.clock.value,locale.value,localZone)
          :widget.kind==='metric'?monitorReading(widget,readings,locale.value):undefined;
        const {actionKeys,launchItems,checklist,metricFields,...visualOptions}=options;
        const presentation=widget.presentation==="bar"||widget.presentation==="ring"?percent?widget.presentation:"value":widget.presentation;
        const tile:NativeControl={frame:flow.value?.frames[widget.id],clockFormat:widget.kind==='clock'?widget.clockFormat:undefined,kind:"hub-tile",id,status:widget.kind,label:title(widget.title),detail:stopping?runtime.progress.value+"/"+widget.steps.length:reading?reading.value:widget.kind==="text"?widget.text:outcome.value?.id===widget.id?outcome.value.message:"",icon:stopping?"stop":widget.icon,
          enabled:tileEnabled,guarded:widget.kind==="action"&&(widget.confirm||options.activation==="hold"||stopping),options:widget.kind==="metric"?nativeMetricStyle(options):{...visualOptions,activation:stopping?"tap":options.activation},unit:reading&&options.showUnit?reading.unit:"",unitBefore:reading?.unitBefore,secondary:[reading?.secondary,options.subtitle].filter(Boolean).join("\n"),align:widget.align,fontSize:widget.fontSize,showLabel:widget.showLabel,column:widget.x,row:widget.y,columnSpan:widgetSizes[widget.size][0],rowSpan:widgetSizes[widget.size][1],color:widget.tone,
          presentation:widget.kind==="metric"?presentation:"value",value:widget.kind==="metric"&&metricAvailable?value??undefined:undefined,percent:widget.kind==="metric"&&percent,warning:widget.kind==="metric"&&options.warningEnabled&&percent&&metricAvailable&&value!=null&&value>=widget.threshold,history:widget.kind==="metric"&&presentation==="history"&&metricAvailable?(runtime.history.value[widget.metric]||[]).slice(-options.historySamples):[],hint:widget.kind==="action"?t(stopping?"点击停止后续步骤":options.activation==="hold"?"长按执行":widget.confirm?"点击后确认":"点击执行"):widget.kind==="metric"&&reading?.value==="—"?missingMetric(widget.metric):""};
        if(widget.kind==="action"&&!["action-deck","action-keys","action-list"].includes(options.variant)){
          tile.enabled=tileEnabled&&(stopping||widget.steps.length>0);
          if(tile.enabled){
            tile.actionId=actionId;
            actions.set(actionId,()=>{
              if(revision!==commandRevision.value||run!==runNumber.value)return;
              if(stopping){if(runtime.busy.value&&running.value===widget.id)runtime.cancel();return;}
              return requestAction(widget,revision);
            });
          }
        }
        if(widget.kind==='image'){tile.secondary=t(options.imageAsset?context.online.value?'正在读取图片…':'电脑离线':'选择图片后即可预览');tile.hint=t('图片无法读取，请重新选择。');}
        if(widget.kind==='pet'){
          tile.options={...visualOptions,petRuntime:!context.online.value?'waiting':running.value?'running':outcome.value?.message===t('操作失败')?'failed':outcome.value?'waving':'idle'};
          tile.enabled=true;
          tile.secondary=t('导入伙伴动画图后即可预览');
          tile.hint=t('伙伴动画无法读取，请重新导入。');
          tile.accessibilityLabel=title(widget.title);
        }
        if(widget.kind==='media'){
          const media=visibleAv.value.media;
          tile.media=media;
          if (media.state==='ready') {
            const track=media.title || t(media.playing?'正在播放':'已暂停');
            const fields={title:track,artist:options.mediaArtist?media.artist:'',album:options.mediaAlbum?media.album:''};
            tile.detail=track;
            tile.secondary=[...options.mediaOrder.map(key=>fields[key]),options.mediaSource?media.app:'',options.subtitle].filter(Boolean).join('\n');
          } else {
            tile.detail=avUnavailable()||t(media.state==='unsupported'?'当前 Windows 系统不支持读取媒体信息':media.state==='loading'?'正在读取媒体信息…':media.state==='empty'?'没有正在播放的媒体':'媒体信息暂不可用');
            tile.secondary=[tile.detail,options.subtitle].filter(Boolean).join('\n');
          }
        }
        if(widget.kind==='volume'){
          tile.volume=visibleAv.value.volume;
          if(options.volumeStyle==='slider'&&tile.volume.state==='ready'){
            const state=tile.volume,sliderId=id+'-volume',command:Command={type:'volume-set',level:state.level,endpoint:state.endpoint};
            const permitted=active.value&&!runtime.busy.value&&!mediaBusy.value&&context.allowed(command)
              &&(!volume.tracking.value||volume.draft.value?.widget===widget.id);
            const binding=volume.bindingRevision.value,actionId=sliderId+'-'+binding;
            if(permitted)actions.set(actionId,value=>{
              if(binding!==volume.bindingRevision.value)return;
              const event=value as {level?:number};
              volume.input(widget.id,event&&typeof event.level==='number'?{...event,level:Math.min(options.volumeLimit,event.level)}:value);
            });
            tile.slider={kind:'slider',id:sliderId,actionId,label:t('音量'),detail:state.endpoint,reportedValue:state.level,
              value:volume.draft.value?.endpoint===state.endpoint?volume.draft.value.level:state.level,enabled:permitted,max:options.volumeLimit,showLabel:options.volumeShowValue};
          }
          if(options.volumeStyle==='slider'&&!tile.slider){
            tile.slider={kind:'slider',id:id+'-volume',label:t('音量'),enabled:false,showLabel:options.volumeShowValue};
          }
          const readingVolume=visibleAv.value.volume;tile.secondary=[readingVolume.state==='ready'?readingVolume.level+'%'+(readingVolume.muted?' · '+t('已静音'):''):(avUnavailable()||t(readingVolume.state==='loading'?'正在读取音量…':av.issue.value?'音量信息暂不可用':'音频输出设备不可用')),options.subtitle].filter(Boolean).join('\n');
        }
        if(widget.kind==='system')tile.fields=metricFields.map(metric=>{
          const reading=monitorReading({...widget,kind:'metric',metric},readings,locale.value),value=readings[metric];
          return {label:t(metricNames[(['cpu','memory','memoryUsed','disk','diskFree','networkIn','networkOut','uptime','latency'] as const).indexOf(metric)]),
            value:reading.value,unit:reading.unit,secondary:reading.value==='—'?missingMetric(metric):reading.secondary,
            percent:['cpu','memory','disk'].includes(metric)&&value!=null&&Number.isFinite(value)&&value>=0?Math.min(100,value):undefined};
        });
        if(widget.kind==='clock'&&reading){
          if(!options.clockShowDate)tile.secondary=options.subtitle;
          if(options.variant==='clock-world')tile.fields=worldClockCities(clock,runtime.clock.value,locale.value,reading,localZone);
        }
        if(widget.kind==='action'&&['action-deck','action-keys','action-list'].includes(options.variant)||widget.kind==='launcher'||widget.kind==='dpad'){
          tile.children=(widget.kind==='launcher'?launchItems.map(item=>({...item,activation:'tap' as const,confirm:false,steps:item.application?[{command:{type:'launch' as const,id:item.application},delay:0}]:[]})):actionKeys).map(item=>{
            const childId=id+'-'+item.id,synthetic={...widget,id:widget.id+'-'+item.id,kind:'action' as const,title:title(item.title),steps:item.steps,confirm:item.confirm,options:{...options,activation:item.activation}};
            const stopping=runtime.busy.value&&running.value===synthetic.id;
            const result=outcome.value?.id===synthetic.id?outcome.value:undefined;
            const actionId=childId+(stopping?'-stop-':'-run-')+run+"-"+revision;
            const available=stopping||active.value&&!runtime.busy.value&&!volume.busy.value&&!mediaBusy.value&&item.steps.length>0&&item.steps.every(step=>context.allowed(step.command));
            if(available)actions.set(actionId,()=>{
              if(revision!==commandRevision.value||run!==runNumber.value||!active.value)return;
              if(stopping){if(runtime.busy.value&&running.value===synthetic.id)runtime.cancel();return;}
              return requestAction(synthetic,revision);
            });
            const detail=stopping?synthetic.title+' · '+runtime.progress.value+'/'+item.steps.length:
              result?result.message:!item.steps.length?t('请在电脑端绑定快捷入口'):item.activation==='hold'?t('长按执行'):hubKeyHint(item);
            const child:NativeControl={kind:'button',id:childId,actionId,label:stopping?t('停止'):synthetic.title,enabled:available,
              icon:stopping?'stop':result?.message===t('已完成')?'hub-done':item.icon,detail};
            child.guarded=!stopping&&item.activation==='hold';child.options={activation:stopping?'tap':item.activation};return child;
          });
          tile.enabled=true;tile.detail='';tile.hint='';
        }
        if(widget.kind==='text'&&options.variant==='text-checklist'){
          const key=localKey(widget.id);
          if(!checklist.length)tile.detail=t('暂无事项');
          tile.children=checklist.map(item=>{
            const checked=local.checked(key,item);
            return {...localButton(id+'-'+item.id,item.text,checked?'uncheck':'check',checked?'hub-done':'square',()=>{
              if(local.checked(key,item)===checked)local.toggle(key,item);
            }),selected:checked};
          });
        }
        if(widget.kind==='calendar'){
          const key=localKey(widget.id),reading=calendarReading(runtime.clock.value,locale.value,options.timeZone,options.calendarMonday,calendarMonths.value[key]);
          tile.calendar=reading;tile.detail=reading.month;tile.secondary=reading.summary;tile.enabled=true;
          tile.children=[
            localButton(id+'-previous',t('上个月'),'month-'+reading.ordinal,'left',()=>calendarMonths.value[key]=Math.max(1900*12,reading.ordinal-1),reading.ordinal>1900*12),
            localButton(id+'-today',t('今天'),'today','clock',()=>{delete calendarMonths.value[key];}),
            localButton(id+'-next',t('下个月'),'month-'+reading.ordinal,'right',()=>calendarMonths.value[key]=Math.min(2199*12+11,reading.ordinal+1),reading.ordinal<2199*12+11)
          ];
        }
        if(widget.kind==='countdown'){
          const reading=countdownReading(runtime.clock.value,options.countdownDate,locale.value,options.timeZone,options.countdownAnnual,options.countdownIncludeToday,options.variant==='countdown-weeks');
          tile.detail=reading.value;tile.unit=reading.unitLabel;
          tile.hint=reading.past?t('已过去'):t('距离目标日期');
          tile.secondary=[reading.remainder?t('另有 {0} 天',reading.remainder):'',reading.target,options.subtitle].filter(Boolean).join('\n');tile.enabled=true;
        }
        if(widget.kind==='timer'){
          const key=localKey(widget.id),state=local.timer(key,options);
          tile.timer=state;tile.detail=local.format(state.remaining);
          tile.secondary=t(state.remaining===0&&!state.running?'已结束':state.rest?'休息':'专注');
          tile.children=[
            localButton(id+'-toggle',t(state.running?'暂停':'开始'),(state.running?'pause':'start')+(state.rest?'-rest':''),state.running?'pause':'play',
              ()=>local.toggleTimer(key,options,state)),
            localButton(id+'-reset',t('重置'),'reset','refresh',()=>local.resetTimer(key,options))
          ];
        }
        if(widget.kind==='connection'){
          const link=context.connection;
          const present=()=>{
            const blocked=runtime.busy.value||mediaBusy.value||volume.busy.value;
            return connectionReading(options,context.online.value,link?.status.value??t(context.online.value?'已连接':'未连接'),link?.transport,context.latency(),blocked?'details':link?.retry()??'details',locale.value);
          };
          const reading=present();
          tile.detail=android?.getComputerName?.()||t('Windows 电脑');tile.connected=context.online.value;
          tile.link={status:reading.status,route:reading.route,delay:reading.delay,icon:reading.icon};
          if(options.variant==='connection-detail')tile.fields=reading.fields;
          tile.hint=reading.label;tile.secondary=[reading.summary,options.subtitle].filter(Boolean).join('\n');
          tile.actionId=id+'-'+reading.intent+'-'+revision;
          tile.enabled=!!link;
          if(link)actions.set(tile.actionId,()=>{
            if(!disposed&&enabled.value&&revision===commandRevision.value&&context.foreground.value&&context.visible.value&&present().intent===reading.intent)link.activate(reading.intent);
          });
        }
        if(widget.kind==='clock'&&options.variant==='clock-dial'&&widget.clockFormat!=='date'){
          const hands=dialTime(runtime.clock.value,options.timeZone,localZone);
          tile.clockHour=hands.hour;tile.clockMinute=hands.minute;tile.clockSecond=hands.second;
        }
        tile.accessibilityLabel=[title(widget.title),reading?(reading.unitBefore?reading.unit+" "+reading.value:reading.value+" "+reading.unit):widget.kind==="media"?"":tile.detail,tile.secondary,tile.hint].filter(Boolean).join(" ");
        if(widget.kind==="media"||widget.kind==="volume"){
          const commands=widget.kind==="media"?[{type:"media",action:"previous"},{type:"media",action:"playpause"},{type:"media",action:"next"}] as const:[{type:"volume",action:"down"},{type:"volume",action:"mute"},{type:"volume",action:"up"}] as const;
          const labels:Key[]=widget.kind==="media"?["上一首",visibleAv.value.media.state==='ready'?visibleAv.value.media.playing?"暂停":"播放":"播放/暂停","下一首"]:["音量减","静音","音量加"],icons=widget.kind==="media"?["previous",visibleAv.value.media.state==='ready'&&visibleAv.value.media.playing?"pause":"play","nexttrack"]:["quieter","mute","louder"];
          const media=visibleAv.value.media;
          tile.children=commands.map((command,i)=>{
            const available=active.value&&!runtime.busy.value&&!volume.busy.value&&!mediaBusy.value&&context.allowed(command);
            if(command.type==="media"){
              const ready=media.state==="ready"&&context.monitorAllowed.value;
              const itemRevision=mediaRevision.value;
              const binding=ready?media.session+"-"+itemRevision+"-"+revision+(command.action==="playpause"?(media.playing?"-pause":"-play"):""):"idle";
              return button(id+"-"+binding+"-"+i,t(labels[i]),()=>{
                if(ready&&revision===commandRevision.value)void mediaControl(media.session,command.action,media.playing,itemRevision);
              },available&&ready&&media.controls[command.action],icons[i]);
            }
            const count=i===1?1:options.volumeSteps;
            return button(id+"-"+i,t(labels[i]),()=>void requestAction({...widget,kind:"action",confirm:false,steps:Array.from({length:count},()=>({command,delay:0}))},revision),available&&context.monitorAllowed.value&&av.issue.value!=="forbidden"&&(!tile.slider||visibleAv.value.volume.state==="ready"),icons[i]);
          }).filter((_,i)=>tile.slider?i===1:widget.kind!=="media"||options.mediaButtons!=="play"||i===1);
          if(widget.kind==='volume'&&!options.volumeShowMute)tile.children=tile.children.filter(child=>child.id!==id+'-1');
          if(widget.kind==='volume'&&visibleAv.value.volume.state==='ready'&&visibleAv.value.volume.muted){const mute=tile.children.find(child=>child.id===id+'-1');if(mute){mute.selected=true;mute.label=t('取消静音');}}
        }return tile;
      });
      const currentPage=page.value,planId=catalog.selected.value;
      const pages=document.value.pages,pageIndex=pages.findIndex(p=>p.id===currentPage.id);
      const id="hub-grid-"+planId+"-"+currentPage.id;
      const actionId=id+"-"+revision;
      actions.set(actionId,value=>{
        if(disposed||revision!==commandRevision.value||!enabled.value||!context.foreground.value||!context.visible.value)return;
        const direction=(value as {page?:number})?.page;
        if((direction!==1&&direction!==-1)||page.value.id!==currentPage.id||catalog.selected.value!==planId)return;
        const next=document.value.pages[pageIndex+direction];
        if(next&&document.value.pages[pageIndex]?.id===currentPage.id)selected.value=next.id;
      });
      const pageNumber=t("第 {0} 页，共 {1} 页",pageIndex+1,pages.length);
      controls.push({kind:"hub-grid",id,actionId,flowWidth:flow.value?.width,flowHeight:flow.value?.height,flowFitHeight:flow.value?.fitHeight,appearance:document.value.appearance,columns:landscape.value?8:4,rows:landscape.value?4:8,fill:true,pageIndex,pageCount:pages.length,label:[currentPage.title,pageNumber].filter(Boolean).join(" · "),sampledAt:runtime.sampledAt.value,avSampledAt:av.state.value.timestamp,children:tiles});
    }
    if(stage.value==="confirm"&&confirm.value){const widget=confirm.value;sheet.push({kind:"text",id:"hub-confirm-detail",label:t("此操作将在当前连接的电脑上执行。")});footer.push(button("hub-run-confirm",t("确认执行"),()=>{
      if(stage.value!=="confirm"||confirm.value!==widget||revision!==commandRevision.value)return;
      close();return execute(widget,revision);
    },context.foreground.value&&context.online.value&&!runtime.busy.value&&widget.steps.every(step=>context.allowed(step.command))),button("hub-run-cancel",t("取消"),close));}
    return {controls,sheet,footer,title:confirm.value?title(confirm.value.title):t("HuB 方案")};
  }
  return {enabled,stage,arranging:computed(()=>false),runtime,av,volume,render,back:close,close,document,page,catalog};
}
