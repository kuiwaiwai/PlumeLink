import {expect,it,vi} from 'vitest';
import {imageFrame,inspectGif,hubImageLimits,validImageDimensions,imageByteLimit} from '../shared/hub/image';
import {defaultHub,newWidget,normalizeHub,parseHub} from '../shared/hub/model';
import {widgetOptionsSchema} from '../shared/hub/options-schema';
import {imageDimensions} from '../apps/desktop-ui/composables/useHubImages';
vi.mock('../apps/desktop-ui/bridge',()=>({invokeWithTimeout:vi.fn()}));
const gif=Uint8Array.from(Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==','base64'));
it('allows 3.5 MB only for a GIF header, keeping other images at 2.5 MB',()=>{
 expect(imageByteLimit(gif)).toBe(3670016);expect(imageByteLimit(new TextEncoder().encode('GIF87a'))).toBe(3670016);
 expect(imageByteLimit(new Uint8Array([137,80,78,71,13,10]))).toBe(2621440);expect(imageByteLimit(new TextEncoder().encode('GIFbad'))).toBe(2621440);
});
it('accepts the exact limits and rejects either dimension exceeding 1000',()=>{
 expect(hubImageLimits.bytes).toBe(2621440);expect(validImageDimensions(1000,1000)).toBe(true);expect(validImageDimensions(1,1000)).toBe(true);
 for(const [width,height]of [[1001,1000],[1000,1001],[2000,500],[0,1000],[999.5,1000]])expect(validImageDimensions(width,height)).toBe(false);
});
it('preserves normalized placement at every viewport scale and orientation',()=>{
 for(const fit of ['cover','contain'] as const)for(const zoom of [25,100,175,400])for(const [w,h]of [[240,480],[640,320],[500,500]]){
  const options={imageFit:fit,imageScale:zoom,imageX:24,imageY:-36};const original=imageFrame(w,h,800,600,options);
  for(const scale of [.25,.75,2,3]){const frame=imageFrame(w*scale,h*scale,800,600,options);for(const key of ['x','y','width','height'] as const)expect(frame[key]).toBeCloseTo(original[key]*scale,6);}
 }
 expect(imageFrame(200,100,100,100)).toEqual({x:0,y:-50,width:200,height:200});
 expect(imageFrame(200,100,100,100,{imageFit:'contain'})).toEqual({x:50,y:0,width:100,height:100});
 expect(imageFrame(0,100,100,100).width).toBe(0);
});
it('round trips images and companion backgrounds through independent plans',()=>{
 const document=defaultHub(),image=newWidget('image','Photo');image.options={...image.options,imageAsset:'a'.repeat(64),imageX:-60,imageY:80,imageScale:175,imageFit:'contain'};
 document.pages[0].widgets=[image];const normalized=normalizeHub(document,true)!;expect(normalized).not.toBeNull();expect(parseHub(JSON.stringify(normalized))).toEqual(normalized);expect(image.showLabel).toBe(false);
 expect(widgetOptionsSchema.safeParse({...image.options,imageScale:401}).success).toBe(false);
 expect(widgetOptionsSchema.safeParse({...image.options,imageX:-101}).success).toBe(false);
 expect(widgetOptionsSchema.safeParse({...image.options,imageAsset:'../path'}).success).toBe(false);
});
it('bounds GIF frames and logical canvas before decoding',()=>{
 expect(inspectGif(gif)).toEqual({width:1,height:1,frames:1});
 expect(()=>inspectGif(gif.slice(0,-1))).toThrow();
 const large=gif.slice();large[6]=255;large[7]=127;expect(()=>inspectGif(large)).toThrow();
 const frame=gif.slice(19,-1),long=new Uint8Array(19+frame.length*(hubImageLimits.gifFrames+1)+1);long.set(gif.subarray(0,19));for(let i=0;i<=hubImageLimits.gifFrames;i++)long.set(frame,19+i*frame.length);long[long.length-1]=59;expect(()=>inspectGif(long)).toThrow();
});
it('sniffs image dimensions instead of trusting a filename or MIME type',()=>{
 expect(imageDimensions(gif)).toMatchObject({width:1,height:1});
 const png=new Uint8Array(24);png.set([137,80,78,71]);const view=new DataView(png.buffer);view.setUint32(16,640);view.setUint32(20,480);expect(imageDimensions(png)).toEqual({width:640,height:480});
 expect(()=>imageDimensions(new TextEncoder().encode('<svg width="9999999"></svg>'))).toThrow();
});
