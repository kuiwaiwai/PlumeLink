<script setup lang="ts">
import { onMounted, onScopeDispose, ref, watch, computed } from 'vue';
import { t } from '../../../shared/i18n';
import { readPetAsset } from '../composables/usePetLibrary';
import { widgetOptions } from '../../../shared/hub/options';
import {displayHubTitle} from '../../../shared/hub/labels';
import {hubIcon} from '../hub-icons';
import type { HubWidget } from '../../../shared/hub/model';
import { petLookAngle, petFrame, petScene, petSheetRows, petSize, petFrameCounts, petStates, type PetState } from '../../../shared/hub/pet';
const props=defineProps<{widget:HubWidget;interactive?:boolean}>();
const options=computed(()=>widgetOptions(props.widget));
const canvas=ref<HTMLCanvasElement>();
const ready=ref(false),failed=ref(false);
const configured=computed(()=>!!(options.value.petAsset||options.value.petSheet));
let image:HTMLImageElement|undefined,rows=0,animation=0,visible=false,observer:IntersectionObserver|undefined,resize:ResizeObserver|undefined;
let pose:PetState|undefined,poseUntil=0,poseStart=0,look:number|undefined,drag:number|undefined,startX=0,moved=false,anchor=.5;
let reactionTimer:ReturnType<typeof setTimeout>|undefined;
let restUntil=0,lastFrame=0,position=.5,positionY=1,anchorY=1,initialized=false;
let reduced:MediaQueryList|undefined;
let board:HTMLElement|null=null;
function lookAt(clientX:number,clientY:number){
 const el=canvas.value;
 if(!el||!visible||document.hidden||!ready.value||rows!==11||!options.value.petFollow||drag!==undefined)return;
 const bounds=el.getBoundingClientRect(),size=petSize(bounds.width,bounds.height,options.value.petScale);
 const angle=petLookAngle(clientX,clientY,bounds.left+position*(bounds.width-size.width)+size.width/2,bounds.top+positionY*(bounds.height-size.height)+size.height/2);
 if(angle===undefined)return;
 look=angle;pose='idle';poseStart=performance.now();poseUntil=poseStart+1000;restUntil=Math.max(restUntil,poseUntil);anchor=position;anchorY=positionY;
 clearTimeout(reactionTimer);reactionTimer=setTimeout(schedule,1000);schedule();
}
function boardPointer(event:PointerEvent){
 if(!event.isPrimary||event.button!==0||canvas.value?.closest('.hub-preview-widget')?.contains(event.target as Node))return;
 lookAt(event.clientX,event.clientY);
}
function schedule(){cancelAnimationFrame(animation);if(visible&&!document.hidden){draw(performance.now());}}
function draw(now:number){
 const el=canvas.value,ctx=el?.getContext('2d');
 if(!el||!ctx||!image||!ready.value)return;
 const bounds=el.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);
 if(!bounds.width||!bounds.height)return;
 if(el.width!==Math.round(bounds.width*dpr)||el.height!==Math.round(bounds.height*dpr)){el.width=Math.round(bounds.width*dpr);el.height=Math.round(bounds.height*dpr);}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,bounds.width,bounds.height);
 ctx.imageSmoothingEnabled=!options.value.petPixelated;
 const moving=options.value.petMotion&&!reduced?.matches;
 const scene=petScene(now/1000,moving&&options.value.petWander);
 const state=pose&&now<poseUntil?pose:options.value.petState==='auto'?scene.state:options.value.petState;
 const frame=petFrame(state,moving?(pose&&now<poseUntil?now-poseStart:now)/1000:0,options.value.petFps,rows===11&&options.value.petFollow&&now<poseUntil?look:undefined);
 const size=petSize(bounds.width,bounds.height,options.value.petScale);
 if(!initialized){position=scene.x;initialized=true;}
 if(drag!==undefined||now<restUntil){position=anchor;positionY=anchorY;}
 else if(moving){const step=Math.min(.1,Math.max(0,now-lastFrame)/1000*.25);if(state===scene.state)position+=Math.max(-step,Math.min(step,scene.x-position));positionY+=Math.min(step,1-positionY);}
 lastFrame=now;
 const x=position*(bounds.width-size.width);
 const y=positionY*(bounds.height-size.height);
 ctx.drawImage(image,frame.column*image.width/8,frame.row*image.height/rows,image.width/8,image.height/rows,x,y,size.width,size.height);
 if(visible&&!document.hidden&&moving)animation=requestAnimationFrame(draw);
}
let loadingRevision=0;
async function load(){
 const revision=++loadingRevision;
 if(image){image.onload=null;image.onerror=null;}
 ready.value=false;failed.value=false;image=undefined;cancelAnimationFrame(animation);
 const el=canvas.value,ctx=el?.getContext('2d');
 if(el&&ctx){ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,el.width,el.height);ctx.restore();}
 let source=options.value.petSheet;
 try{if(options.value.petAsset)source=await readPetAsset(options.value.petAsset);}catch{if(revision===loadingRevision)failed.value=true;return;}
 if(revision!==loadingRevision)return;
 if(!source){image=undefined;cancelAnimationFrame(animation);return;}
 const next=new Image();image=next;
 next.onload=()=>{if(image!==next||revision!==loadingRevision)return;rows=petSheetRows(next.width,next.height)||0;ready.value=rows>0;failed.value=!ready.value;schedule();};
 next.onerror=()=>{if(image===next&&revision===loadingRevision){failed.value=true;ready.value=false;}};
 next.src=source;
}
function react(){
 if(!props.interactive)return;
 pose=options.value.petInteraction==='random'?Math.random()<.5?'waving':'jumping':options.value.petInteraction;
 poseStart=performance.now();poseUntil=poseStart+petFrameCounts[petStates.indexOf(pose)]/options.value.petFps*1000*(pose==='waving'?2:1);look=undefined;clearTimeout(reactionTimer);reactionTimer=setTimeout(schedule,poseUntil-poseStart);schedule();
}
function pointer(event:PointerEvent){
 if(!props.interactive||!ready.value)return;
 if(event.type==='pointerdown'){drag=event.pointerId;anchor=position;anchorY=positionY;startX=event.clientX;moved=false;canvas.value?.setPointerCapture(drag);}
 const el=canvas.value;if(!el)return;
 const bounds=el.getBoundingClientRect();
 const size=petSize(bounds.width,bounds.height,options.value.petScale);
 const x=event.clientX-bounds.left,y=event.clientY-bounds.top;
 if(drag===event.pointerId&&event.type==='pointermove'){
  moved ||= Math.abs(event.clientX-startX)>6;
  anchor=Math.max(0,Math.min(1,(x-size.width/2)/Math.max(1,bounds.width-size.width)));
  anchorY=Math.max(0,Math.min(1,(y-size.height/2)/Math.max(1,bounds.height-size.height)));
  const nextPose=event.movementX<0?'running-left':'running-right',now=performance.now();
  if(pose!==nextPose||now>=poseUntil)poseStart=now;
  pose=nextPose;poseUntil=now+500;
 }else if(drag===undefined&&options.value.petFollow){
  lookAt(event.clientX,event.clientY);
 }
 schedule();
}
function release(event:PointerEvent){
 if(drag!==event.pointerId)return;
 if(canvas.value?.hasPointerCapture(drag))canvas.value.releasePointerCapture(drag);
 drag=undefined;restUntil=performance.now()+5000;if(!moved&&event.type==='pointerup')react();else{pose=undefined;look=undefined;schedule();}
}
onMounted(()=>{
 board=canvas.value?.closest<HTMLElement>('.hub-canvas')??null;board?.addEventListener('pointerdown',boardPointer,true);
 reduced=matchMedia('(prefers-reduced-motion: reduce)');
 reduced.addEventListener('change',schedule);document.addEventListener('visibilitychange',schedule);
 observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;schedule();});observer.observe(canvas.value!);
 resize=new ResizeObserver(schedule);resize.observe(canvas.value!);load();
});
watch([()=>options.value.petAsset,()=>options.value.petSheet],()=>void load());
watch(options,()=>{if(failed.value&&configured.value)void load();else schedule();});
onScopeDispose(()=>{loadingRevision++;board?.removeEventListener('pointerdown',boardPointer,true);clearTimeout(reactionTimer);cancelAnimationFrame(animation);observer?.disconnect();resize?.disconnect();document.removeEventListener('visibilitychange',schedule);reduced?.removeEventListener('change',schedule);if(image){image.onload=null;image.onerror=null;}});
</script>
<template>
 <div class="pet-preview" :class="{center:widget.align==='center'}" :aria-busy="configured&&!ready&&!failed">
  <div v-if="widget.showLabel||options.showIcon" class="pet-name"><component v-if="options.showIcon" :is="hubIcon(widget.icon)"/><span v-if="widget.showLabel">{{displayHubTitle(widget.title)}}</span></div>
  <canvas ref="canvas" :class="{interactive}" :role="interactive?'button':'img'" :tabindex="interactive?0:undefined" :aria-label="displayHubTitle(widget.title)" @pointerdown="pointer" @pointermove="pointer" @pointerup="release" @pointercancel="release" @lostpointercapture="release" @keydown.enter.prevent="react" @keydown.space.prevent="react"/>
  <p v-if="failed||!configured">{{t(failed?'伙伴动画无法读取，请重新导入。':'导入伙伴动画图后即可预览')}}</p>
 </div>
</template>
<style scoped>
.pet-name{box-sizing:border-box;padding-inline:var(--header-inset,0px)}
.pet-preview.center .pet-name{justify-content:center}
.pet-preview{position:relative;display:flex;flex:1;flex-direction:column;min-width:0;min-height:0;width:100%;height:100%;overflow:hidden}
.pet-name{display:flex;align-items:center;gap:6px;min-width:0;justify-content:inherit;font-size:var(--title-size,12px);line-height:1.4;overflow:hidden;color:var(--custom-muted,var(--muted));flex:none}.pet-name span{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.pet-name svg{width:16px;height:16px;flex:none;color:var(--widget-accent)}
canvas{display:block;flex:1;width:100%;height:0;min-height:0}
canvas.interactive{touch-action:none;cursor:grab}canvas.interactive:active{cursor:grabbing}
p{position:absolute;inset:20px 6px;display:grid;place-items:center;text-align:center;font-size:12px;line-height:1.6;color:var(--custom-muted,var(--muted));pointer-events:none}
</style>
