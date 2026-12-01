import {expect,it} from 'vitest';
import {controlFrame,clockLayout,keyGridLayout,keyTarget,keyMinimumWidth,timerLayout} from '../shared/hub/content-layout';
import {mediaCopyLayout} from '../shared/hub/media-card-layout';
import cases from '../shared/hub/content-cases.json';
it.each(cases.controls)('reserves usable controls in $width × $height',c=>expect(controlFrame(c.width,c.height,c.padding,c.title,c.titleHeight,c.caption)).toEqual(c.expected));
it.each(cases.clocks)('fits $variant in $width × $height',c=>{const r=clockLayout(c.width,c.height,c.scale,c.variant,c.date);expect(r.stacked).toBe(c.expected.stacked);for(const key of ['world','date','number'] as const)expect(r[key]).toBeCloseTo(c.expected[key],4);});
it('never gives optional titles or captions space needed by a button',()=>{
 for(const w of [64,96,160,320])for(const h of [48,64,80,120,220])for(const title of [false,true]){
  const r=controlFrame(w,h,20,title,24,true);expect(r.height).toBeGreaterThanOrEqual(48);expect(r.width).toBeGreaterThanOrEqual(48);expect(r.inset*2+r.height+(r.header?r.header+5:0)+(r.footer?r.footer+4:0)).toBeCloseTo(h);
 }
});
it('keeps complete rows visible and all remaining keys reachable',()=>{
 for(const width of [64,96,102,160,320])for(const height of [48,64,92,108,180])for(const count of [1,3,4,6,8])for(const list of [true,false]){
  const r=keyGridLayout(width,height,count,list,true);expect(r.columns*48+(r.columns-1)*6).toBeLessThanOrEqual(width);expect(r.cellHeight).toBeGreaterThanOrEqual(48);
  const visible=Math.min(r.rows,Math.max(1,Math.floor((height+6)/54)));expect(visible*r.cellHeight+(visible-1)*6).toBeCloseTo(height);expect(r.scrollable).toBe(r.rows>visible);
 }
});
it('groups media metadata and preserves its vertical alignment at every text size',()=>{
 for(const height of [26,40,64,120,240])for(const maximum of [16,20,48,96])for(const scale of [1,1.15,1.3])for(const vertical of ['top','center','bottom']){
  const r=mediaCopyLayout(height,maximum,2,true,true,true,vertical,scale),used=r.source+r.title+r.artist+r.album;
  expect(r.title).toBeGreaterThan(0);expect(r.title).toBeLessThanOrEqual(maximum*2.4*scale);expect(r.top+used).toBeLessThanOrEqual(height+.0001);
  if(vertical==='top')expect(r.top).toBe(0);else expect(r.top*(vertical==='center'?2:1)+used).toBeCloseTo(height);
 }
 expect(mediaCopyLayout(200,20,2,true,true,true).title).toBe(48);
 expect(mediaCopyLayout(4,20,2,true,true,true).title).toBe(0);
});
it('keeps clock information inside both normal and full-screen allocations',()=>{
 for(const w of [96,160,320,640])for(const h of [64,80,120,240,400])for(const scale of [1,1.15,1.3])for(const variant of ['clock-stack','clock-world']){
  const r=clockLayout(w,h,scale,variant,true);expect(r.number+(r.beside?0:r.world)+r.date+(r.world&&!r.beside?8:0)+(r.date?6:0)).toBeCloseTo(h);expect(r.number).toBeGreaterThanOrEqual(32);
 }
});

it('fits action, launcher and checklist hit regions in device coordinates',()=>{
 for(const scale of [.4,.5,.72,.88,1,1.6])for(const height of [80,100,200,300])for(const list of [true,false]){
  const target=keyTarget(scale),minimum=keyMinimumWidth(400,6,list,true,target);
  const frame=controlFrame(400,height,16,true,18,true,minimum,target);
  const keys=keyGridLayout(frame.width,frame.height,6,list,true,target);
  expect(frame.height*scale).toBeGreaterThanOrEqual(Math.min(height*scale,48));
  expect(keys.cellHeight*scale).toBeGreaterThanOrEqual(Math.min(height*scale,48));
  expect((frame.width-6*(keys.columns-1))/keys.columns*scale).toBeGreaterThanOrEqual(48);
  expect(keys.cellHeight).toBeLessThanOrEqual(frame.height);
 }
});

it('reserves a full timer button and the countdown as the device viewport shrinks',()=>{
 for(const [w,h] of [[200,100],[100,200],[200,200],[400,200],[200,400]])for(const scale of [.55,.72,1,1.4]){
  const target=keyTarget(scale);
  const r=timerLayout(w,h,18,true,19,true,target);
  expect(r.copyWidth).toBeGreaterThan(0);expect(r.copyHeight).toBeGreaterThan(0);
  expect(r.controlsHeight).toBeGreaterThanOrEqual(target);
  expect((r.controlsWidth-6*(r.columns-1))/r.columns).toBeGreaterThanOrEqual(target);
  if(r.beside)expect(r.copyWidth+8+r.controlsWidth).toBeCloseTo(r.frame.width);
  else expect(r.copyHeight+8+r.controlsHeight).toBeCloseTo(r.frame.height);
 }
});
