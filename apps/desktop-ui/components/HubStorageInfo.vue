<script setup lang="ts">
import {onMounted,ref,onScopeDispose} from 'vue';
import {invokeWithTimeout} from '../bridge';
import {t,displayMessage} from '../../../shared/i18n';
const props=defineProps<{protected:{kind:string;id:string}[]}>();
type Usage={bytes:number;count:number;reclaimableBytes:number;reclaimableCount:number;removedBytes:number};
const data=ref<{images:Usage;pets:Usage}>(),busy=ref(false),issue=ref('');let closed=false;
function bytes(value:number){return (value/1024/1024).toFixed(1)+' MB';}
async function load(clean=false){busy.value=true;issue.value='';try{const value=await invokeWithTimeout<{images:Usage;pets:Usage}>('hub_resource_action',{request:{action:clean?'cleanup':'storage-info',protected:props.protected}});if(closed)return;if(clean){await load(false);return;}data.value=value;}catch(error){if(!closed)issue.value=displayMessage(String(error));}finally{if(!closed)busy.value=false;}}
onMounted(()=>load());onScopeDispose(()=>closed=true);
</script>
<template><section class="hub-storage"><p>{{t('仅清理未被方案、伙伴库、当前编辑或撤销历史引用的素材，最近导入的素材会保留。')}}</p><template v-if="data"><dl><div><dt>{{t('图片素材')}}</dt><dd>{{data.images.count}} · {{bytes(data.images.bytes)}}</dd></div><div><dt>{{t('伙伴素材')}}</dt><dd>{{data.pets.count}} · {{bytes(data.pets.bytes)}}</dd></div><div><dt>{{t('可清理空间')}}</dt><dd>{{bytes(data.images.reclaimableBytes+data.pets.reclaimableBytes)}}</dd></div></dl><button :disabled="busy||data.images.reclaimableCount+data.pets.reclaimableCount===0" @click="load(true)">{{t('清理未使用素材')}}</button></template><p v-if="issue" role="alert" class="error">{{issue}}</p></section></template>
<style scoped>.hub-storage{display:grid;gap:14px}.hub-storage p{font-size:13px;line-height:1.6;color:var(--muted);margin:0}.hub-storage dl{display:grid;gap:0;margin:0}.hub-storage dl>div{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px;border-bottom:1px solid var(--border)}.hub-storage dt{color:var(--muted)}.hub-storage dd{margin:0;font-variant-numeric:tabular-nums}.hub-storage .error{color:var(--danger-text)}</style>
