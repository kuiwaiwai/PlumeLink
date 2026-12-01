import {expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readFile,writeFile} from 'node:fs/promises';
export async function verifyHubWorkflows(page,output){
 await page.setViewportSize({width:1280,height:900});
 await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();
 const hub=page.locator('.hub-workspace'),dialog=page.getByRole('dialog');
 await hub.getByRole('button',{name:'从空白开始',exact:true}).click();
 await hub.getByRole('button',{name:'添加组件',exact:true}).click();await dialog.getByRole('button',{name:'图片',exact:true}).click();await dialog.getByRole('button',{name:'添加 图片画框',exact:true}).click();
 const props=hub.locator('.hub-properties');
 for(const filename of ['photo.jpg','disposal.gif']){
  await props.getByLabel('选择图片',{exact:true}).setInputFiles(join('artifacts/hub-workflows-assets',filename));
  await expect(props.locator('.image-options')).toHaveAttribute('aria-busy','false');await expect(props.getByRole('alert')).toHaveCount(0);
  await expect(hub.locator('.hub-image-preview img').first()).toHaveAttribute('src',filename.endsWith('gif')?/^data:image\/gif;/:/^data:image\/png;/);
 }
 await hub.getByRole('button',{name:'保存并同步',exact:true}).click();
 const publishedBefore=await page.evaluate(()=>JSON.stringify(window.__hubPublished));
 await props.getByRole('textbox',{name:'名称',exact:true}).fill('Local image edit');
 await page.evaluate(()=>window.__failHubSave=true);await hub.locator('.hub-save-local').click();
 await expect(hub.locator('.error').first()).toBeVisible();await expect(hub.locator('.hub-save-local')).toBeEnabled();
 assert.equal(await page.evaluate(()=>JSON.stringify(window.__hubPublished)),publishedBefore);
 await page.evaluate(()=>window.__failHubSave=false);await page.keyboard.press('Control+s');
 await expect(hub.locator('.hub-save-local')).toBeDisabled();await expect(hub.locator('.hub-save-state')).toHaveAttribute('title','已保存到电脑，未同步至手机。');
 assert.equal(await page.evaluate(()=>window.__hubCalls.at(-1).action),'save-local');
 assert.equal(await page.evaluate(()=>JSON.stringify(window.__hubPublished)),publishedBefore);
 await expect(hub.getByRole('button',{name:'保存并同步',exact:true})).toBeEnabled();
 await page.keyboard.press('Control+Shift+s');
 await expect.poll(()=>page.evaluate(()=>window.__hubPublished.plans[0].document.pages[0].widgets[0].title)).toBe('Local image edit');
 assert.equal(await page.evaluate(()=>window.__hubCalls.at(-1).action),'save');

 const tools=hub.getByLabel('方案操作',{exact:true});async function menu(name){await tools.click();await hub.getByRole('button',{name,exact:true}).click();}
 await menu('导出方案');await dialog.getByRole('button',{name:'查看配置文本',exact:true}).click();const source=await dialog.getByRole('textbox',{name:'布局配置'}).inputValue();assert(source.includes('data:image/gif;'));
 await dialog.getByRole('button',{name:'保存到文件',exact:true}).click();await expect(dialog).toHaveCount(0);assert.equal(await page.evaluate(()=>window.__hubExport.source),source);
 const name=await page.evaluate(()=>window.__hubLibrary.plans[0].name);await writeFile(join(output,'roundtrip.plumelink-hub.json'),source);
 await menu('导入方案');assert.equal(await dialog.locator('.hub-file-import').evaluate(el=>getComputedStyle(el).display),'flex');await dialog.getByLabel('选择方案文件',{exact:true}).setInputFiles(join(output,'roundtrip.plumelink-hub.json'));await expect(dialog).toHaveCount(0);await hub.getByRole('button',{name:'保存并同步',exact:true}).click();
 assert.deepEqual(await page.evaluate(()=>window.__hubLibrary.plans.map(p=>p.name)),[name,name+' 2']);
 await menu('从 Android 导入');await expect(dialog.getByLabel('Android 设备',{exact:true})).toHaveValue('phone-a');await dialog.getByLabel('Android 设备',{exact:true}).selectOption('phone-b');await dialog.getByRole('button',{name:'读取设备方案',exact:true}).click();await expect(dialog.locator('.device-plans label')).toHaveCount(2);await dialog.getByRole('checkbox',{name,exact:true}).check();await dialog.getByRole('button',{name:'导入所选方案',exact:true}).click();try{await expect(dialog).toHaveCount(0);}catch(error){console.log(await dialog.innerText());throw error;}assert.equal(await page.evaluate(()=>window.__hubImportDevice),'phone-b');
 await hub.getByRole('combobox',{name:'同步范围',exact:true}).selectOption('current');await hub.getByRole('button',{name:'保存并同步',exact:true}).click();assert.deepEqual(await page.evaluate(()=>window.__hubLibrary.plans.map(p=>p.name)),[name,name+' 2',name+' 3']);
 await menu('素材存储');await expect(dialog).toContainText('图片');await expect(dialog).toContainText('MB');await dialog.getByRole('button',{name:'关闭',exact:true}).click();
 await page.screenshot({path:join(output,'workflows.png'),fullPage:true});
 for(const locale of ['zh-CN','zh-TW','en'])for(const width of [480,760,1280]){
  await page.evaluate(locale=>{localStorage.setItem('plumelink-language',locale);localStorage.setItem('qa-hub-library',JSON.stringify(window.__hubLibrary));localStorage.setItem('qa-hub-assets',JSON.stringify(window.__petAssets));},locale);await page.reload();await page.setViewportSize({width,height:850});await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();await page.waitForTimeout(1500);
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);assert(!overflow,locale+' '+width+' overflow');
  const actions=await hub.locator('.hub-save-group').evaluate(el=>{
   const rect=selector=>{const r=el.querySelector(selector).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};};
   return {save:rect('.hub-save-local'),sync:rect('.hub-save'),scope:rect('select'),buttons:rect('.hub-save-buttons')};
  });
  assert(actions.save.bottom<=actions.sync.top&&Math.abs(actions.save.left-actions.sync.left)<1,locale+' '+width+' save actions must stay vertically aligned');
  assert(actions.scope.right<=actions.sync.left&&Math.abs(actions.scope.top-actions.buttons.top)<1&&Math.abs(actions.scope.bottom-actions.buttons.bottom)<1,locale+' '+width+' save stack must equal one control height');
  assert(actions.save.bottom-actions.save.top<=18&&actions.sync.bottom-actions.sync.top<=18,locale+' '+width+' save buttons must stay compact');
  assert(await hub.locator('.hub-plan-picker').evaluate(el=>{
   const select=el.querySelector('select').getBoundingClientRect(),state=el.querySelector('.hub-save-state').getBoundingClientRect();
   return select.width<=270&&state.left>=select.right&&Math.abs((state.top+state.bottom)-(select.top+select.bottom))<2&&getComputedStyle(el.querySelector('.hub-save-state')).fontSize!=='0px';
  }),locale+' '+width+' save status must remain visible beside the shorter layout selector');

  await page.screenshot({path:join(output,locale+'-'+width+'.png'),fullPage:true});
  const dictionary=locale==='zh-CN'?{}:JSON.parse(await readFile(locale==='en'?'shared/locales/en.json':'shared/locales/zh-Hant.json','utf8'));const tr=key=>dictionary[key]||key;
  for(const action of ['导入方案','从 Android 导入','素材存储']){
   await hub.getByLabel(tr('方案操作'),{exact:true}).click();await hub.getByRole('button',{name:tr(action),exact:true}).click();await expect(dialog.getByRole('heading')).toHaveText(tr(action));
   const box=await dialog.boundingBox();assert(box.x>=-1&&box.x+box.width<=width+1&&box.height<=850,locale+' '+width+' '+action+' modal overflow');
   await dialog.getByRole('button',{name:tr('关闭'),exact:true}).click();
  }

 }
 if(process.argv.includes('--soak')){
  await page.evaluate(()=>localStorage.setItem('plumelink-language','zh-CN'));await page.reload();await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();await page.waitForTimeout(1500);
  const session=await page.context().newCDPSession(page);await session.send('HeapProfiler.enable');const samples=[];
  for(let i=0;i<=120;i++){
   if(i%2)await hub.getByRole('button',{name:'横屏 8×4',exact:true}).click();else await hub.getByRole('button',{name:'竖屏 4×8',exact:true}).click();
   if(i%4===0){await session.send('HeapProfiler.collectGarbage');const heap=await session.send('Runtime.getHeapUsage');samples.push({seconds:i*5,...heap});await writeFile(join(output,'heap-soak.json'),JSON.stringify(samples,null,2));}
   if(i<120)await page.waitForTimeout(5000);
  }
  const early=samples.slice(2,7).map(s=>s.usedSize),late=samples.slice(-5).map(s=>s.usedSize);assert(Math.max(...late)-Math.min(...early)<16*1024*1024,'retained JS heap grew by more than 16 MiB');
 }
 return ['real-photo-and-disposal-GIF-import','file-export-and-import-with-assets','duplicate-name-suffix','selected-device-import','current-layout-sync','local-save-failure-and-keyboard-save-without-publishing','keyboard-publish-after-local-save','stacked-save-actions-in-three-languages-and-widths','asset-storage-info','three-language-responsive-workflows'];
}
