import {expect,it} from 'vitest';
import {flowLayout} from '../shared/hub/flow-layout';
import {relocateWidgets,widgetSizes,type WidgetSize} from '../shared/hub/grid';
import {HUB_UNIT} from '../shared/hub/grid-layout';
const tile=(id:string,x:number,y:number,size:WidgetSize)=>({id,x,y,size});
function commonUnit(items:ReturnType<typeof tile>[],columns=4,gap=8){
 const layout=flowLayout(items,columns,gap);
 expect(layout.width).toBe(columns*HUB_UNIT+(columns-1)*gap);
 for(const item of items){const f=layout.frames[item.id],[w,h]=widgetSizes[item.size];expect((f.width+gap)/w).toBe(HUB_UNIT+gap);expect((f.height+gap)/h).toBe(HUB_UNIT+gap);}
 return layout;
}
it('compacts empty row bands using one scale without changing widget proportions',()=>{
 const items=[tile('media',0,0,'4x2'),tile('cpu',0,4,'2x2'),tile('ram',2,4,'1x2'),tile('volume',3,4,'1x2'),tile('actions',0,6,'2x2'),tile('apps',2,6,'2x2')];
 const {frames:f,height}=commonUnit(items);
 expect(f.cpu.y).toBeLessThan(4*108);expect(f.cpu.y).toBeGreaterThanOrEqual(f.media.y+f.media.height+8);
 expect(f.actions.y).toBeGreaterThanOrEqual(f.cpu.y+f.cpu.height+8);expect(height).toBeLessThan(824);
});
it('keeps a narrow slider and stacked keys on the same unit instead of stretching their columns',()=>{
 const {frames:f}=commonUnit([tile('vol',0,0,'1x2'),tile('a',1,0,'2x1'),tile('b',1,1,'2x1')]);
 expect(f.vol.height).toBe(208);expect(f.a.width).toBe(208);expect(f.b.y).toBeGreaterThanOrEqual(f.a.y+f.a.height+8);
 expect(commonUnit([tile('key',3,6,'1x1')]).frames.key.width).toBe(100);
});
it('keeps landscape width and height fitting independent of occupied columns and rows',()=>{
 const full=commonUnit([tile('media',2,0,'4x2'),tile('keys',6,0,'2x2'),tile('cpu',2,2,'2x2'),tile('ram',4,2,'1x2'),tile('vol',5,2,'1x2'),tile('apps',6,2,'2x2')],8);
 const sparse=commonUnit([tile('a',0,0,'1x1'),tile('b',0,3,'1x1')],8);
 expect(full.width).toBe(sparse.width);expect(full.fitHeight).toBe(sparse.fitHeight);expect(full.fitHeight).toBe(424);
});
it('preserves one cell scale and non-overlapping rectangles in interlocking and sparse layouts',()=>{
 const wheel=[tile('n',0,0,'3x1'),tile('e',3,0,'1x3'),tile('s',1,3,'3x1'),tile('w',0,1,'1x3'),tile('c',1,1,'2x2')];
 for(let mask=1;mask<32;mask++){
  const items=wheel.filter((_,i)=>mask&(1<<i)),{frames,width,height}=commonUnit(items,4,12);
  for(const item of items){const f=frames[item.id];expect(f.x).toBeGreaterThanOrEqual(0);expect(f.y).toBeGreaterThanOrEqual(0);expect(f.x+f.width).toBeLessThanOrEqual(width);expect(f.y+f.height).toBeLessThanOrEqual(height);
   for(const other of items.filter(o=>o.id!==item.id)){const b=frames[other.id];expect(f.x+f.width<=b.x||b.x+b.width<=f.x||f.y+f.height<=b.y||b.y+b.height<=f.y).toBe(true);}
  }
 }
});
it('does not enlarge memory, volume or media after any legal move in a mixed-size full board',()=>{
 const items=[tile('clock',0,0,'2x2'),tile('system',2,0,'2x2'),tile('media',0,2,'4x2'),tile('memory',2,4,'1x2'),tile('volume',3,4,'1x2'),tile('launcher',0,4,'2x2'),tile('pet',0,6,'4x2')];
 const before=commonUnit(items);let accepted=0;
 for(const item of items)for(let cell=0;cell<32;cell++){
  const placed=relocateWidgets(items,item.id,cell%4,Math.floor(cell/4),{columns:4,rows:8});if(!placed)continue;accepted++;
  const after=commonUnit(placed);expect(after.width).toBe(before.width);expect(after.fitHeight).toBe(before.fitHeight);
  for(const original of items){expect(after.frames[original.id].width).toBe(before.frames[original.id].width);expect(after.frames[original.id].height).toBe(before.frames[original.id].height);}
 }
 expect(accepted).toBeGreaterThan(40);
});

it('aligns a tall three-column card with two stacked cards and keeps every gutter equal',()=>{
 for(const gap of [4,8,12]){
  const items=[tile('system',0,0,'2x2'),tile('large',2,0,'3x4'),tile('cpu',5,0,'2x2'),tile('volume',7,0,'1x2'),tile('launcher',0,2,'2x2'),tile('keys',5,2,'2x2'),tile('memory',7,2,'1x2')];
  const {frames:f,width,height}=commonUnit(items,8,gap);
  expect(f.large.y).toBe(f.system.y);expect(f.large.y+f.large.height).toBe(f.launcher.y+f.launcher.height);
  expect(f.large.x-f.system.x-f.system.width).toBe(gap);expect(f.cpu.x-f.large.x-f.large.width).toBe(gap);
  expect(f.volume.x-f.cpu.x-f.cpu.width).toBe(gap);expect(f.launcher.y-f.system.y-f.system.height).toBe(gap);
  expect(f.memory.x+f.memory.width).toBe(width);expect(f.large.y+f.large.height).toBe(height);
 }
});
it('aligns full-board and eight-cell spans without additional inner margins',()=>{
 for(const [columns,rows] of [[4,8],[8,4]])for(const gap of [4,8,12]){
  const all=flowLayout([tile('full',0,0,`${columns}x${rows}` as WidgetSize)],columns,gap);
  expect(all.frames.full).toEqual({x:0,y:0,width:all.width,height:all.height});
 }
});
