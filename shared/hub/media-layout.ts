import {controlMetrics} from './layout';
export function mediaRegions(width:number,height:number,count:number,layout:string,focus=false){
 const controls=controlMetrics(width,height,count,0,layout);
 const gap=8;
 const side=controls.fits&&controls.mode==='row'&&height<=128&&width>=controls.width+104+gap;
 const controlHeight=side?Math.min(height,64):Math.min(height,Math.max(controls.height,focus?64:controls.mode==='row'?56:controls.height));
 const infoHeight=height-controlHeight-gap;
 const info=side?{x:0,y:0,width:width-controls.width-gap,height}:infoHeight>=36?{x:0,y:0,width,height:infoHeight}:{x:0,y:0,width:0,height:0};
 return {controls,side,info,keys:side?{x:width-controls.width,y:(height-controlHeight)/2,width:controls.width,height:controlHeight}:{x:0,y:info.height?height-controlHeight:(height-controlHeight)/2,width,height:controlHeight}};
}
export function mediaInformation(width:number,height:number,artwork:boolean,artist:boolean,source:boolean,timeline:boolean){
 const time=timeline&&height>=92?28:0,available=Math.max(0,height-(time?time+8:0));
 const cover=artwork&&width>=176&&available>=64?Math.min(128,available,Math.floor(width*.35)):artwork&&width>=72&&available>=156?Math.min(112,width,available-60):0;
 const stacked=cover>0&&width<176;
 const copy={x:cover&&!stacked?cover+12:0,y:stacked?cover+8:0,width:cover&&!stacked?width-cover-12:width,height:Math.max(0,available-(stacked?cover+8:0))};
 const artistVisible=artist&&copy.height>=44,sourceVisible=source&&copy.height>=(artistVisible?68:44);
 return {time,cover,stacked,copy,artistVisible,sourceVisible};
}
