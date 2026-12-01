import {readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export async function generateHubLayout({check=false}={}){
 const policy=JSON.parse(await readFile(resolve(root,'shared/hub/layout-policy.json'),'utf8'));
 const catalog=JSON.parse(await readFile(resolve(root,'shared/hub/catalog.json'),'utf8'));
 if(policy.version!==1||!policy.tokens||!policy.structures)throw new Error('Invalid HuB layout policy');
 const fields=['inset','widthScale','heightScale','maximumReading','primaryHeight'];
 for(const [id,p] of Object.entries(policy.structures))if(!catalog.layouts[id]||fields.some(key=>typeof p[key]!=='number'||!Number.isFinite(p[key])||p[key]<=0||p[key]>512))throw new Error('Invalid HuB structure: '+id);
 if(Object.keys(catalog.layouts).some(id=>!policy.structures[id]))throw new Error('Missing HuB structure');
 if(Object.values(policy.tokens).some(value=>!Number.isInteger(value)||value<1||value>128))throw new Error('Invalid HuB layout tokens');
 const hash=createHash('sha256').update(JSON.stringify(policy)).digest('hex');
 const source=`package com.kuiwaiwai.plumelink;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

// Generated from shared/hub/layout-policy.json.
final class HubLayoutPolicy {
    static final String REVISION = "${hash}";
${Object.entries(policy.tokens).map(([key,value])=>`    static final int ${key.replace(/[A-Z]/g,letter=>'_'+letter).toUpperCase()} = ${value};`).join('\n')}
    static final class Structure {
        final float inset,widthScale,heightScale,maximumReading,primaryHeight;
        Structure(float inset,float widthScale,float heightScale,float maximumReading,float primaryHeight){
            this.inset=inset;this.widthScale=widthScale;this.heightScale=heightScale;this.maximumReading=maximumReading;this.primaryHeight=primaryHeight;
        }
    }
    private static final Map<String,Structure> STRUCTURES=create();
    private static Map<String,Structure> create(){
        Map<String,Structure> structures=new HashMap<>();
${Object.entries(policy.structures).map(([id,p])=>`        structures.put(${JSON.stringify(id)},new Structure(${fields.map(key=>p[key]+'f').join(',')}));`).join('\n')}
        return Collections.unmodifiableMap(structures);
    }
    static String layout(String variant){HubComponentCatalog.Definition definition=HubComponentCatalog.get(variant);return definition==null?"metric.reading":definition.layout;}
    static Structure get(String layout){Structure structure=STRUCTURES.get(layout);return structure==null?STRUCTURES.get("metric.reading"):structure;}
    private HubLayoutPolicy(){}
}
`;
 const path=resolve(root,'android-app/app/src/main/java/com/kuiwaiwai/plumelink/HubLayoutPolicy.java');
 let old='';try{old=await readFile(path,'utf8');}catch(error){if(error.code!=='ENOENT')throw error;}
 if(old.replace(/\r\n/g,'\n')!==source){if(check)throw new Error('HuB layout policy is out of date. Run npm run generate:hub-catalog.');await writeFile(path,source);}
 return {revision:hash};
}
