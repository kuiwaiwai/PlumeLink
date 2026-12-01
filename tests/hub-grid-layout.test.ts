import {describe,it,expect} from 'vitest';
import {HUB_UNIT,fixedGrid,fixedWidget} from '../shared/hub/grid-layout';

describe('grid-aligned component spans',()=>{
 it('includes crossed gaps using the same square cell grid in every viewport',()=>{
  for(const [width,height] of [[336,520],[336,640],[720,320],[800,1100],[1100,800]])for(const [columns,rows] of [[4,8],[8,4]])for(const gap of [4,8,12]){
   const grid=fixedGrid(width,height,columns,rows,gap);
   expect(grid.width).toBeLessThanOrEqual(width);expect(grid.height).toBeLessThanOrEqual(height);
   expect(grid.scale*HUB_UNIT).toBeCloseTo(grid.cell);
   for(let w=1;w<=columns;w++)for(let h=1;h<=rows;h++){
    const box=fixedWidget(grid,w,h);
    expect(box.width).toBe(w*grid.step-grid.gap);expect(box.height).toBe(h*grid.step-grid.gap);
    expect((box.width+grid.gap)/w).toBe(grid.step);expect((box.height+grid.gap)/h).toBe(grid.step);
    expect(box.width).toBeLessThanOrEqual(grid.width);expect(box.height).toBeLessThanOrEqual(grid.height);
   }
   const small=fixedWidget(grid,2,2),large=fixedWidget(grid,3,4);
   expect(large.height).toBe(small.height*2+grid.gap);
   expect(fixedWidget(grid,columns,rows)).toEqual({width:grid.width,height:grid.height});
  }
 });
});
