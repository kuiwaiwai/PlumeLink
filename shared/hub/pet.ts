export const petStates = ['idle','running-right','running-left','waving','jumping','failed','waiting','running','review'] as const;
export type PetState = typeof petStates[number];
export function petLookAngle(x:number,y:number,centerX:number,centerY:number){
 if(![x,y,centerX,centerY].every(Number.isFinite)||x===centerX&&y===centerY)return undefined;
 return Math.atan2(x-centerX,-(y-centerY));
}
export const petFrameCounts = [6,8,8,4,5,8,6,6,6] as const;
export const petStateLabels = ['待机','向右移动','向左移动','挥手','跳跃','失败','等待','工作','检查'] as const;

export function petSheetRows(width:number,height:number):9|11|null {
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<384||width>1536||width%192!==0)return null;
  const cell=width/8;
  if(height===cell*208/192*9)return 9;
  if(height===cell*208/192*11)return 11;
  return null;
}
export function petFrame(state:PetState,time:number,fps:number,look?:number) {
  if(look!==undefined&&state==='idle'){
    const direction=(Math.round(look/(Math.PI/8))%16+16)%16;
    return {row:9+Math.floor(direction/8),column:direction%8};
  }
  const row=Math.max(0,petStates.indexOf(state));
  return {row,column:Math.floor(Math.max(0,time)*fps)%petFrameCounts[row]};
}
export function petScene(time:number,moving:boolean) {
  if(!moving)return {state:'idle' as PetState,x:.5};
  const phase=(Math.max(0,time)%24);
  if(phase<6)return {state:'idle' as PetState,x:.15};
  if(phase<11)return {state:'running-right' as PetState,x:.15+(phase-6)/5*.7};
  if(phase<17)return {state:'idle' as PetState,x:.85};
  if(phase<22)return {state:'running-left' as PetState,x:.85-(phase-17)/5*.7};
  return {state:'idle' as PetState,x:.15};
}
export function petSize(width:number,height:number,scale:number){
  const h=Math.max(0,Math.min(height,width*208/192)*Math.max(.35,Math.min(1,scale/100)));
  return {width:h*192/208,height:h};
}
