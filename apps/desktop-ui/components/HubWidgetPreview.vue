<script setup lang="ts">
import type {MediaPreviewState} from "../../../shared/hub/media-card-layout";
import { computed, onMounted, onScopeDispose, ref, type Component } from "vue";
import { Play, SkipBack, SkipForward, Volume1, Volume2, VolumeX } from "@lucide/vue";
import { t, locale } from "../../../shared/i18n";
import {resolveBoardDesign,resolveTileColors,mixColor,type HubAppearance} from "../../../shared/hub/design";
import type { HubWidget } from "../../../shared/hub/model";
import { widgetOptions } from "../../../shared/hub/options";
import { metricReading, clockReading, dialTime } from "../../../shared/hub/presentation";
import { tileMetrics,controlMetrics,innerRadius } from "../../../shared/hub/layout";
import HubUtilityPreview from './HubUtilityPreview.vue';
import HubPetPreview from './HubPetPreview.vue';
import HubImagePreview from './HubImagePreview.vue';
import HubStructuredPreview from './HubStructuredPreview.vue';
import {controlFrame,keyMinimumWidth,keyTarget,timerLayout} from '../../../shared/hub/content-layout';
import HubMediaPreview from './HubMediaPreview.vue';
import HubVolumePreview from './HubVolumePreview.vue';
import {volumeLayout} from '../../../shared/hub/volume-layout';
const props=defineProps<{widget:HubWidget;label:string;icon:Component;appearance?:HubAppearance;dark?:boolean;deviceScale?:number;mediaPreview?:MediaPreviewState}>();
const host=ref<HTMLElement>(),bounds=ref({width:180,height:200});let observer:ResizeObserver|undefined;
onMounted(()=>{
 const tile=host.value;
 if(!tile)return;
 observer=new ResizeObserver(([entry])=>{
  const box=entry?.borderBoxSize?.[0],width=box?.inlineSize??tile.offsetWidth,height=box?.blockSize??tile.offsetHeight;
  if(width!==bounds.value.width||height!==bounds.value.height)bounds.value={width,height};
 });
 observer.observe(tile,{box:'border-box'});
});
onScopeDispose(()=>observer?.disconnect());
const options=computed(()=>widgetOptions(props.widget,props.appearance));
const design=computed(()=>resolveBoardDesign(props.appearance));
const colors=computed(()=>resolveTileColors(design.value,props.widget.tone,options.value.surface,options.value));

