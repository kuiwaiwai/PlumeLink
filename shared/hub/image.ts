export const hubImageLimits = {bytes:5*1024*1024/2,gifBytes:7*1024*1024/2,side:1000,pixels:1000000,gifSide:1000,gifPixels:1000000,gifFrames:600,gifWork:512*1024*1024} as const;
export function isGifImage(bytes:Uint8Array){return bytes.length>=6&&['GIF87a','GIF89a'].includes(String.fromCharCode(...bytes.subarray(0,6)));}
export function imageByteLimit(bytes:Uint8Array){return isGifImage(bytes)?hubImageLimits.gifBytes:hubImageLimits.bytes;}
export function validImageDimensions(width:number,height:number){return [width,height].every(n=>Number.isInteger(n)&&n>0&&n<=hubImageLimits.side);}
export type ImagePlacement={imageFit?:'cover'|'contain';imageScale?:number;imageX?:number;imageY?:number};
export function imageFrame(width:number,height:number,imageWidth:number,imageHeight:number,options:ImagePlacement={}){
 if(![width,height,imageWidth,imageHeight].every(n=>Number.isFinite(n)&&n>0))return {x:0,y:0,width:0,height:0};
 const bounded=(n:number|undefined,fallback:number,min:number,max:number)=>Number.isFinite(n)?Math.max(min,Math.min(max,n!)):fallback;
 const fit=options.imageFit==='contain'?Math.min:Math.max;
 const scale=fit(width/imageWidth,height/imageHeight)*bounded(options.imageScale,100,25,400)/100;
 const w=imageWidth*scale,h=imageHeight*scale;
 return {x:(width-w)/2+width*bounded(options.imageX,0,-100,100)/100,y:(height-h)/2+height*bounded(options.imageY,0,-100,100)/100,width:w,height:h};
}
export function inspectGif(bytes:Uint8Array){
 if(bytes.length<14||!['GIF87a','GIF89a'].includes(String.fromCharCode(...bytes.subarray(0,6))))throw Error('图片无法读取，请重新选择。');
 const u16=(p:number)=>bytes[p]|bytes[p+1]<<8,width=u16(6),height=u16(8);
 if(!width||!height||width>hubImageLimits.gifSide||height>hubImageLimits.gifSide||width*height>hubImageLimits.gifPixels)throw Error('GIF 宽度和高度均不能超过 1000 像素。');
 let p=13+(bytes[10]&128?3*(1<<((bytes[10]&7)+1)):0),frames=0,work=0;
 const skip=()=>{while(p<bytes.length){const count=bytes[p++];if(!count)return;p+=count;}throw Error('图片无法读取，请重新选择。');};
 while(p<bytes.length){
  const tag=bytes[p++];
  if(tag===59&&frames)return {width,height,frames};
  if(tag===33){p++;skip();}
  else if(tag===44){
   if(p+9>=bytes.length)break;
   const x=u16(p),y=u16(p+2),w=u16(p+4),h=u16(p+6),flags=bytes[p+8];p+=9;
   if(!w||!h||x+w>width||y+h>height)break;
   frames++;work+=width*height;
   if(frames>hubImageLimits.gifFrames||work>hubImageLimits.gifWork)throw Error('GIF 动画过长或过大，请减少帧数或分辨率。');
   if(flags&128)p+=3*(1<<((flags&7)+1));p++;skip();
  }else break;
 }
 throw Error('图片无法读取，请重新选择。');
}
