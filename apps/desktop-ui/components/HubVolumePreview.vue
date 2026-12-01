<script setup lang="ts">
import {computed,onMounted,onScopeDispose,ref} from 'vue';
import type {ResolvedWidgetOptions} from '../../../shared/hub/options';
import {VolumeX} from '@lucide/vue';
const props=defineProps<{variant:string;options:ResolvedWidgetOptions;fontSize?:string;column?:boolean}>();
const host=ref<HTMLElement>(),bounds=ref({width:200,height:140});let observer:ResizeObserver|undefined;
onMounted(()=>{observer=new ResizeObserver(entries=>{const r=entries[0]?.contentRect;if(r)bounds.value={width:r.width,height:r.height};});if(host.value)observer.observe(host.value);});
onScopeDispose(()=>observer?.disconnect());
const vertical=computed(()=>props.column??(props.variant==='volume-column'&&bounds.value.height>=104||bounds.value.width<104||bounds.value.height>=160&&bounds.value.height>bounds.value.width*1.3));
const fill=computed(()=>Math.min(100,42/props.options.volumeLimit*100)+'%');
const keySize=computed(()=>Math.min(48,Math.max(0,((vertical.value?bounds.value.height:bounds.value.width)-8)/2)));
</script>
<template><div ref="host" class="volume-preview" :class="{vertical}" :style="{'--volume-text':14*(fontSize==='small'?.82:fontSize==='large'?1.18:1)+'px','--mute-size':keySize+'px','--level-fill':fill}"><div class="slider"><i/><strong v-if="options.volumeShowValue">42%</strong></div><div v-if="options.volumeShowMute" class="mute"><VolumeX/></div></div></template>
<style scoped>
.volume-preview{display:flex;align-items:center;gap:8px;flex:1;min-width:0;min-height:0;overflow:auto}.slider{height:64px;min-height:0;max-height:100%;min-width:0;flex:1;position:relative;border-radius:24px;background:var(--control-fill);overflow:hidden;order:1;display:flex;align-items:center;justify-content:center}.slider i{position:absolute;inset:0 auto 0 0;width:var(--level-fill);background:var(--widget-accent)}.slider strong{position:relative;font-size:var(--volume-text,14px);line-height:1.2;font-variant-numeric:tabular-nums;color:var(--custom-ink);font-weight:var(--font-weight,500)}.mute{display:flex;align-items:center;justify-content:center;width:var(--mute-size,48px);height:min(48px,100%);border-radius:var(--inner-radius);background:var(--control-fill);color:var(--widget-accent);flex:none}.mute svg{width:26px;height:26px}.vertical{flex-direction:column}.vertical .slider{width:min(100%,80px);height:auto;max-height:none;min-height:0;order:0;flex:1}.vertical .slider i{inset:auto 0 0;width:auto;height:var(--level-fill)}.vertical .mute{order:1;width:min(48px,100%);height:var(--mute-size,48px)}
</style>