const layout=computed(()=>tileMetrics(bounds.value.width,bounds.value.height,props.widget.fontSize,options.value.variant));
const previewTime=Date.now();
const clockHands=computed(()=>{
  const {hour,minute,second}=dialTime(previewTime,options.value.timeZone);
  return {hour:hour*30+minute*.5,minute:minute*6+second*.1};
});
const percent=computed(()=>['cpu','memory','disk'].includes(props.widget.metric));
const samples={cpu:42,memory:64,memoryUsed:8589934592,disk:72,diskFree:274877906944,networkIn:1887436,networkOut:524288,uptime:9012,latency:8};
const reading=computed(()=>props.widget.kind==='clock'?clockReading(props.widget,previewTime,locale.value):metricReading(props.widget,samples[props.widget.metric],locale.value));
const ring=computed(()=>props.widget.kind==='metric'&&props.widget.presentation==='ring'&&percent.value&&layout.value.plotAllowed);
const stackedReading=computed(()=>layout.value.narrow&&options.value.showUnit&&reading.value.unit.length>2);
const sideRing=computed(()=>ring.value&&layout.value.horizontal&&bounds.value.width-layout.value.inset*2>=208);
const chart=computed(()=>props.widget.kind==='metric'&&layout.value.plotAllowed&&props.widget.presentation!=='value'&&(!['bar','ring'].includes(props.widget.presentation)||percent.value));
const readingSize=computed(()=>{const base=options.value.valueFontSize??layout.value.numberSize;const width=(sideRing.value?bounds.value.width/2:bounds.value.width)-2*(baseInset.value)-(options.value.showUnit?reading.value.unit.length*7+5:0);const lines=layout.value.stackedClock?2:1;const characters=layout.value.stackedClock?Math.max(...reading.value.value.split(':').map(part=>part.length)):reading.value.value.length;const available=bounds.value.height-2*(baseInset.value)-(headerVisible.value?layout.value.headerHeight+layout.value.gap:0)-(footerVisible.value?layout.value.captionHeight*2+layout.value.gap:0);const height=chart.value&&!ring.value?available*(1-options.value.chartHeight/100)-layout.value.gap:available;return Math.max(12,Math.min(base,width/Math.max(1,characters*.57),height/(1.15*lines)));});
const baseInset=computed(()=>options.value.padding??Math.max(4,Math.min(24,layout.value.inset+design.value.insetOffset)));
const controlSizing=computed(()=>controlMetrics(bounds.value.width,bounds.value.height,controls.value.length,baseInset.value,options.value.controlLayout==='auto'&&!layout.value.horizontal?'stack':options.value.controlLayout,options.value.variant==='volume-column'));
const verticalControls=computed(()=>controlSizing.value.mode==='column');
const expandedControls=computed(()=>controlSizing.value.mode==='stack');
const footer=computed(()=>[props.widget.kind==="clock"||props.widget.kind==="metric"?reading.value.secondary:props.widget.kind==='volume'&&options.value.volumeStyle==='buttons'?'42%':"",options.value.subtitle].filter(Boolean).join("\n"));
const controls=computed(()=>props.widget.kind==='media'?(options.value.mediaButtons==='play'?[{icon:Play,label:t('播放/暂停'),primary:true}]:[{icon:SkipBack,label:t('上一首')},{icon:Play,label:t('播放/暂停'),primary:true},{icon:SkipForward,label:t('下一首')}]):[{icon:Volume1,label:t('音量减')},{icon:VolumeX,label:t('静音')},{icon:Volume2,label:t('音量加')}]);
const isControl=computed(()=>['media','volume'].includes(props.widget.kind));
const volumeSizing=computed(()=>props.widget.kind==='volume'&&options.value.volumeStyle==='slider'?volumeLayout(bounds.value.width,bounds.value.height,baseInset.value,props.widget.showLabel||options.value.showIcon?Math.max(18,Math.ceil((options.value.titleFontSize??12)*1.35)):0,footer.value?18:0,options.value.variant==='volume-column',options.value.volumeShowMute):undefined);
const target=computed(()=>keyTarget(props.deviceScale));
const timer=computed(()=>props.widget.kind==='timer'?timerLayout(bounds.value.width,bounds.value.height,baseInset.value,props.widget.showLabel||options.value.showIcon,Math.max(16,(options.value.titleFontSize??12)*1.2),!!options.value.subtitle,target.value):undefined);
const inset=computed(()=>{if(timer.value)return timer.value.frame.inset;if(volumeSizing.value)return volumeSizing.value.inset;const group=props.widget.kind==='launcher'||['action-deck','action-keys','action-list','text-checklist'].includes(options.value.variant);const count=props.widget.kind==='launcher'?options.value.launchItems.length:options.value.variant==='text-checklist'?options.value.checklist.length:options.value.actionKeys.length;const minimum=keyMinimumWidth(bounds.value.width,count,options.value.variant.endsWith('-list')||options.value.variant==='text-checklist',options.value.variant==='launch-dock'||options.value.variant==='action-keys',target.value);return group?controlFrame(bounds.value.width,bounds.value.height,baseInset.value,props.widget.showLabel||options.value.showIcon,Math.max(16,(options.value.titleFontSize??12)*1.2),!!options.value.subtitle,minimum,target.value).inset:isControl.value?controlSizing.value.inset:baseInset.value;});
const headerVisible=computed(()=>{if(volumeSizing.value)return volumeSizing.value.header>0;const needed=options.value.showIcon||props.widget.showLabel;return needed&&layout.value.showHeader&&(!isControl.value||bounds.value.height-2*inset.value>=controlSizing.value.height+layout.value.headerHeight+8);});
const footerVisible=computed(()=>{if(volumeSizing.value)return volumeSizing.value.caption>0;if(!footer.value||!layout.value.showCaption)return false;return !isControl.value||bounds.value.height-2*inset.value-(headerVisible.value?layout.value.headerHeight+8:0)>=controlSizing.value.height+layout.value.captionHeight+4;});
const captionsVisible=computed(()=>{const available=bounds.value.height-2*inset.value-(headerVisible.value?layout.value.headerHeight+8:0)-(footerVisible.value?layout.value.captionHeight+4:0);const row=verticalControls.value?available/3:expandedControls.value?Math.min(192,available)/2:Math.min(available,layout.value.controlHeight);return options.value.showControlLabels&&row>=64;});
const actionTitleSize=computed(()=>options.value.titleFontSize??(props.widget.fontSize==='large'?20:props.widget.fontSize==='small'?14:layout.value.narrow?15:17));
const actionShowsName=computed(()=>props.widget.showLabel);
const actionGuard=computed(()=>options.value.activation==='hold'||props.widget.confirm);
const actionBadge=computed(()=>{
  const {showIcon,actionIconSize,variant}=options.value;
  const w=bounds.value.width-inset.value*2,h=bounds.value.height-inset.value*2,gap=layout.value.gap;
  let size=showIcon?Math.min(actionIconSize?actionIconSize+16:layout.value.badgeSize,w,h):0;
  const row=variant!=='action-icon'&&(variant==='action-capsule'||layout.value.horizontal||layout.value.compact)&&w>=size+gap*2+48;
  if(!row&&(actionShowsName.value||actionGuard.value)){
    const reserve=(actionShowsName.value?Math.ceil(actionTitleSize.value*1.25):0)+(actionGuard.value?16:0)
      +(actionShowsName.value&&actionGuard.value?gap:0);
    size=Math.min(size,Math.max(0,h-reserve-gap*2));
  }
  return {row,size:size<24?0:size};
});
const style=computed(()=>({
 colorScheme:design.value.dark?'dark':'light','--widget-background':colors.value.background,
 '--header-inset':Math.max(0,options.value.cornerRadius*.6-inset.value)+'px','--widget-accent':colors.value.accent,'--widget-on-accent':colors.value.onAccent,
 '--control-fill':mixColor(colors.value.background,colors.value.accent,.09),'--badge-fill':mixColor(colors.value.background,colors.value.accent,.12),
 padding:['media','image'].includes(props.widget.kind)?'0px':undefined,'--inset':inset.value+'px','--space':(volumeSizing.value?8:isControl.value?4:layout.value.gap)+'px',
 '--number-size':readingSize.value+'px','--chart-height':options.value.chartHeight+'%','--chart-stroke':options.value.chartStroke+'px','--chart-fill':options.value.chartFill/100,
 '--font-weight':options.value.fontWeight,'--title-size':(props.widget.kind==='action'?actionTitleSize.value:options.value.titleFontSize??12)+'px',
 '--custom-ink':colors.value.ink,'--custom-muted':colors.value.muted,
 background:options.value.surface==='filled'?`linear-gradient(135deg,${colors.value.background},${colors.value.backgroundEnd})`:'transparent',
 borderRadius:options.value.cornerRadius+'px',fontFamily:{system:'inherit',rounded:'sans-serif',serif:'Georgia,serif',mono:'monospace'}[options.value.fontFamily],
 '--ring-size':options.value.valueFontSize?options.value.valueFontSize+'px':undefined,
 '--action-icon':options.value.actionIconSize?options.value.actionIconSize+'px':'55%','--badge':actionBadge.value.size+'px',
 '--control-height':Math.max(controlSizing.value.height,layout.value.controlHeight)+'px','--controls-width':controlSizing.value.width+'px','--controls-height':controlSizing.value.height+'px',
 '--inner-radius':innerRadius(options.value.cornerRadius,inset.value,Math.min(bounds.value.width,bounds.value.height))+'px',
}));
</script>
<template>
  <div ref="host" class="widget-content" :class="[widget.kind,widget.fontSize,'valign-'+options.verticalAlign,options.variant,options.buttonShape,{narrow:layout.narrow,compact:layout.compact,horizontal:layout.horizontal,center:widget.align==='center',outline:options.surface==='outline',bare:options.surface==='bare',hasChart:chart,sideRing,stackedReading,actionRow:actionBadge.row}]" :style="style">
    <HubImagePreview v-if="widget.kind==='image'||widget.kind==='pet'&&options.imageAsset" :widget="widget" :class="{'companion-background':widget.kind==='pet'}"/>
    <HubPetPreview v-if="widget.kind==='pet'" :widget="widget"/>
    <template v-else-if="widget.kind==='image'"></template>
    <HubUtilityPreview v-else-if="['calendar','countdown','dpad'].includes(widget.kind)" :widget="widget" :label="label" :width="bounds.width-inset*2" :height="bounds.height-inset*2" :key-target="target"/>
    <HubStructuredPreview :timer="timer" :media-preview="mediaPreview" :key-target="target" v-else-if="['metric','system','launcher','connection','timer','media'].includes(widget.kind)||widget.kind==='clock'&&(options.variant!=='clock-dial'||widget.clockFormat==='date')||['action-deck','action-keys','action-list','text-checklist'].includes(options.variant)"  :label="label" :widget="widget" :appearance="appearance" :dark="dark" :width="widget.kind==='media'?bounds.width:bounds.width-inset*2" :height="widget.kind==='media'?bounds.height:bounds.height-inset*2"/><div v-else-if="widget.kind==='action'" class="action-main">
      <div v-if="options.showIcon&&actionBadge.size>0" class="action-badge"><component :is="icon" /></div>
      <div class="action-copy"><div v-if="actionShowsName" class="widget-title"><span>{{label}}</span></div><small v-if="options.subtitle&&options.variant!=='action-icon'" class="secondary">{{options.subtitle}}</small><small v-if="actionGuard" class="guard">{{t(options.activation==='hold'?'长按执行':'点击后确认')}}</small></div>
    </div>
    <template v-else>
      <div v-if="headerVisible" class="widget-title"><component v-if="options.showIcon&&(!widget.showLabel||bounds.width-inset*2>=80)" :is="icon"/><span v-if="widget.showLabel">{{label}}</span></div>
      <div v-if="widget.kind==='metric'||widget.kind==='clock'" class="metric-area" :class="{circular:ring}">
        <div v-if="options.variant==='clock-dial'" class="clock-dial"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/><path v-for="n in 12" :key="n" d="M50 8V13" :transform="`rotate(${n*30} 50 50)`"/><path d="M50 50V27" :transform="`rotate(${clockHands.hour} 50 50)`" class="hour"/><path d="M50 50V16" :transform="`rotate(${clockHands.minute} 50 50)`" class="minute"/></svg></div>
        <div v-else-if="!ring||sideRing" class="reading"><span v-if="options.showUnit&&reading.unitBefore">{{reading.unit}}</span><strong>{{layout.stackedClock?reading.value.replace(':','\n'):reading.value}}</strong><span v-if="options.showUnit&&!reading.unitBefore">{{reading.unit}}</span></div>
        <div v-if="ring" class="ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" class="track"/><circle cx="50" cy="50" r="44" :stroke-dasharray="`${samples[widget.metric]/100*276.46} 276.46`"/></svg><div v-if="!sideRing"><strong>{{reading.value}}</strong><small v-if="options.showUnit">{{reading.unit}}</small></div></div>
        <svg v-else-if="chart" class="chart" :class="{bar:widget.presentation!=='history'}" viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true"><template v-if="widget.presentation==='history'"><path v-if="options.chartGrid" d="M0 3H120M0 20H120M0 37H120" class="chart-grid"/><path d="M0 32L12 24L24 28L36 12L48 18L60 9L72 15L84 5L96 14L108 10L120 6V40H0Z" class="chart-fill"/><path d="M0 32L12 24L24 28L36 12L48 18L60 9L72 15L84 5L96 14L108 10L120 6"/></template><template v-else><path d="M3 20H117" class="track"/><path :d="`M3 20H${3+samples[widget.metric]/100*114}`"/></template></svg>
      </div>
      <div v-else-if="widget.kind==='text'" class="text-body" :style="{fontSize:options.valueFontSize?options.valueFontSize+'px':undefined}" :class="[options.textStyle,options.textOverflow]">{{widget.text||t('文字内容')}}</div>
      <HubMediaPreview v-else-if="widget.kind==='media'" :options="options"/>
      <HubVolumePreview :font-size="widget.fontSize" v-else-if="widget.kind==='volume'&&options.volumeStyle==='slider'" :variant="options.variant" :options="options" :column="volumeSizing?.column"/>
      <div v-else-if="widget.kind==='volume'" class="controls-area" :class="{overflow:!controlSizing.fits}"><div class="controls" :class="{single:controls.length===1,expanded:expandedControls,vertical:verticalControls}"><div v-for="(control,i) in controls" :key="i" :class="{primary:'primary' in control&&control.primary}"><component :is="control.icon"/><small v-if="captionsVisible">{{control.label}}</small></div></div></div>
      <small v-if="footerVisible" class="secondary footer">{{footer}}</small>
    </template>
  </div>
