import {tForLocale} from '../shared/i18n';
import {petStateLabels} from '../shared/hub/pet';
import { expect, it } from 'vitest';
import { petLookAngle, petSheetRows, petFrame, petFrameCounts, petStates, petScene, petSize } from '../shared/hub/pet';
import { newWidget, parseHub, defaultHub } from '../shared/hub/model';
import { widgetOptions } from '../shared/hub/options';
it('looks toward board targets outside the companion tile in all cardinal directions',()=>{
 const center={x:100,y:200};
 for(const [x,y,direction] of [[100,-200,0],[700,200,4],[100,900,8],[-400,200,12]]){
  const angle=petLookAngle(x,y,center.x,center.y)!;
  expect(petFrame('idle',0,8,angle)).toEqual({row:9+Math.floor(direction/8),column:direction%8});
 }
 expect(petLookAngle(100,200,100,200)).toBeUndefined();expect(petLookAngle(NaN,200,100,200)).toBeUndefined();
});

it('recognizes full and reduced v1/v2 sheets without accepting distorted images',()=>{
 for(const width of [384,768,1536]){
  expect(petSheetRows(width,width/1536*1872)).toBe(9);
  expect(petSheetRows(width,width/1536*2288)).toBe(11);
 }
 for(const [w,h] of [[0,0],[192,208],[1536,2287],[4096,4096],[1537,2288]])expect(petSheetRows(w,h)).toBeNull();
});
it('uses only occupied animation cells and all 16 clockwise look directions',()=>{
 for(const [row,state] of petStates.entries()){
  for(let frame=0;frame<64;frame++){
   const actual=petFrame(state,frame/8,8);
   expect(actual).toEqual({row,column:frame%petFrameCounts[row]});
  }
 }
 for(let direction=0;direction<16;direction++)expect(petFrame('idle',0,8,direction*Math.PI/8)).toEqual({row:9+Math.floor(direction/8),column:direction%8});
 expect(petFrame('running',0,8,Math.PI)).toEqual({row:7,column:0});
});
it('keeps every orientation and component size inside its viewport',()=>{
 for(const [w,h] of [[0,0],[48,52],[80,320],[720,160],[1024,2048]]){
  for(const scale of [35,75,100]){
   const size=petSize(w,h,scale);
   expect(size.width).toBeLessThanOrEqual(w+.001);
   expect(size.height).toBeLessThanOrEqual(h+.001);
   if(size.height>0)expect(size.width/size.height).toBeCloseTo(192/208);
  }
 }
 for(let time=0;time<100;time+=.05){const scene=petScene(time,true);expect(scene.x).toBeGreaterThanOrEqual(0);expect(scene.x).toBeLessThanOrEqual(1);}
 expect(petScene(10,false)).toEqual({state:'idle',x:.5});
});
it('round trips pet settings in a saved version-eight document',()=>{
 const widget=newWidget('pet','Companion','pet-companion'),document=defaultHub();
 document.pages[0].widgets=[widget];document.pages[0].portrait=[{id:widget.id,size:'2x2',x:0,y:0}];document.pages[0].landscape=[{id:widget.id,size:'2x2',x:0,y:0}];
 widget.options={...widget.options,petState:'review',petScale:90,petFollow:true,petFps:12};
 const parsed=parseHub(JSON.stringify(document));
 expect(parsed?.pages[0].widgets[0].options).toMatchObject({petState:'review',petScale:90});
 expect(widgetOptions(widget).petWander).toBe(true);
 widget.options.petSheet='https://example.com/tracking.png';
 expect(parseHub(JSON.stringify(document))).toBeNull();
});

it('translates every pet state without losing its editor in another language',()=>{
 for(const language of ['zh-CN','zh-TW','en'])for(const label of petStateLabels)expect(tForLocale(label,language)).toBeTruthy();
 expect(tForLocale('未收录的提示' as Parameters<typeof tForLocale>[0],'en')).toBe('未收录的提示');
});
