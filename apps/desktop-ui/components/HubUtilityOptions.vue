<script setup lang="ts">
import {computed} from 'vue';
import {t,locale} from '../../../shared/i18n';
import type {HubWidget} from '../../../shared/hub/model';
import {widgetOptions,hubTimeZones,type WidgetOptions} from '../../../shared/hub/options';
import {clockZoneLabel} from '../../../shared/hub/presentation';
const props=defineProps<{widget:HubWidget}>();
const options=computed(()=>widgetOptions(props.widget));
function set<K extends keyof WidgetOptions>(key:K,value:WidgetOptions[K]){props.widget.options={...props.widget.options,[key]:value};}
</script>
<template><div class="utility-options">
 <label>{{t('时区')}}<select :aria-label="t('时区')" :value="options.timeZone" @change="set('timeZone',($event.target as HTMLSelectElement).value as WidgetOptions['timeZone'])"><option v-for="zone in hubTimeZones" :key="zone" :value="zone">{{clockZoneLabel(zone,locale)}}</option></select></label>
 <template v-if="widget.kind==='calendar'">
  <label v-for="[flag,label] in [['calendarMonday','周一作为每周开始'],['calendarAdjacent','显示相邻月份日期'],['calendarWeekends','突出周末']] as const" :key="flag" class="check"><input type="checkbox" :checked="options[flag]" @change="set(flag,($event.target as HTMLInputElement).checked)"/>{{t(label)}}</label>
 </template>
 <template v-else>
  <label>{{t('目标日期')}}<input type="date" min="1900-01-01" max="2199-12-31" :aria-label="t('目标日期')" :value="options.countdownDate" @input="set('countdownDate',($event.target as HTMLInputElement).value)"/></label>
  <label class="check"><input type="checkbox" :checked="options.countdownAnnual" @change="set('countdownAnnual',($event.target as HTMLInputElement).checked)"/>{{t('每年重复')}}</label>
  <label class="check"><input type="checkbox" :checked="options.countdownIncludeToday" @change="set('countdownIncludeToday',($event.target as HTMLInputElement).checked)"/>{{t('计入今天')}}</label>
  <p>{{t('使用组件名称作为事件名称；日期按所选时区计算。')}}</p>
 </template>
</div></template>
<style scoped>.utility-options{display:grid;gap:12px}label{display:grid;gap:6px;font-size:13px;min-width:0}.check{display:flex;align-items:center;gap:8px;min-height:30px}p{margin:0;font-size:12px;line-height:1.6;color:var(--muted)}</style>
