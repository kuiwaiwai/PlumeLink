import {readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {generateHubLayout} from './generate-hub-layout.mjs';
import {generateHubDesign} from './generate-hub-design.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const javaPath=resolve(root,'android-app/app/src/main/java/com/kuiwaiwai/plumelink/HubComponentCatalog.java');
const fail=message=>{throw new Error('Invalid HuB catalog: '+message);};
const size=value=>typeof value==='string'&&/^[1-8]x[1-8]$/.test(value)&&(Number(value[0])<=4||Number(value[2])<=4);
export async function generateHubCatalog({check=false}={}){
 await generateHubLayout({check});
 await generateHubDesign({check});
 const catalog=JSON.parse(await readFile(resolve(root,'shared/hub/catalog.json'),'utf8'));
 if(catalog.version!==1||!catalog.kinds||!catalog.layouts||!Array.isArray(catalog.styles)||catalog.styles.length<1||catalog.styles.length>128)fail('root');
 const icons=JSON.parse(await readFile(resolve(root,'shared/hub/icon-catalog.json'),'utf8'));
 if(Object.entries(icons).some(([key,value])=>!(/^[a-z]+$/.test(key))||typeof value!=='string'))fail('icons');
 const kinds=Object.keys(catalog.kinds),seen=new Set();
 const lines=[];
 for(const style of catalog.styles){
  const layout=catalog.layouts[style.layout];
  if(typeof style.id!=='string'||!/^[a-z]+-[a-z]+$/.test(style.id)||style.id.length>32||seen.has(style.id))fail('style ID');
  seen.add(style.id);
  if(!kinds.includes(style.kind)||!layout||layout.kind!==style.kind||!size(style.size))fail(style.id+' structure');
  if(!Number.isInteger(layout.minWidth)||layout.minWidth<1||layout.minWidth>512||!Number.isInteger(layout.minHeight)||layout.minHeight<1||layout.minHeight>512)fail(style.id+' bounds');
  if(!Array.isArray(layout.recommendedSizes)||layout.recommendedSizes.length<1||layout.recommendedSizes.length>32||layout.recommendedSizes.some(s=>!size(s))||!layout.recommendedSizes.includes(style.size))fail(style.id+' sizes');
  const args=[style.id,style.kind,style.layout].map(JSON.stringify).join(', '),sizes=layout.recommendedSizes.map(JSON.stringify).join(', ');
  lines.push(`        new Definition(${args}, ${layout.minWidth}, ${layout.minHeight}, new String[]{${sizes}})`);
 }
 const hash=createHash('sha256').update(JSON.stringify(catalog)).digest('hex');
 const source=`package com.kuiwaiwai.plumelink;

import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

// Generated from shared/hub/catalog.json.
final class HubComponentCatalog {
    static final String REVISION = "${hash}";
    static boolean legacy(String id){return java.util.Arrays.asList("metric-value","metric-edge","metric-ring","clock-editorial","clock-stack","clock-dial","media-transport","media-split","media-focus","volume-rocker","volume-strip","volume-column","action-tile","action-capsule","action-icon","text-note","text-heading","text-label").contains(id);}
    static boolean icon(String id){return java.util.Arrays.asList(${Object.keys(icons).map(JSON.stringify).join(',')}).contains(id);}
    static final class Definition {
        final String id,kind,layout;
        final int minimumWidth,minimumHeight;
        final List<String> recommendedSizes;
        Definition(String id,String kind,String layout,int width,int height,String[] sizes){
            this.id=id;this.kind=kind;this.layout=layout;minimumWidth=width;minimumHeight=height;
            recommendedSizes=Collections.unmodifiableList(Arrays.asList(sizes));
        }
    }
    private static final Map<String,Definition> STYLES=create();
    private static Map<String,Definition> create(){
        Map<String,Definition> styles=new HashMap<>();
        Definition[] definitions={
${lines.join(',\n')}
        };
        for(Definition definition:definitions)styles.put(definition.id,definition);
        return Collections.unmodifiableMap(styles);
    }
    static Definition get(String id){return STYLES.get(id);}
    static boolean contains(String id){return STYLES.containsKey(id);}
    static boolean matches(String kind,String id){Definition definition=get(id);return definition!=null&&definition.kind.equals(kind);}
    private HubComponentCatalog(){}
}
`;
 let old='';try{old=await readFile(javaPath,'utf8');}catch(error){if(error.code!=='ENOENT')throw error;}
 if(old.replace(/\r\n/g,'\n')===source)return {changed:false,count:seen.size,revision:hash};
 if(check)throw new Error('HuB component catalog is out of date. Run npm run generate:hub-catalog.');
 await writeFile(javaPath,source);return {changed:true,count:seen.size,revision:hash};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=await generateHubCatalog({check:process.argv.includes('--check')});
 console.log(`HuB catalog ${process.argv.includes('--check')?'verified':'generated'} (${result.count} styles).`);
}
