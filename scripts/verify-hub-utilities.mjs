import {expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export async function verifyHubUtilities(page,output){
 const checks=[],hub=page.locator('.hub-workspace'),props=hub.locator('.hub-properties'),dialog=page.getByRole('dialog'),button=name=>hub.getByRole('button',{name,exact:true});
 await page.setViewportSize({width:1192,height:900});await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();
 await hub.getByLabel('方案操作',{exact:true}).click();await button('新建空白方案').click();
 const kinds=[['日历','calendar-month'],['日期倒数','countdown-days'],['方向控制','dpad-cross']];
 for(const [label,style] of kinds){
  if(style!=='calendar-month')await button('新建页面').click();
  await button('添加组件').click();await dialog.getByRole('button',{name:label,exact:true}).click();await dialog.locator('.hub-style-list>button').filter({has:page.getByText(label==='日历'?'月历':label==='日期倒数'?'日期倒数':'十字方向键',{exact:true})}).click();
  await expect(hub.locator('.hub-preview-widget .utility')).toBeVisible();
  if(label==='日历'){
   await props.getByLabel('周一作为每周开始',{exact:true}).uncheck();await props.getByLabel('显示相邻月份日期',{exact:true}).uncheck();await props.getByLabel('突出周末',{exact:true}).uncheck();await props.getByLabel('时区',{exact:true}).selectOption('America/New_York');
   await props.getByLabel('基础样式',{exact:true}).selectOption('calendar-agenda');await expect(hub.locator('.utility .month-grid>span')).toHaveCount(49);
  }else if(label==='日期倒数'){
   await props.getByLabel('目标日期',{exact:true}).fill('2028-02-29');await props.getByLabel('每年重复',{exact:true}).check();await props.getByLabel('计入今天',{exact:true}).check();await props.getByLabel('基础样式',{exact:true}).selectOption('countdown-weeks');
  }else{
   await expect(props.getByRole('group',{name:'编辑按键',exact:true}).getByRole('button')).toHaveCount(5);
   await props.getByLabel('按键名称',{exact:true}).fill('Move up');await props.getByLabel('按键图标',{exact:true}).selectOption('gamepad');await props.getByLabel('显示按键名称',{exact:true}).check();
   await props.getByLabel('基础样式',{exact:true}).selectOption('dpad-round');
  }
  await button('保存并同步').click();checks.push('configure-save-'+style);
  const viewportSizes=[{width:980,height:720},{width:1440,height:1000}];
  for(const size of viewportSizes){await page.setViewportSize(size);await page.waitForTimeout(150);const overflow=await hub.locator('.utility').evaluate(root=>[root,...root.querySelectorAll('.month-grid,.direction-grid,.count-body')].some(el=>el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1));assert(!overflow,style+' overflows at '+size.width);}
  await page.screenshot({path:join(output,style+'.png'),fullPage:true});
 }
 const plan=await page.evaluate(()=>window.__hubLibrary.plans.at(-1));await writeFile(join(output,'utility-plan.json'),JSON.stringify(plan,null,2));
 const widgets=plan.document.pages.flatMap(p=>p.widgets);assert(widgets.some(w=>w.kind==='countdown'&&w.options.countdownDate==='2028-02-29'&&w.options.countdownAnnual));assert(widgets.some(w=>w.kind==='dpad'&&w.options.actionKeys[0].title==='Move up'));
 const landscape=JSON.stringify(plan.document.pages.map(p=>p.landscape));await button('竖屏 4×8').click();await button('方案设计').click();await props.getByLabel('画布颜色',{exact:true}).fill('#123456');await button('保存并同步').click();assert.equal(await page.evaluate(()=>JSON.stringify(window.__hubLibrary.plans.at(-1).document.pages.map(p=>p.landscape))),landscape);
 for(const [language,portraitLabel,landscapeLabel,pageLabel] of [['zh-CN','竖屏 4×8','横屏 8×4','页面'],['zh-TW','直向 4×8','橫向 8×4','頁面'],['en','Portrait 4×8','Landscape 8×4','Page']]){
  await page.locator('.desktop-sidebar nav button').last().click();await page.locator('#desktop-language').selectOption(language);await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();
  for(const orientation of [0,1]){
   await hub.getByRole('button',{name:orientation?landscapeLabel:portraitLabel,exact:true}).click();
   if(orientation===0)for(const entry of plan.document.pages){await hub.getByLabel(pageLabel,{exact:true}).selectOption(entry.id);await expect(hub.locator('.utility')).toBeVisible();}
  }
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 }
 checks.push('utility-preview-bounds-at-medium-and-large-windows','utilities-use-independent-orientations-and-board-design');return checks;
}
