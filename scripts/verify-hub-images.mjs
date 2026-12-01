import {expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export async function verifyHubImages(page,output){
 await page.setViewportSize({width:1280,height:900});
 await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();
 const hub=page.locator('.hub-workspace'),props=hub.locator('.hub-properties'),dialog=page.getByRole('dialog');
 await hub.getByRole('button',{name:'从空白开始',exact:true}).click();
 async function add(kind,style){await hub.getByRole('button',{name:'添加组件',exact:true}).click();await dialog.getByRole('button',{name:kind,exact:true}).click();await dialog.getByRole('button',{name:'添加 '+style,exact:true}).click();}
 await add('图片','图片画框');
 const bytes=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=800;canvas.height=400;const ctx=canvas.getContext('2d');ctx.fillStyle='#ff4050';ctx.fillRect(0,0,400,400);ctx.fillStyle='#2080ff';ctx.fillRect(400,0,400,400);return canvas.toDataURL().split(',')[1];});
 const file={name:'sample.png',mimeType:'image/png',buffer:Buffer.from(bytes,'base64')};
 await props.getByLabel('选择图片',{exact:true}).setInputFiles(file);
 const live=hub.locator('.hub-preview-widget .widget-content.image .hub-image-preview img');
 await expect(live).toHaveCount(1);await expect.poll(()=>live.evaluate(el=>el.naturalWidth)).toBe(800);
 await props.getByLabel('选择图片',{exact:true}).setInputFiles({name:'too-large.png',mimeType:'image/png',buffer:Buffer.alloc(2621441)});await expect(props.getByRole('alert')).toContainText('2.5 MB');await expect.poll(()=>live.evaluate(el=>el.naturalWidth)).toBe(800);
 const boundary=Buffer.alloc(2621440);file.buffer.copy(boundary);await props.getByLabel('选择图片',{exact:true}).setInputFiles({name:'at-limit.png',mimeType:'image/png',buffer:boundary});await expect(props.locator('.image-options')).toHaveAttribute('aria-busy','false');await expect(props.getByRole('alert')).toHaveCount(0);
 for(const [width,height]of [[1001,1000],[1000,1001],[1000,1000]]){
  const data=await page.evaluate(([width,height])=>{const c=document.createElement('canvas');c.width=width;c.height=height;return c.toDataURL().split(',')[1];},[width,height]);
  await props.getByLabel('选择图片',{exact:true}).setInputFiles({name:'dimensions.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});await expect(props.locator('.image-options')).toHaveAttribute('aria-busy','false');
  if(width>1000||height>1000)await expect(props.getByRole('alert')).toContainText('1000');else{await expect(props.getByRole('alert')).toHaveCount(0);await expect.poll(()=>live.evaluate(el=>el.naturalWidth)).toBe(1000);}
 }
 await props.getByLabel('选择图片',{exact:true}).setInputFiles(file);await expect.poll(()=>live.evaluate(el=>el.naturalWidth)).toBe(800);
 for(const mime of ['image/jpeg','image/webp']){
  const data=await page.evaluate(mime=>{const c=document.createElement('canvas');c.width=160;c.height=80;const ctx=c.getContext('2d');ctx.fillStyle='#ff4050';ctx.fillRect(0,0,160,80);return c.toDataURL(mime).split(',')[1];},mime);
  let buffer=Buffer.from(data,'base64');
  if(mime==='image/jpeg'){
   const exif=Buffer.from('45786966000049492a0008000000010012010300010000000600000000000000','hex');
   buffer=Buffer.concat([buffer.subarray(0,2),Buffer.from([255,225,0,exif.length+2]),exif,buffer.subarray(2)]);
  }
  await props.getByLabel('选择图片',{exact:true}).setInputFiles({name:mime==='image/jpeg'?'rotated.jpg':'sample.webp',mimeType:mime,buffer});
  await expect(props.locator('.image-options')).toHaveAttribute('aria-busy','false');await expect(live).toHaveAttribute('src',/^data:image\/png;base64,/);await expect.poll(()=>live.evaluate(el=>el.naturalWidth)).toBe(mime==='image/jpeg'?80:160);
 }
 const bmp=Buffer.alloc(54+16*8*3);bmp.write('BM');bmp.writeUInt32LE(bmp.length,2);bmp.writeUInt32LE(54,10);bmp.writeUInt32LE(40,14);bmp.writeInt32LE(16,18);bmp.writeInt32LE(8,22);bmp.writeUInt16LE(1,26);bmp.writeUInt16LE(24,28);bmp.fill(200,54);
 await props.getByLabel('选择图片',{exact:true}).setInputFiles({name:'sample.bmp',mimeType:'image/bmp',buffer:bmp});await expect(props.locator('.image-options')).toHaveAttribute('aria-busy','false');await expect.poll(()=>live.evaluate(el=>el.naturalWidth)).toBe(16);
 await props.getByLabel('选择图片',{exact:true}).setInputFiles(file);await expect.poll(()=>live.evaluate(el=>el.naturalWidth)).toBe(800);
 const fit=props.getByLabel('图片显示',{exact:true});await fit.selectOption('contain');
 async function adjust(label,value){await props.getByRole('slider',{name:label,exact:true}).evaluate((input,value)=>{input.value=String(value);input.dispatchEvent(new Event('input',{bubbles:true}));},value);}
 await adjust('图片缩放',175);await adjust('水平位置',20);await adjust('垂直位置',-30);
 const geometry=await live.evaluate(el=>{const box=el.parentElement.getBoundingClientRect(),image=el.getBoundingClientRect();return {width:box.width,height:box.height,x:image.left-box.left,y:image.top-box.top,imageWidth:image.width,imageHeight:image.height};});
 const scale=Math.min(geometry.width/800,geometry.height/400)*1.75;
 assert(Math.abs(geometry.imageWidth-800*scale)<2);assert(Math.abs(geometry.x-((geometry.width-800*scale)/2+geometry.width*.2))<2);assert(Math.abs(geometry.y-((geometry.height-400*scale)/2-geometry.height*.3))<2);
 const stage=props.locator('.image-stage');await stage.scrollIntoViewIfNeeded();const stageBox=await stage.boundingBox();
 await page.mouse.move(stageBox.x+stageBox.width/2,stageBox.y+stageBox.height/2);await page.mouse.down();await page.mouse.move(stageBox.x+stageBox.width*.7,stageBox.y+stageBox.height*.4,{steps:5});await page.mouse.up();
 await expect(props.getByRole('slider',{name:'水平位置',exact:true})).toHaveValue('40');await expect(props.getByRole('slider',{name:'垂直位置',exact:true})).toHaveValue('-40');
 await hub.getByRole('button',{name:'保存并同步',exact:true}).click();
 const stored=await page.evaluate(()=>window.__hubLibrary.plans[0]);assert(stored.document.pages[0].widgets.some(w=>w.kind==='image'&&w.options.imageScale===175));
 await props.getByLabel('选择图片',{exact:true}).setInputFiles({name:'bad.png',mimeType:'image/png',buffer:Buffer.from('not an image')});
 await expect(props.getByRole('alert')).toBeVisible();await expect.poll(()=>live.evaluate(el=>el.naturalWidth)).toBe(800);
 await props.getByRole('button',{name:'重置图片位置',exact:true}).click();await expect(props.getByRole('slider',{name:'图片缩放',exact:true})).toHaveValue('100');
 await props.getByLabel('选择图片',{exact:true}).setInputFiles({name:'animated.gif',mimeType:'image/gif',buffer:Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==','base64')});
 await expect(live).toHaveAttribute('src',/^data:image\/gif;base64,/);
 const gifSource=Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==','base64'),largeGif=Buffer.alloc(3670016);gifSource.copy(largeGif);
 await props.getByLabel('选择图片',{exact:true}).setInputFiles({name:'at-gif-limit.gif',mimeType:'image/gif',buffer:largeGif});await expect(props.locator('.image-options')).toHaveAttribute('aria-busy','false');await expect(props.getByRole('alert')).toHaveCount(0);await expect.poll(()=>live.evaluate(el=>el.naturalWidth)).toBe(1);
 const tooLargeGif=Buffer.alloc(3670017);gifSource.copy(tooLargeGif);await props.getByLabel('选择图片',{exact:true}).setInputFiles({name:'above-gif-limit.gif',mimeType:'image/gif',buffer:tooLargeGif});await expect(props.getByRole('alert')).toContainText('3.5 MB');
 await add('桌面伙伴','自由伙伴');await props.getByLabel('选择背景图片',{exact:true}).setInputFiles(file);
 await expect(hub.locator('.widget-content.pet .companion-background img')).toHaveCount(1);
 await hub.getByRole('button',{name:'保存并同步',exact:true}).click();
 assert(await page.evaluate(()=>window.__hubLibrary.plans[0].document.pages[0].widgets.some(w=>w.kind==='pet'&&w.options.imageAsset)));
 await page.screenshot({path:join(output,'image-and-companion-background.png'),fullPage:true});
 await writeFile(join(output,'image-plan.json'),JSON.stringify(await page.evaluate(()=>window.__hubLibrary.plans[0].document),null,2));
 return ['2.5-MB-and-1000-pixel-boundaries','3.5-MB-GIF-boundary-with-static-limit-unchanged','png-jpeg-webp-bmp-import-and-exif-orientation','image-import-fit-zoom-offset-drag-save','failed-replacement-retains-existing-image','gif-original-preserved','companion-background-import-save'];
}
