import { expect } from '@playwright/test';
import { writeFile,readFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
export async function verifyHubPet(page,output){
 const checks=[];
 await page.setViewportSize({width:1400,height:1024});
 const navigation=page.locator('.desktop-sidebar');
 await navigation.getByRole('button',{name:'HuB',exact:true}).click();
 const hub=page.locator('.hub-workspace'),props=hub.locator('.hub-properties'),dialog=page.getByRole('dialog');
 await hub.getByRole('button',{name:'从空白开始',exact:true}).click();
 await hub.getByRole('button',{name:'添加组件',exact:true}).click();
 await dialog.getByRole('button',{name:'桌面伙伴',exact:true}).click();
 await dialog.getByRole('button',{name:'添加 自由伙伴',exact:true}).click();
 const input=props.getByLabel('导入伙伴动画图',{exact:true});
 await expect(props.locator('.pet-sandbox p')).toHaveText('导入伙伴动画图后即可预览');
 const bytes=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=1144;
  const context=canvas.getContext('2d'),counts=[6,8,8,4,5,8,6,6,6,8,8];
  for(let row=0;row<11;row++)for(let column=0;column<counts[row];column++){
   context.fillStyle='hsl('+(row*29+column*15)+',70%,50%)';
   context.fillRect(column*96+16,row*104+10,64,84);
   context.fillStyle='black';context.fillRect(column*96+24+column*3,row*104+30,8,8);
  }
  return canvas.toDataURL('image/png').split(',')[1];
 });
 const buffer=Buffer.from(bytes,'base64');
 await writeFile(join(output,'pet-test-atlas.png'),buffer);
 await page.evaluate(()=>window.__failPetRead=true);
 await input.setInputFiles({name:'test-atlas.png',mimeType:'image/png',buffer});
 await expect(props.locator('.pet-sandbox p')).toHaveText('伙伴动画无法读取，请重新导入。');
 await page.evaluate(()=>window.__failPetRead=false);
 await input.setInputFiles({name:'test-atlas.png',mimeType:'image/png',buffer});
 await expect(props.locator('.pet-sandbox p')).toHaveCount(0);
 const live=props.locator('.pet-sandbox canvas');
 await expect.poll(()=>live.evaluate(el=>el.width)).toBeGreaterThan(0);
 const first=await live.evaluate(el=>el.toDataURL());
 await expect.poll(()=>live.evaluate(el=>el.toDataURL())).not.toBe(first);
 await props.getByRole('checkbox',{name:'播放动画',exact:true}).uncheck();
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const still=await live.evaluate(el=>el.toDataURL());
 await page.waitForTimeout(400);
 assert.equal(await live.evaluate(el=>el.toDataURL()),still);
 await props.getByRole('checkbox',{name:'播放动画',exact:true}).check();
 for(const state of ['idle','running-right','running-left','waving','jumping','failed','waiting','running','review'])
  await props.getByLabel('动作状态',{exact:true}).selectOption(state);
 await props.getByLabel('动作状态',{exact:true}).selectOption('auto');
 const bounds=await live.boundingBox();
 await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height*.7);await page.mouse.down();
 await page.mouse.move(bounds.x+10,bounds.y+10,{steps:5});await page.mouse.up();
 await hub.getByRole('button',{name:'保存并同步',exact:true}).click();
 const plan=await page.evaluate(()=>window.__hubLibrary.plans[0]);
 assert.match(plan.document.pages[0].widgets[0].options.petAsset,/^[a-f0-9]{64}$/);
 assert(!plan.document.pages[0].widgets[0].options.petSheet);
 const initialSource=await page.evaluate(id=>window.__petAssets[id].source,plan.document.pages[0].widgets[0].options.petAsset);
 assert.deepEqual(Buffer.from(initialSource.split(',')[1],'base64'),buffer);
 await writeFile(join(output,'pet-library.json'),JSON.stringify(await page.evaluate(()=>window.__hubLibrary)));
 checks.push('import-v2-preview-animation-pause-nine-states-drag-save','unconfigured-and-error-hints-remain-accurate-and-reimporting-the-same-asset-retries-failed-reads');
 await input.setInputFiles({name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('invalid')});
 await expect(props.getByRole('alert')).toBeVisible();
 await expect(props.locator('.pet-sandbox p')).toHaveCount(0);
 checks.push('invalid-import-preserves-previous-artwork');
 await expect(props.locator('.pet-library-select')).toHaveCount(1);
 await input.setInputFiles({name:'same-atlas.png',mimeType:'image/png',buffer});
 await expect(props.locator('.pet-library-select')).toHaveCount(1);
 await props.locator('.pet-library-remove').click();
 await expect(props.locator('.pet-library-select')).toHaveCount(0);
 await expect(props.locator('.pet-sandbox p')).toHaveCount(0);
 checks.push('v2-library-deduplicates-imports-and-removal-keeps-widget-artwork');
 const requestedFile=process.argv.find(argument=>argument.startsWith('--pet-file='))?.slice('--pet-file='.length);
 if(requestedFile){
  await input.setInputFiles(requestedFile);
  await expect(props.getByRole('alert')).toHaveCount(0);
  await expect(props.locator('.pet-sandbox p')).toHaveCount(0);
  await expect(props.locator('.pet-library-select')).toHaveCount(1);
  await hub.getByRole('button',{name:'保存并同步',exact:true}).click();
  const imported=await page.evaluate(()=>window.__hubLibrary.plans[0].document.pages[0].widgets[0].options.petAsset);
  const original=await readFile(requestedFile);
  assert.equal(imported,createHash('sha256').update(original).digest('hex'));
  const asset=await page.evaluate(id=>window.__petAssets[id],imported);
  assert.deepEqual(Buffer.from(asset.source.split(',')[1],'base64'),original);
  await writeFile(join(output,'pet-source.json'),JSON.stringify(asset));
  await writeFile(join(output,'pet-library.json'),JSON.stringify(await page.evaluate(()=>window.__hubLibrary)));
  checks.push('original-file-bytes-and-resolution-preserved-in-separate-asset');
  checks.push('requested-local-sprite-imports-previews-and-saves-under-production-csp');
 }


 for(const size of ['2x2','4x2','2x4','4x4']){
  await props.getByLabel('组件尺寸',{exact:true}).selectOption(size);
  const canvas=hub.locator('.hub-preview-widget canvas'),tile=hub.locator('.hub-preview-widget');
  const a=await canvas.boundingBox(),b=await tile.boundingBox();
  assert(a.width>0&&a.height>0&&a.x>=b.x-1&&a.y>=b.y-1&&a.x+a.width<=b.x+b.width+1&&a.y+a.height<=b.y+b.height+1);
 }
 checks.push('pet-keeps-positive-viewport-inside-four-component-sizes');
 const doc=await page.evaluate(()=>structuredClone(window.__hubLibrary.plans[0].document)),p=doc.pages[0],pet=p.widgets[0];
 pet.options={...pet.options,petMotion:false,petWander:false,petFollow:true,petState:'idle'};
 const other={...structuredClone(pet),id:'fedcba0987654321',kind:'metric',title:'Other widget',size:'2x2',x:4,y:0,options:{variant:'metric-value'}};
 p.widgets=[pet,other];p.portrait=[{id:pet.id,x:0,y:0,size:'4x4'},{id:other.id,x:0,y:4,size:'2x2'}];p.landscape=[{id:pet.id,x:0,y:0,size:'4x4'},{id:other.id,x:4,y:0,size:'2x2'}];delete doc.backup;
 await hub.getByLabel('方案操作',{exact:true}).click();await hub.getByRole('button',{name:'导入方案',exact:true}).click();await dialog.getByRole('button',{name:'粘贴配置文本',exact:true}).click();await dialog.getByRole('textbox').fill(JSON.stringify(doc));await dialog.getByRole('button',{name:'导入方案',exact:true}).click();
 const companion=hub.locator('.hub-preview-widget').first(),picture=companion.locator('canvas'),metric=hub.locator('.hub-preview-widget').nth(1);
 await expect(companion.locator('p')).toHaveCount(0);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const neutral=await picture.evaluate(el=>el.toDataURL());await metric.click();await expect(metric).toHaveAttribute('aria-pressed','true');
 await expect.poll(()=>picture.evaluate(el=>el.toDataURL())).not.toBe(neutral);
 await expect.poll(()=>picture.evaluate(el=>el.toDataURL()),{timeout:2500}).toBe(neutral);
 await companion.click();await props.getByRole('checkbox',{name:'跟随观察',exact:true}).uncheck();
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));const disabled=await picture.evaluate(el=>el.toDataURL());await metric.click();
 assert.equal(await picture.evaluate(el=>el.toDataURL()),disabled);
 checks.push('other-widget-click-changes-companion-gaze-without-blocking-selection-and-respects-follow-disabled');
 await page.evaluate(source=>{
  window.__petHintFlashes=[];window.__petImageLoads=0;
  const descriptor=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
  Object.defineProperty(HTMLImageElement.prototype,'src',{...descriptor,set(value){if(value===source)window.__petImageLoads++;descriptor.set.call(this,value);}});
  const record=node=>{if(node.textContent?.includes('导入伙伴动画图后即可预览'))window.__petHintFlashes.push(node.textContent);};
  window.__petHintObserver=new MutationObserver(records=>{for(const entry of records)for(const node of entry.addedNodes)if(node instanceof Element){if(node.matches('p')&&entry.target.closest?.('.pet-preview'))record(node);for(const hint of node.querySelectorAll('.pet-preview p'))record(hint);}});
  window.__petHintObserver.observe(document.querySelector('.hub-workspace'),{subtree:true,childList:true});
 },initialSource);
 await metric.click();await page.waitForTimeout(80);await page.evaluate(()=>window.__petImageLoads=0);
 for(let repeat=0;repeat<12;repeat++){
  await companion.click();await expect(props.locator('.pet-sandbox .pet-preview')).toHaveAttribute('aria-busy','false');
  await props.getByRole('checkbox',{name:'播放动画',exact:true}).uncheck();await props.getByRole('checkbox',{name:'播放动画',exact:true}).check();
  await metric.click();await expect(props.locator('.pet-sandbox')).toHaveCount(0);
 }
 const switching=await page.evaluate(()=>{window.__petHintObserver.disconnect();return {flashes:window.__petHintFlashes,loads:window.__petImageLoads};});
 assert.deepEqual(switching.flashes,[]);assert.equal(switching.loads,12,'only newly mounted property previews should decode; unchanged board assets must stay loaded');
 checks.push('companion-selection-and-option-changes-never-flash-import-hints-or-reload-unchanged-board-artwork');
 for(const [language,name] of [['zh-CN','桌面伙伴'],['zh-TW','桌面夥伴'],['en','Desktop companion']]){
  await navigation.locator('nav button').last().click();await page.locator('#desktop-language').selectOption(language);
  await navigation.getByRole('button',{name:'HuB',exact:true}).click();
  for(const width of [480,760,1120]){
   await page.setViewportSize({width,height:900});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await page.screenshot({path:join(output,'pet-'+language+'.png'),fullPage:true});
 }
 checks.push('three-language-pet-editor-without-horizontal-overflow');
 return checks;
}