</template>
<style scoped>
.widget-content:not(.action)>.widget-title{box-sizing:border-box;padding-inline:var(--header-inset,0px)}
.widget-content{box-sizing:border-box;width:100%;height:100%;min-width:0;min-height:0;display:flex;flex-direction:column;gap:var(--space);padding:var(--inset);text-align:start;overflow:hidden;color:var(--custom-ink);font-weight:var(--font-weight)}
.center{text-align:center}.widget-title{display:flex;align-items:center;gap:6px;min-width:0;flex-shrink:0;font-size:var(--title-size);font-weight:500;line-height:1.35;color:var(--custom-muted)}
.widget-title span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;overflow:hidden;overflow-wrap:anywhere}.widget-title svg{width:18px;height:18px;color:var(--widget-accent);flex:none}.center>.widget-title{justify-content:center}
.metric-area{display:flex;flex:1;min-height:0;flex-direction:column;gap:var(--space);justify-content:center}.reading{display:flex;gap:4px;align-items:baseline;min-width:0;max-width:100%;justify-content:flex-start}.reading strong{font-size:var(--number-size);font-weight:var(--font-weight);font-variant-numeric:tabular-nums;letter-spacing:-.045em;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--custom-ink)}
.reading span{flex-shrink:0;font-size:12px;color:var(--custom-muted)}.center .reading{justify-content:center}.stackedReading .reading{flex-direction:column;align-items:flex-start;gap:0}.center.stackedReading .reading{align-items:center}
.secondary{font-size:12px;color:var(--custom-muted);line-height:1.5;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere;flex-shrink:0}.footer{white-space:pre-line}
.chart{width:100%;min-height:14px;flex:1;overflow:hidden}.hasChart:not(.sideRing) .reading{flex:1;align-items:center}.chart.bar{height:10px;min-height:8px;flex:0 0 10px}.chart path{fill:none;stroke:var(--widget-accent);stroke-width:var(--chart-stroke);vector-effect:non-scaling-stroke;stroke-linecap:round;stroke-linejoin:round}.chart .chart-grid{opacity:.13;stroke-width:1}.chart .chart-fill{fill:var(--widget-accent);opacity:var(--chart-fill);stroke:none}.chart .track{opacity:.16;stroke-width:8}.metric-edge .chart{flex:0 0 var(--chart-height)}
.metric-area.circular{align-items:center;justify-content:center}.ring{position:relative;container-type:inline-size;aspect-ratio:1;height:100%;max-width:100%;max-height:100%;min-height:0;flex-shrink:1}.ring svg{width:100%;height:100%;fill:none;stroke:var(--widget-accent);stroke-width:5;transform:rotate(-90deg);stroke-linecap:round}.ring .track{opacity:.16}.ring>div{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column}.ring strong{font-size:var(--ring-size,clamp(16px,30cqi,64px));font-weight:var(--font-weight);color:var(--custom-ink);line-height:1.1;letter-spacing:-.04em}.ring small{font-size:clamp(11px,13cqi,15px);color:var(--custom-muted);margin-top:4px}.sideRing .metric-area{flex-direction:row}.sideRing .reading{flex:1;min-width:0}.sideRing .ring{max-width:48%}
.clock .reading strong{letter-spacing:-.055em}.clock-stack .reading strong{white-space:pre-line;line-height:.98;text-align:center}.clock-stack .reading{justify-content:center}.clock-dial{flex:1;min-height:0;display:flex;justify-content:center}.clock-dial>svg{display:block;width:100%;height:100%;max-width:100%;max-height:100%;fill:none;stroke:var(--widget-accent);stroke-width:2;stroke-linecap:round}.clock-dial .hour{stroke-width:4}.clock-dial .minute{stroke-width:2.5}
.action-main{display:flex;flex-direction:column;gap:calc(var(--space)*2);justify-content:center;flex:1;min-height:0}.action.center .action-main{align-items:center}.action-badge{width:var(--badge);height:var(--badge);border-radius:var(--inner-radius);background:var(--badge-fill);display:flex;align-items:center;justify-content:center;flex-shrink:0}.action-badge svg{width:var(--action-icon);height:var(--action-icon);color:var(--widget-accent)}.action-copy{display:flex;flex-direction:column;gap:var(--space);min-width:0}.action .widget-title{font-size:var(--title-size);font-weight:var(--font-weight);color:var(--custom-ink)}.action .widget-title span{-webkit-line-clamp:2}.action .guard{font-size:11px;color:var(--widget-accent);line-height:1.4}.action.actionRow .action-main{flex-direction:row;align-items:center;gap:12px}.actionRow .action-copy{flex:1}.action.compact .widget-title span{-webkit-line-clamp:1}.action.compact .secondary{display:none}.action-icon .action-main{align-items:center;justify-content:center}.action-copy:empty{display:none}.action-icon .action-copy{text-align:center;align-items:center}.action .action-badge svg{max-width:100%;max-height:100%}
.valign-top .action-main,.valign-top .metric-area{justify-content:flex-start}.valign-bottom .action-main,.valign-bottom .metric-area{justify-content:flex-end}.text-body{flex:1;min-height:0;font-size:16px;line-height:1.6;font-family:inherit;white-space:pre-wrap;overflow-wrap:anywhere;overflow:hidden;color:var(--custom-ink);font-weight:var(--font-weight)}.text-body.scroll{overflow:auto;width:100%}.text-body.heading{font-size:26px;line-height:1.35}.text-body.mono{font-family:monospace;font-size:14px;line-height:1.65}.small .text-body{font-size:14px}.large .text-body{font-size:20px}.text-heading .widget-title{display:none}
.controls-area{flex:1;min-width:0;min-height:0;display:flex;align-items:center;justify-content:center}.controls{display:flex;gap:4px;align-items:stretch;width:100%;min-height:var(--controls-height);max-height:100%;height:var(--control-height);flex-shrink:0}.controls>div{display:flex;gap:6px;flex:1;min-width:48px;min-height:48px;align-items:center;justify-content:center;flex-direction:column;border-radius:var(--inner-radius);color:var(--widget-accent);background:var(--control-fill);padding:8px 3px;box-sizing:border-box}.controls svg{width:26px;height:26px;flex:none}.controls small{font-size:11px;max-width:100%;overflow:hidden;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-height:1.3;color:var(--custom-ink)}.controls .primary{background:var(--widget-accent);color:var(--widget-on-accent)}.controls .primary small{color:inherit}
.controls.expanded{display:grid;height:min(100%,192px);grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr}.controls.expanded>div:nth-child(2){grid-column:1/-1;flex-direction:row;gap:8px}.media .controls.expanded>div:nth-child(2){grid-row:1}.media .controls.expanded>div:nth-child(1),.media .controls.expanded>div:nth-child(3){grid-row:2}.volume .controls.expanded>div:nth-child(2){grid-row:2}.controls.expanded>div:nth-child(2) svg{width:32px;height:32px}.controls.single{width:min(100%,96px)}.controls.single>div{border-radius:48px}.controls.vertical{flex-direction:column;height:100%;gap:4px}.controls.vertical>div{min-height:48px;flex:1}.volume .controls.vertical>div:nth-child(1){order:2}.volume .controls.vertical>div:nth-child(2){order:1}.volume .controls.vertical>div:nth-child(3){order:0}.pill .controls>div{border-radius:999px}.square .controls>div{border-radius:4px}.controls-area.overflow{overflow:auto;align-items:flex-start;justify-content:flex-start}.overflow .controls{min-width:var(--controls-width);min-height:var(--controls-height)}.outline,.bare{background:transparent}
.volume>.footer{-webkit-line-clamp:1;line-height:18px}
</style>

<style scoped>
.widget-content{position:relative;isolation:isolate}.companion-background{position:absolute!important;inset:0;z-index:-1}.widget-content.image{overflow:hidden}
</style>
