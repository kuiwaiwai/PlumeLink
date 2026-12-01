import {expect} from '@playwright/test';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export async function verifyHubHeadings(page,output){
 const catalog=JSON.parse(await readFile('shared/hub/catalog.json','utf8'));
 const hub=page.locator('.hub-workspace'),dialog=page.getByRole('dialog'),props=hub.locator('.hub-properties');
 await page.setViewportSize({width:1192,height:900});await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();await hub.getByRole('button',{name:'新建方案',exact:true}).first().click();await hub.getByRole('button',{name:'保存并同步',exact:true}).click();
 const original=await page.evaluate(()=>structuredClone(window.__hubLibrary.plans[0].document)),template=original.pages[0].widgets[0],kinds=Object.keys(catalog.kinds).filter(kind=>kind!=='pet');
 const pages=kinds.map((kind,index)=>{
  const style=catalog.styles.find(s=>s.kind===kind),id=(index+1).toString(16).padStart(16,'0');
  const widget={...template,id,title:catalog.kinds[kind].label,kind,icon:'grid',size:'3x3',x:0,y:0,showLabel:true,steps:kind==='action'?[{command:{type:'desktop'},delay:0}]:[],options:{variant:style.id,followBoardColors:true,showIcon:true,clockCaption:''}};
  const position={id,size:widget.size,x:0,y:0};return {id:(index+101).toString(16).padStart(16,'0'),title:kind,interval:1,widgets:[widget],portrait:[position],landscape:[position]};
 });
 const appearance={preset:'paper',density:'standard',textColor:'#293448',mutedColor:'#8a657b',accentColor:'#237a54'};
 const document={version:8,mode:'separate',appearance,pages};
 await hub.getByLabel('方案操作',{exact:true}).click();await hub.getByRole('button',{name:'导入方案',exact:true}).click();await dialog.getByRole('textbox').fill(JSON.stringify(document));await dialog.getByRole('button',{name:'导入方案',exact:true}).click();
 const checks=[];
 for(let i=0;i<pages.length;i++){
  await hub.getByLabel('页面',{exact:true}).selectOption(pages[i].id);const tile=hub.locator('.hub-preview-widget');await expect(tile).toHaveCount(1);
  const header=tile.locator('.eyebrow>span,.media-heading>span,.widget-title>span,.utility>header>span').first();await expect(header).toHaveCSS('color',kinds[i]==='action'?'rgb(41, 52, 72)':'rgb(138, 101, 123)');
  if(kinds[i]!=='action'){const icon=tile.locator('.eyebrow>.heading-icon,.media-heading>svg,.widget-title>svg,.utility>header>svg').first();if(await icon.count())await expect(icon).toHaveCSS('color','rgb(35, 122, 84)');}
  checks.push('heading-color-'+kinds[i]);
 }
 await hub.getByLabel('页面',{exact:true}).selectOption(pages[0].id);await hub.locator('.hub-preview-widget').click();await props.locator('.hub-appearance>summary').click();
 await props.getByLabel('辅助文字颜色',{exact:true}).evaluate(el=>{el.value='#6c4a91';el.dispatchEvent(new Event('input',{bubbles:true}));});
 await expect(hub.locator('.hub-preview-widget .eyebrow>span')).toHaveCSS('color','rgb(108, 74, 145)');await hub.getByRole('button',{name:'保存并同步',exact:true}).click();
 await page.screenshot({path:join(output,'heading-colors.png'),fullPage:true});await writeFile(join(output,'heading-checks.json'),JSON.stringify(checks,null,2));return [...checks,'custom-secondary-color-updates-component-name'];
}
