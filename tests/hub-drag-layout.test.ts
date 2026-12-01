import {expect,it} from 'vitest';
import {flowLayout} from '../shared/hub/flow-layout';
import {compactDropCell} from '../apps/desktop-ui/hub-drag-layout';
import type {Cell} from '../shared/hub/grid';
const widgets:Cell[]=[{id:'a',x:0,y:0,size:'2x2'},{id:'b',x:2,y:0,size:'2x2'},{id:'c',x:0,y:6,size:'2x2'}];
it('maps compact cards back to their own cells without jumping across collapsed empty rows',()=>{
 const {frames}=flowLayout(widgets,4,8);
 for(const widget of widgets){const f=frames[widget.id];for(const anchor of [{x:.2,y:.3},{x:.5,y:.5},{x:.85,y:.8}])
  expect(compactDropCell(widgets,frames,{x:f.x+f.width*anchor.x,y:f.y+f.height*anchor.y},widget.size,anchor,4,8,8)).toEqual({x:widget.x,y:widget.y});}
 const f=frames.c;
 expect(compactDropCell(widgets,frames,{x:f.x+f.width/2,y:f.y+f.height/2},'2x2',{x:.5,y:.5},4,8,8)).toEqual({x:0,y:6});
});
it('preserves the anchor and bounds over sparse landscape layouts and outside the last occupied band',()=>{
 const items=widgets.map((w,i)=>({...w,x:i*2,y:0})),{frames}=flowLayout(items,8,12);
 expect(compactDropCell(items,frames,{x:frames.b.x+frames.b.width*.8,y:frames.b.height*.25},'2x2',{x:.8,y:.25},8,4,12)).toEqual({x:2,y:0});
 expect(compactDropCell(items,frames,{x:9999,y:9999},'2x2',{x:.5,y:.5},8,4,12)).toEqual({x:6,y:2});
 expect(compactDropCell([],{}, {x:0,y:0},'2x2',{x:.5,y:.5},4,8,8)).toBeNull();
});

it('keeps every anchor stable across large spans with nonzero gutters',()=>{
 for(const gap of [4,8,12])for(const size of ['3x4','4x4','8x4'] as const){
  const items:Cell[]=[{id:'large',size,x:0,y:0}],{frames}=flowLayout(items,8,gap),f=frames.large;
  for(const anchor of [{x:.02,y:.02},{x:.9,y:.2},{x:.2,y:.9},{x:.98,y:.98}]){
   const point={x:f.x+f.width*anchor.x,y:f.y+f.height*anchor.y};
   expect(compactDropCell(items,frames,point,size,anchor,8,4,gap)).toEqual({x:0,y:0});
   if(size!=='8x4')expect(compactDropCell(items,frames,{x:point.x+100+gap,y:point.y},size,anchor,8,4,gap)).toEqual({x:1,y:0});
  }
 }
});
