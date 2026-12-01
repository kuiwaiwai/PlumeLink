export const HUB_UNIT=100;
export function gridSpan(cells:number,unit:number,gap:number){return cells*unit+Math.max(0,cells-1)*gap;}
export function fixedGrid(width:number,height:number,columns:number,rows:number,gap:number){
  const ratio=Math.min(width/(columns*HUB_UNIT+(columns-1)*gap),height/(rows*HUB_UNIT+(rows-1)*gap));
  let cell=Math.max(1,Math.floor(HUB_UNIT*ratio)),spacing=Math.max(0,Math.round(gap*cell/HUB_UNIT));
  while(cell>1&&(columns*cell+(columns-1)*spacing>width||rows*cell+(rows-1)*spacing>height)){cell--;spacing=Math.max(0,Math.round(gap*cell/HUB_UNIT));}
  const step=cell+spacing,boardWidth=columns*step-spacing,boardHeight=rows*step-spacing;
  return {cell,step,scale:cell/HUB_UNIT,width:boardWidth,height:boardHeight,left:Math.max(0,(width-boardWidth)/2),top:Math.max(0,(height-boardHeight)/2),gap:spacing};
}
export function fixedWidget(grid:ReturnType<typeof fixedGrid>,columns:number,rows:number){
  return {width:gridSpan(columns,grid.cell,grid.gap),height:gridSpan(rows,grid.cell,grid.gap)};
}
