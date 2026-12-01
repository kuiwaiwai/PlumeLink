<script setup lang="ts">
import {computed,onMounted,onScopeDispose,ref,watch} from 'vue';
import {Image as ImageIcon} from '@lucide/vue';
import type {HubWidget} from '../../../shared/hub/model';
import {imageFrame} from '../../../shared/hub/image';
import {widgetOptions} from '../../../shared/hub/options';
import {displayHubTitle} from '../../../shared/hub/labels';
import {t} from '../../../shared/i18n';
import {readHubImage} from '../composables/useHubImages';
const props=defineProps<{widget:HubWidget;interactive?:boolean;hideLabel?:boolean}>();
const host=ref<HTMLElement>(),source=ref(''),failed=ref(false),dimensions=ref({width:0,height:0}),size=ref({width:0,height:0});
const options=computed(()=>widgetOptions(props.widget));let revision=0,observer:ResizeObserver|undefined;
const frame=computed(()=>imageFrame(size.value.width,size.value.height,dimensions.value.width,dimensions.value.height,options.value));
const style=computed(()=>({left:frame.value.x+'px',top:frame.value.y+'px',width:frame.value.width+'px',height:frame.value.height+'px'}));
watch(()=>options.value.imageAsset,async id=>{const mark=++revision;source.value='';failed.value=false;dimensions.value={width:0,height:0};if(!id)return;try{const value=await readHubImage(id);if(mark===revision)source.value=value;}catch{if(mark===revision)failed.value=true;}},{immediate:true});
function loaded(event:Event){const image=event.target as HTMLImageElement;dimensions.value={width:image.naturalWidth,height:image.naturalHeight};}
let pointer:number|undefined,startX=0,startY=0,x=0,y=0;
function down(event:PointerEvent){if(!props.interactive||!source.value||event.button!==0)return;event.preventDefault();pointer=event.pointerId;startX=event.clientX;startY=event.clientY;x=options.value.imageX;y=options.value.imageY;host.value?.setPointerCapture(pointer);}
function move(event:PointerEvent){if(pointer!==event.pointerId||!host.value)return;const bounds=host.value.getBoundingClientRect();if(!bounds.width||!bounds.height)return;props.widget.options={...props.widget.options,imageX:Math.round(Math.max(-100,Math.min(100,x+(event.clientX-startX)/bounds.width*100))),imageY:Math.round(Math.max(-100,Math.min(100,y+(event.clientY-startY)/bounds.height*100)))};}
function release(){pointer=undefined;}
watch(()=>props.widget.id,release);
onMounted(()=>{observer=new ResizeObserver(([entry])=>size.value={width:entry.contentRect.width,height:entry.contentRect.height});if(host.value)observer.observe(host.value);});
onScopeDispose(()=>{revision++;observer?.disconnect();});
</script>
<template>
 <div ref="host" class="hub-image-preview" :class="{interactive}" @pointerdown="down" @pointermove="move" @pointerup="release" @pointercancel="release" @lostpointercapture="release">
  <img v-if="source" :src="source" :style="style" alt="" draggable="false" @load="loaded" @error="failed=true"/>
  <div v-if="!source||failed" class="image-placeholder"><ImageIcon aria-hidden="true"/><span>{{t(failed?'图片无法读取，请重新选择。':'选择图片后即可预览')}}</span></div>
  <span v-if="widget.kind==='image'&&widget.showLabel&&!hideLabel" class="image-label" :style="{textAlign:widget.align==='center'?'center':'start'}">{{displayHubTitle(widget.title)}}</span>
 </div>
</template>
<style scoped>
.hub-image-preview{position:relative;width:100%;height:100%;min-height:0;min-width:0;overflow:hidden;flex:1}.hub-image-preview img{position:absolute;max-width:none;max-height:none;pointer-events:none;user-select:none}.interactive{touch-action:none;cursor:grab}.interactive:active{cursor:grabbing}.image-placeholder{position:absolute;inset:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;color:var(--custom-muted,var(--muted));font-size:12px;text-align:center}.image-placeholder svg{width:24px;height:24px}.image-label{position:absolute;left:12px;right:12px;top:12px;padding:4px 7px;border-radius:6px;font-size:var(--title-size,12px);line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--custom-ink,var(--text));background:color-mix(in srgb,var(--widget-background,var(--surface-solid)) 85%,transparent)}
</style>
