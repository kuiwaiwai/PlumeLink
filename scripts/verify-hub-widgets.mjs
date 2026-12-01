import assert from 'node:assert/strict';
import {expect} from '@playwright/test';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export async function verifyHubWidgets(page,output){
 const catalog=JSON.parse(await readFile('shared/hub/catalog.json','utf8')),checks=[];
 await page.setViewportSize({width:1280,height:980});await page.locator('.desktop-sidebar nav button').last().click();await page.locator('#desktop-language').selectOption('zh-CN');await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();
 const hub=page.locator('.hub-workspace'),props=hub.locator('.hub-properties'),library=page.getByRole('dialog').locator('.hub-library');
 await hub.getByRole('button',{name:'新建方案',exact:true}).first().click();await hub.getByRole('button',{name:'方案设计',exact:true}).click();
 await props.getByLabel('布局方式',{exact:true}).selectOption('auto');
 await page.getByRole('dialog').getByRole('button',{name:'以横屏为准',exact:true}).click();
 for(const style of catalog.styles){
  await hub.getByRole('button',{name:'新建页面',exact:true}).click();await hub.getByRole('button',{name:'添加组件',exact:true}).click();await library.getByRole('button',{name:catalog.kinds[style.kind].label,exact:true}).click();await expect(library.locator('.hub-style-list>button')).toHaveCount(catalog.styles.filter(s=>s.kind===style.kind).length);
  await library.locator('.hub-style-list>button').filter({has:page.getByText(style.title,{exact:true})}).click();await expect(hub.locator('.hub-preview-widget')).toHaveCount(1);
  await props.getByLabel('辅助说明',{exact:true}).fill('Personal caption');
  if(style.kind==='system'){const field=props.getByLabel('网络发送',{exact:true});if(await field.isEnabled())await field.check();else await props.getByLabel('CPU 使用率',{exact:true}).uncheck();}
  if(style.kind==='metric'){
   await props.getByLabel('显示形式',{exact:true}).selectOption('value');await expect(hub.locator('.hub-preview-widget .ring-gauge')).toHaveCount(0);await expect(hub.locator('.hub-preview-widget .spark')).toHaveCount(0);await expect(hub.locator('.hub-preview-widget .led')).toHaveCount(0);
   await props.getByLabel('组件尺寸',{exact:true}).selectOption('2x2');await props.getByLabel('显示形式',{exact:true}).selectOption('bar');await expect(hub.locator('.hub-preview-widget '+(style.id==='metric-led'?'.led':'.metric-bar'))).toBeVisible();checks.push('metric-presentation-'+style.id);
  }
  if(style.kind==='system'){
   assert(await hub.locator('.hub-preview-widget .system-fields em').evaluateAll(units=>units.every(unit=>getComputedStyle(unit).display==='inline')));
   assert(await hub.locator('.hub-preview-widget .field-progress b').evaluateAll(bars=>bars.every(bar=>['14%','34.375%','68%'].includes(bar.style.width))));checks.push('system-units-and-data-gauges-'+style.id);
  }
  if(style.kind==='clock'&&style.id!=='clock-dial'){
   await props.getByLabel('时制',{exact:true}).selectOption('12');const lines=hub.locator('.hub-preview-widget .clock-line');if(style.id==='clock-world')await expect(lines).toHaveCount(2);const line=lines.first();await expect(line.locator('.day-period')).toBeVisible();assert(await line.evaluate(el=>el.firstElementChild.classList.contains('day-period')));checks.push('localized-clock-period-'+style.id);
  }
  if(style.kind==='timer'){
   assert(await hub.locator('.hub-preview-widget .timer-controls>div').evaluateAll(keys=>keys.every(key=>{const r=key.getBoundingClientRect();const canvas=key.closest('.hub-canvas'),design=key.closest('.hub-widget-design');const scale=canvas.getBoundingClientRect().width/(canvas.offsetWidth||1)*(design?new DOMMatrix(getComputedStyle(design).transform).a:1);return r.height/scale>=47&&r.width/scale>=47;})));checks.push('timer-relative-targets-'+style.id);
  }
  if(style.kind==='media'){await props.getByLabel('显示专辑',{exact:true}).check();await props.getByLabel('信息顺序 1',{exact:true}).selectOption('artist');}
  if(style.id==='media-editorial'){
   const preview=props.getByRole('combobox',{name:'播放器预览',exact:true});
   const player=hub.locator('.hub-preview-widget .media-card');
   await preview.selectOption('empty');
   await expect(player.locator('.title')).toContainText('没有正在播放的媒体');
   await expect(player.locator('.transport')).toBeHidden();
   await preview.selectOption('no-title');
   await expect(player.locator('.title')).toContainText('正在播放');
   await expect(player.locator('.transport')).toBeVisible();
   await expect(player.locator('.timeline')).toBeHidden();
   await preview.selectOption('no-cover');
   await expect(player.locator('.cover')).toBeHidden();
   await preview.selectOption('artwork');
   checks.push('media-preview-session-states');
  }
  if(['action-deck','action-keys','action-list'].includes(style.id)){
   await props.getByLabel('按键名称',{exact:true}).fill('My PC command');await props.getByLabel('按键图标',{exact:true}).selectOption('terminal');await props.getByLabel('触发方式',{exact:true}).selectOption('hold');await props.getByLabel('执行前确认',{exact:true}).check();await props.getByLabel('操作类型',{exact:true}).selectOption('text');await props.getByLabel('文字内容',{exact:true}).fill('PC action');await props.getByRole('button',{name:'添加步骤',exact:true}).click();await expect(props.locator('.step')).toHaveCount(2);
   await props.getByRole('group',{name:'编辑按键',exact:true}).getByRole('button').nth(1).click();await props.getByLabel('按键名称',{exact:true}).fill('Second command');await props.getByLabel('按键图标',{exact:true}).selectOption('browser');await props.getByLabel('操作类型',{exact:true}).selectOption('combo');await props.getByRole('group',{name:'修饰键',exact:true}).getByLabel('ALT',{exact:true}).check();await props.getByRole('group',{name:'编辑按键',exact:true}).getByRole('button').first().click();await expect(props.getByLabel('按键名称',{exact:true})).toHaveValue('My PC command');await expect(props.getByLabel('按键图标',{exact:true})).toHaveValue('terminal');await expect(props.locator('.step')).toHaveCount(2);await expect(props.getByLabel('文字内容',{exact:true})).toHaveValue('PC action');checks.push('selected-key-content-icon-and-actions-stay-together-'+style.id);
  }
  if(style.kind==='volume'){
   await props.getByLabel('音量控制形式',{exact:true}).selectOption('slider');await props.getByLabel('显示静音按钮',{exact:true}).uncheck();await props.getByLabel('显示音量数值',{exact:true}).uncheck();await expect(hub.locator('.hub-preview-widget .volume-preview .mute')).toHaveCount(0);await expect(hub.locator('.hub-preview-widget .volume-preview strong')).toHaveCount(0);checks.push('volume-hidden-elements-'+style.id);
  }
  if(style.id==='text-checklist'){await props.getByRole('button',{name:'添加事项',exact:true}).click();await props.getByLabel('事项',{exact:true}).fill('A real task');}
  await props.locator('.hub-appearance summary').click();await props.getByLabel('强调颜色',{exact:true}).fill('#87bbad');await props.getByLabel('卡片内边距',{exact:true}).fill('12');await hub.getByRole('button',{name:'保存并同步',exact:true}).click();await expect(hub.getByRole('status')).toBeVisible();
  checks.push('structure-and-settings-'+style.id);
 }
 let saved=await page.evaluate(()=>window.__hubLibrary.plans.at(-1));assert.equal(saved.document.version,8);assert.equal(saved.document.pages.length, catalog.styles.length + 1);
 for (const orientation of ['portrait', 'landscape']) {
  const visibleStyles = saved.document.pages.slice(1).map(p => {
   assert.equal(p[orientation].length, 1);
   return p.widgets.find(w => w.id === p[orientation][0].id)?.options.variant;
  });
  assert.deepEqual(visibleStyles.sort(), catalog.styles.map(style => style.id).sort());
 }
 for(const widget of saved.document.pages.slice(1).flatMap(p=>p.widgets))if(widget.kind==='action'&&widget.options?.actionKeys){assert.equal(widget.options.actionKeys[0].title,'My PC command');assert.equal(widget.options.actionKeys[0].activation,'hold');assert.equal(widget.options.actionKeys[0].steps.length,2);assert.equal(widget.options.actionKeys[1].title,'Second command');assert.deepEqual(widget.options.actionKeys[1].steps[0].command.modifiers,['ctrl','alt']);checks.push('per-key-macro-persisted');}
 await hub.getByLabel('页面',{exact:true}).selectOption(saved.document.pages[0].id);
 await expect(hub.getByRole('button',{name:'保存并同步',exact:true})).toBeDisabled();await hub.locator('.hub-preview-widget').filter({has:page.locator('.structured.action')}).click();await expect(hub.getByRole('button',{name:'保存并同步',exact:true})).toBeDisabled();checks.push('selecting-group-does-not-dirty-or-copy-defaults');await props.getByLabel('按键数量',{exact:true}).selectOption('3');await expect(hub.locator('.hub-preview-widget .structured.action .key')).toHaveCount(3);await props.getByLabel('按键数量',{exact:true}).selectOption('5');await expect(hub.locator('.hub-preview-widget .structured.action .key')).toHaveCount(5);const keyGrid=hub.locator('.hub-preview-widget .structured.action .key-grid');assert(await keyGrid.evaluate(grid=>grid.scrollHeight>grid.clientHeight&&getComputedStyle(grid).overflowY==='auto'));checks.push('compact-group-keeps-all-keys-scrollable');await hub.getByRole('button',{name:'撤销修改',exact:true}).click();checks.push('three-and-five-key-groups');



 await hub.locator('.hub-preview-widget').filter({has:page.locator('.structured.clock')}).click();await page.evaluate(()=>window.__failHubApplications=true);await hub.locator('.hub-preview-widget').filter({has:page.locator('.structured.action')}).click();await expect(props.getByRole('alert')).toBeVisible();await page.evaluate(()=>window.__failHubApplications=false);await props.getByRole('button',{name:'重新读取快捷入口',exact:true}).click();await expect(props.getByRole('alert')).toHaveCount(0);checks.push('shortcut-read-failure-and-retry');
 for(const [variant,selector]of [['metric-value','.metric-reading'],['metric-ring','.ring-gauge strong'],['timer-capsule','.timer-value']]){const source=saved.document.pages.slice(1).find(p=>p.widgets.some(w=>w.options.variant===variant));await hub.getByLabel('页面',{exact:true}).selectOption(source.id);await hub.locator('.hub-preview-widget').click();const priorSize=await props.getByLabel('组件尺寸',{exact:true}).inputValue();if(variant==='metric-ring'){await props.getByLabel('组件尺寸',{exact:true}).selectOption('2x3');await props.getByLabel('显示形式',{exact:true}).selectOption('ring');}const appearance=props.locator('.hub-appearance');if(!await appearance.evaluate(el=>el.open))await appearance.locator('summary').click();await props.getByLabel('字重',{exact:true}).selectOption('700');await expect(hub.locator(selector)).toHaveCSS('font-weight','700');await props.getByLabel('字重',{exact:true}).selectOption('500');if(variant==='metric-ring'){await props.getByLabel('显示形式',{exact:true}).selectOption('bar');await props.getByLabel('组件尺寸',{exact:true}).selectOption(priorSize);}}checks.push('monitor-ring-and-timer-font-weight');await hub.getByLabel('页面',{exact:true}).selectOption(saved.document.pages[0].id);
 const mediaTile=hub.locator('.hub-preview-widget').filter({has:page.locator('.media-card')});await mediaTile.click();
 await props.getByLabel('显示封面',{exact:true}).uncheck();await props.getByLabel('显示播放进度',{exact:true}).uncheck();
 const details=props.locator('.hub-appearance');if(!await details.evaluate(el=>el.open))await details.locator('summary').click();
 await props.getByLabel('对齐方式',{exact:true}).selectOption('center');await props.getByLabel('文字大小',{exact:true}).selectOption('large');
 const media=mediaTile.locator('.media-card');await expect(media).toHaveClass(/center/);assert.equal(await media.locator('.title').evaluate(el=>getComputedStyle(el).textAlign),'center');
 await props.getByLabel('显示控制按钮文字',{exact:true}).check();await expect(media.locator('.transport .key>small')).toHaveCount(3);assert(await media.locator('.transport').evaluate(el=>{const box=el.getBoundingClientRect();return [...el.querySelectorAll('.key>small')].every(label=>label.getBoundingClientRect().bottom<=box.bottom+1);}));await props.getByLabel('显示控制按钮文字',{exact:true}).uncheck();await expect(media.locator('.transport .key>small')).toHaveCount(0);checks.push('media-control-labels-visible-within-touch-targets');
 await props.getByLabel('内容位置',{exact:true}).selectOption('top');const top=await media.locator('.source').evaluate(el=>el.offsetTop);await props.getByLabel('内容位置',{exact:true}).selectOption('bottom');const bottom=await media.locator('.source').evaluate(el=>el.offsetTop);assert(bottom>top+2,'media metadata ignores vertical alignment');
 await props.getByLabel('主文字大小',{exact:true}).fill('32');await props.getByLabel('主文字大小',{exact:true}).blur();assert(await media.locator('.title').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)<=32));assert.equal(await media.locator('.source').evaluate(el=>getComputedStyle(el).fontSize),'10px');
 await page.screenshot({path:join(output,'media-alignment-and-metadata.png'),fullPage:true});
 await props.getByLabel('对齐方式',{exact:true}).selectOption('start');await props.getByLabel('文字大小',{exact:true}).selectOption('normal');await props.getByLabel('内容位置',{exact:true}).selectOption('center');await props.getByLabel('主文字大小',{exact:true}).fill('');await props.getByLabel('主文字大小',{exact:true}).blur();await props.getByLabel('显示封面',{exact:true}).check();await props.getByLabel('显示播放进度',{exact:true}).check();checks.push('media-alignment-font-scale-and-tight-metadata');
 for(const [language,wideLabel,tallLabel] of [['zh-CN','横屏 8×4','竖屏 4×8'],['zh-TW','橫向 8×4','直向 4×8'],['en','Landscape 8×4','Portrait 4×8']]){
  await page.locator('.desktop-sidebar nav button').last().click();await page.locator('#desktop-language').selectOption(language);await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();
  for(const wide of [false,true]){await hub.getByRole('button',{name:wide?wideLabel:tallLabel,exact:true}).click();await expect(hub.locator('.hub-preview-widget')).toHaveCount(8);for(const width of [1280,900,480]){await page.setViewportSize({width,height:980});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));await expect.poll(async()=>{const frame=await hub.locator('.hub-canvas-frame').boundingBox(),canvas=await hub.locator('.hub-canvas').boundingBox();return !!(frame&&canvas&&canvas.width<=frame.width+2&&Math.abs(frame.height-canvas.height)<2);},{timeout:3000}).toBe(true);checks.push('board-'+language+'-'+wide+'-'+width);}await page.screenshot({path:join(output,'approved-'+language+'-'+(wide?'landscape':'portrait')+'.png'),fullPage:true});}
 }
 await writeFile(join(output,'hub-widgets-library.json'),JSON.stringify({version:1,revision:0,plans:[saved]},null,2));return checks;
}
