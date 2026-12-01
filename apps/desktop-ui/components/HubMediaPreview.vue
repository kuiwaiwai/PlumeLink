<script setup lang="ts">
import {computed,onMounted,onScopeDispose,ref} from 'vue';
import {Play,SkipBack,SkipForward} from '@lucide/vue';
import {t} from '../../../shared/i18n';
import type {ResolvedWidgetOptions} from '../../../shared/hub/options';
import {mediaRegions,mediaInformation} from '../../../shared/hub/media-layout';
const props=defineProps<{options:ResolvedWidgetOptions}>();
const host=ref<HTMLElement>(),bounds=ref({width:200,height:180});let observer:ResizeObserver|undefined;
onMounted(()=>{observer=new ResizeObserver(entries=>{const box=entries[0]?.contentRect;if(box)bounds.value={width:box.width,height:box.height};});if(host.value)observer.observe(host.value);});
onScopeDispose(()=>observer?.disconnect());
const controls=computed(()=>props.options.mediaButtons==='play'?[{icon:Play,label:t('播放/暂停'),primary:true}]:[{icon:SkipBack,label:t('上一首'),primary:false},{icon:Play,label:t('播放/暂停'),primary:true},{icon:SkipForward,label:t('下一首'),primary:false}]);
const regions=computed(()=>mediaRegions(bounds.value.width,bounds.value.height,controls.value.length,props.options.controlLayout==='auto'&&bounds.value.width<180?'stack':props.options.controlLayout,props.options.variant==='media-focus'));
const info=computed(()=>mediaInformation(regions.value.info.width,regions.value.info.height,props.options.mediaArtwork,props.options.mediaArtist,props.options.mediaSource,props.options.mediaTimeline));
const rect=(value:{x:number;y:number;width:number;height:number})=>({left:value.x+'px',top:value.y+'px',width:value.width+'px',height:value.height+'px'});
const coverStyle=computed(()=>({left:info.value.stacked?(regions.value.info.width-info.value.cover)/2+'px':'0',top:info.value.stacked?'0':Math.max(0,(regions.value.info.height-(info.value.time?info.value.time+8:0)-info.value.cover)/2)+'px',width:info.value.cover+'px',height:info.value.cover+'px'}));
const caption=computed(()=>props.options.showControlLabels&&regions.value.keys.height/(regions.value.controls.mode==='row'?1:regions.value.controls.mode==='stack'?2:controls.value.length)>=64);
const titleStyle=computed(()=>{const space=info.value.copy.height-(info.value.artistVisible?20:0)-(info.value.sourceVisible?20:0),lines=space>=44?2:1,height=Math.min(space,lines===2?48:26);return {fontSize:Math.max(12,Math.min(props.options.valueFontSize||18,height/(1.3*lines),info.value.copy.width/Math.max(1,t('示例曲目').length/lines*.57)))+'px',WebkitLineClamp:lines,maxHeight:height+'px'};});
</script>
<template>
 <div ref="host" class="media-preview">
  <div v-if="regions.info.height" class="information" :style="rect(regions.info)">
   <div v-if="info.cover" class="cover" :style="coverStyle"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="72" cy="27" r="16"/><path d="M0 80 30 48 53 69 77 39 100 64V100H0Z"/></svg></div>
   <div class="copy" :style="rect(info.copy)"><strong :style="titleStyle">{{t('示例曲目')}}</strong><span v-if="info.artistVisible">{{t('示例作者')}}</span><small v-if="info.sourceVisible">{{t('播放器')}}</small></div>
   <div v-if="info.time" class="timeline"><div class="track"><i/></div><span>0:54</span><span>3:12</span></div>
  </div>
  <div class="control-viewport" :style="rect(regions.keys)"><div class="keys" :class="[regions.controls.mode,{single:controls.length===1}]" :style="{minWidth:regions.controls.width+'px',minHeight:regions.controls.height+'px'}"><div v-for="(key,index) in controls" :key="index" :class="{primary:key.primary}"><component :is="key.icon"/><span v-if="caption">{{key.label}}</span></div></div></div>
 </div>
</template>
<style scoped>
.media-preview{position:relative;flex:1;min-width:0;min-height:0}.information,.copy,.cover,.control-viewport{position:absolute;box-sizing:border-box}.information{overflow:hidden}.copy{display:flex;flex-direction:column;justify-content:center;overflow:hidden;text-align:start}.copy strong{font-weight:var(--font-weight);color:var(--custom-ink);line-height:1.3;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere}.copy span,.copy small{font-size:12px;line-height:20px;color:var(--custom-muted);white-space:nowrap;text-overflow:ellipsis;overflow:hidden}.copy small{font-size:11px;color:var(--widget-accent)}.cover{border-radius:min(18px,var(--inner-radius));background:linear-gradient(145deg,var(--badge-fill),var(--widget-accent));overflow:hidden}.cover svg{width:100%;height:100%;fill:var(--custom-ink);opacity:.32}.cover path{fill:var(--widget-accent);opacity:.7}.timeline{position:absolute;bottom:0;left:0;right:0;height:28px;display:flex;align-items:flex-end;justify-content:space-between;font-size:11px;color:var(--custom-muted);font-variant-numeric:tabular-nums}.track{position:absolute;left:0;right:0;top:0;height:3px;border-radius:2px;background:var(--control-fill);overflow:hidden}.track i{display:block;width:28%;height:100%;border-radius:inherit;background:var(--widget-accent)}.control-viewport{overflow:auto}.keys{width:100%;height:100%;display:flex;gap:4px;box-sizing:border-box}.keys>div{min-width:48px;min-height:48px;flex:1;display:flex;align-items:center;justify-content:center;gap:6px;flex-direction:column;border-radius:var(--inner-radius);background:var(--control-fill);color:var(--widget-accent);box-sizing:border-box;padding:6px 3px}.keys svg{width:26px;height:26px;flex:none}.keys span{font-size:11px;line-height:1.3;max-width:100%;overflow:hidden;color:var(--custom-ink)}.keys .primary{background:var(--widget-accent);color:var(--widget-on-accent)}.keys .primary span{color:inherit}.keys.stack{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr}.keys.stack .primary{grid-column:1/-1;grid-row:1;flex-direction:row}.keys.column{flex-direction:column}.keys.single{max-width:96px;margin:auto}.single>div{border-radius:999px}.pill .keys>div{border-radius:999px}.square .keys>div{border-radius:4px}
</style>
