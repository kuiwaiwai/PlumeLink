import {expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export async function verifyHubAudit(page,output){
 const catalog=JSON.parse(await readFile('shared/hub/catalog.json','utf8')),hub=page.locator('.hub-workspace'),dialog=page.getByRole('dialog');
 await page.setViewportSize({width:1440,height:1100});await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();await hub.getByRole('button',{name:'新建方案',exact:true}).first().click();await hub.getByRole('button',{name:'保存并同步',exact:true}).click();
 const original=await page.evaluate(()=>structuredClone(window.__hubLibrary.plans[0].document)),template=original.pages[0].widgets[0];
 const pages=catalog.styles.map((style,index)=>{
  const id=(index+1).toString(16).padStart(16,'0'),widget={...template,id,kind:style.kind,title:catalog.kinds[style.kind].label,icon:'grid',size:style.size,x:0,y:0,showLabel:true,align:style.kind==='pet'?'center':template.align,text:style.kind==='text'?'Keep the essentials close.\n保持专注，随时掌控。':'',clockFormat:style.clockFormat||'time',presentation:style.presentation||'value',steps:style.kind==='action'?[{command:{type:'desktop'},delay:0}]:[],options:{variant:style.id,followBoardColors:true,...(style.kind==='pet'?{showIcon:true,titleFontSize:20,fontFamily:'serif',fontWeight:700}:{})}};
  if(style.kind==='timer')widget.options={...widget.options,subtitle:style.id==='timer-ring'?'':'Focus session',timerMinutes:180};
  const [w,h]=style.size.split('x').map(Number),portrait={id,size:w>4?`${h}x${w}`:style.size,x:0,y:0},landscape={id,size:h>4?`${h}x${w}`:style.size,x:0,y:0};widget.size=landscape.size;
  return {id:(index+101).toString(16).padStart(16,'0'),title:style.id,interval:1,compact:true,widgets:[widget],portrait:[portrait],landscape:[landscape]};
 });
 await hub.getByLabel('方案操作',{exact:true}).click();await hub.getByRole('button',{name:'导入方案',exact:true}).click();await dialog.locator('.hub-text-toggle').click();await dialog.getByRole('textbox').fill(JSON.stringify({version:8,mode:'separate',appearance:{preset:'paper',density:'standard'},pages}));await dialog.getByRole('button',{name:'导入方案',exact:true}).click();await expect(dialog).toHaveCount(0);
 const findings=[],checks=[];
 for(const language of ['zh-CN','zh-TW','en']){
  await page.locator('.desktop-sidebar nav button').last().click();await page.locator('#desktop-language').selectOption(language);await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();
 for(const wide of [false,true]){
  await hub.locator('.hub-view-controls .hub-segment button').nth(wide?1:0).click();
  for(const entry of pages){
   await hub.locator('.hub-page-controls>select').selectOption(entry.id);const tile=hub.locator('.hub-preview-widget');await expect(tile).toHaveCount(1);await page.waitForTimeout(30);
   const errors=await tile.evaluate(root=>{
    const outer=root.getBoundingClientRect(),visible=el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden',inside=(a,b)=>a.left>=b.left-2&&a.top>=b.top-2&&a.right<=b.right+2&&a.bottom<=b.bottom+2,issues=[];
    for(const value of root.querySelectorAll('.clock-value,.metric-reading,.timer-value,.count-number,.system-fields strong,.field.title'))if(visible(value)&&!inside(value.getBoundingClientRect(),outer))issues.push('value-outside-card:'+value.textContent);
    for(const icon of root.querySelectorAll('.key>svg,.direction-key>svg'))if(visible(icon)&&!inside(icon.getBoundingClientRect(),icon.parentElement.getBoundingClientRect()))issues.push('icon-outside-key');
    return issues;
   });
   if(entry.title==='clock-dial'){const clock=await tile.locator('.clock-dial>svg').boundingBox(),bounds=await tile.boundingBox();if(!clock||clock.width<Math.min(bounds.width,bounds.height)*.5||clock.height<Math.min(bounds.width,bounds.height)*.5)errors.push('analog-clock-is-not-filling-its-card');}
   if(entry.title==='metric-led')await expect(tile.locator('.led')).toBeVisible();
   if(entry.widgets[0].kind==='timer'){
    await expect(tile.locator('.widget-subtitle')).toHaveCount(0);
    if(await tile.locator('.timer-dial').count()){
     const ring=await tile.locator('.timer-dial circle').first().boundingBox(),text=await tile.locator('.timer-reading').boundingBox();
     if(!ring||!text||text.x<ring.x||text.x+text.width>ring.x+ring.width||text.y<ring.y||text.y+text.height>ring.y+ring.height)errors.push('timer-copy-outside-ring');
    }
   }
   if(entry.title.startsWith('pet-')){await expect(tile.locator('.pet-name')).toHaveCSS('font-size','20px');await expect(tile.locator('.pet-name svg')).toHaveCount(1);await expect(tile.locator('.pet-name')).toHaveCSS('justify-content','center');}
   if(errors.length)findings.push({style:entry.title,wide,language,errors});checks.push(entry.title+'-'+wide+'-'+language);
   if(!wide)await tile.screenshot({path:join(output,entry.title+'-'+language+'.png')});
  }
 }
 }
 await writeFile(join(output,'widget-audit.json'),JSON.stringify({checks,findings},null,2));assert.equal(findings.length,0,JSON.stringify(findings));return ['all-base-styles-retain-visible-readings-and-contained-icons-in-both-orientations'];
}
