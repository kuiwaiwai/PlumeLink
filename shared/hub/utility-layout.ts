export function calendarLayout(available:number,target=48,agenda=false){
 const height=Math.max(0,available),month=22,gap=8;
 const navigation=Math.min(Math.max(48,target),Math.max(0,height-month-gap*2));
 const hero=agenda&&height>=navigation+month+gap*2+84+48?40:0;
 return {month,gap,navigation,hero,grid:Math.max(0,height-month-navigation-gap*2-(hero?hero+gap:0))};
}
