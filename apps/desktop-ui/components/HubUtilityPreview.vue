<script setup lang="ts">
import {computed} from 'vue';
import {ArrowLeft as ChevronLeft,ArrowRight as ChevronRight} from '@lucide/vue';
import {t,locale} from '../../../shared/i18n';
import {widgetOptions} from '../../../shared/hub/options';
import {calendarReading,countdownReading,civilDate} from '../../../shared/hub/calendar';
import {calendarLayout} from '../../../shared/hub/utility-layout';
import {displayHubTitle} from '../../../shared/hub/labels';
import type {HubWidget} from '../../../shared/hub/model';
import {hubIcon} from '../hub-icons';
const props=defineProps<{widget:HubWidget;label:string;width:number;height:number;keyTarget?:number}>();
const now=Date.now(),options=computed(()=>widgetOptions(props.widget));
const calendar=computed(()=>calendarReading(now,locale.value,options.value.timeZone,options.value.calendarMonday));
const today=computed(()=>civilDate(now,options.value.timeZone));
const countdown=computed(()=>countdownReading(now,options.value.countdownDate,locale.value,options.value.timeZone,options.value.countdownAnnual,options.value.countdownIncludeToday,options.value.variant==='countdown-weeks'));
const side=computed(()=>Math.max(0,Math.min(props.width,props.height-((props.widget.showLabel||options.value.showIcon)?Math.max(16,(options.value.titleFontSize??12)*1.35)+8:0))));
const numberSize=computed(()=>Math.max(12,Math.min(options.value.valueFontSize??72,props.width/Math.max(1,countdown.value.value.length*.65+1),props.height*.38)));
const positions=[[1,0],[0,1],[1,1],[2,1],[1,2]];
const monthLayout=computed(()=>calendarLayout(props.height-((props.widget.showLabel||options.value.showIcon)?Math.max(16,(options.value.titleFontSize??12)*1.35)+8:0),props.keyTarget,options.value.variant==='calendar-agenda'));
</script>
<template><div class="utility" :class="[widget.kind,options.variant,{center:widget.align==='center'}]">
 <header v-if="widget.showLabel||options.showIcon"><component v-if="options.showIcon" :is="hubIcon(widget.icon)"/><span v-if="widget.showLabel">{{label}}</span></header>
 <template v-if="widget.kind==='calendar'">
  <div v-if="monthLayout.hero>0" class="today" :style="{height:monthLayout.hero+'px',flex:'none'}"><strong>{{today.day}}</strong><span>{{calendar.summary}}</span></div>
  <div class="month">{{calendar.month}}</div>
  <div class="month-grid"><span v-for="(day,i) in calendar.weekdays" :key="'week-'+i" class="weekday">{{day}}</span><span v-for="(day,i) in calendar.days" :key="i" :class="{adjacent:!day.current,today:day.today,weekend:day.current&&day.weekend&&options.calendarWeekends}" :style="{visibility:!day.current&&!options.calendarAdjacent?'hidden':undefined}">{{day.label}}</span></div>
  <div class="calendar-nav" :style="{height:monthLayout.navigation+'px'}" aria-hidden="true"><span><ChevronLeft/></span><span>{{t('今天')}}</span><span><ChevronRight/></span></div>
 </template>
 <template v-else-if="widget.kind==='countdown'">
  <div class="count-body"><span class="muted">{{t(countdown.past?'已过去':'距离目标日期')}}</span><div class="count-number"><strong :style="{fontSize:numberSize+'px'}">{{countdown.value}}</strong><span>{{countdown.unitLabel}}</span></div><span v-if="countdown.remainder" class="remainder">{{t('另有 {0} 天',countdown.remainder)}}</span><span class="target">{{countdown.target}}</span><span v-if="options.subtitle" class="subtitle">{{options.subtitle}}</span></div>
 </template>
 <template v-else><div class="direction-grid" :style="{width:side+'px',height:side+'px',flex:'none',marginBlock:'auto'}"><div v-for="(key,i) in options.actionKeys.slice(0,5)" :key="key.id" class="direction-key" :class="{confirm:i===2}" :style="{gridColumn:positions[i][0]+1,gridRow:positions[i][1]+1,borderRadius:options.buttonShape==='pill'?'50%':options.buttonShape==='square'?'4px':'14px'}"><component :is="hubIcon(key.icon)"/><span v-if="options.showKeyLabels">{{displayHubTitle(key.title)}}</span></div></div></template>
</div></template>
<style scoped>
.utility>header{box-sizing:border-box;padding-inline:var(--header-inset,0px)}
.center header,.center .count-number,.center .today{justify-content:center}.center .count-body{align-items:center}
.today strong{font-weight:var(--font-weight,500)}
.utility{display:flex;flex-direction:column;width:100%;height:100%;min-height:0;min-width:0;gap:8px;color:var(--custom-ink);overflow:hidden}header{display:flex;align-items:center;gap:6px;flex:none;min-width:0;font-size:var(--title-size,12px);line-height:1.35;color:var(--custom-muted)}header span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}header svg{width:16px;height:16px;flex:none;color:var(--widget-accent)}.month{font-size:16px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:none}.month-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));grid-template-rows:repeat(7,minmax(0,1fr));flex:1;min-height:0;gap:2px}.month-grid span{display:flex;align-items:center;justify-content:center;min-width:0;min-height:0;font-size:12px;border-radius:50%;font-variant-numeric:tabular-nums}.weekday{color:var(--custom-muted);font-size:10px!important}.adjacent{opacity:.35}.weekend{color:var(--widget-accent)}.month-grid .today{background:var(--widget-accent);color:var(--widget-on-accent)}.calendar-nav{height:40px;flex:none;display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px}.calendar-nav span{display:flex;align-items:center;justify-content:center;background:var(--control-fill);border-radius:12px;font-size:11px}.calendar-nav svg{width:20px;height:20px}.today{display:flex;align-items:center;gap:12px;min-height:0}.today strong{font-size:32px;line-height:1.1;color:var(--widget-accent)}.today span{font-size:11px;color:var(--custom-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.count-body{display:flex;flex:1;flex-direction:column;justify-content:center;align-items:inherit;gap:8px;min-height:0;overflow:hidden}.count-number{display:flex;align-items:baseline;gap:6px;min-width:0}.count-number strong{font-size:clamp(24px,calc(var(--number-size)*1.5),72px);line-height:1.05;letter-spacing:-.035em;font-weight:var(--font-weight,500);font-variant-numeric:tabular-nums}.count-number span,.muted,.remainder,.target,.subtitle{font-size:11px;color:var(--custom-muted)}.target,.subtitle{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.remainder{color:var(--widget-accent)}.direction-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(3,minmax(0,1fr));gap:6px;aspect-ratio:1;max-width:100%;max-height:100%;min-height:0;align-self:center;flex:1}.direction-key{display:flex;align-items:center;justify-content:center;flex-direction:column;gap:4px;min-width:0;min-height:0;background:var(--control-fill);padding:4px;overflow:hidden}.direction-key.confirm{background:var(--widget-accent);color:var(--widget-on-accent)}.direction-key svg{width:24px;height:24px;flex-shrink:1}.direction-key span{max-width:100%;font-size:10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
</style>
