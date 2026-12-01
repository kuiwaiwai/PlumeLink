<script setup lang="ts">
import { computed } from 'vue';
import { Folder, Monitor, RefreshCw } from '@lucide/vue';
import { t } from '../../../shared/i18n';
import { useHubApplications } from '../composables/useHubApplications';

const props = defineProps<{ modelValue: string; active?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
const catalog = useHubApplications(computed(() => props.active !== false), computed(() => 'launcher'));
const { apps, issue, loading, adding, loaded } = catalog;
const busy = computed(() => loading.value || adding.value);
async function add(action: 'add' | 'add-folder') {
  const id = await catalog.add(action);
  if (id) emit('update:modelValue', id);
}
</script>
<template>
  <div class="application-picker" :aria-busy="busy">
    <label>{{ t('电脑快捷入口') }}
      <select :aria-label="t('电脑快捷入口')" :value="modelValue" :disabled="busy" @change="emit('update:modelValue', ($event.target as HTMLSelectElement).value)">
        <option value="">{{ t(loading ? '正在读取…' : '未配置') }}</option>
        <option v-if="modelValue && !apps.some(app => app.id === modelValue)" :value="modelValue">{{ t(!loaded || loading || issue ? '入口状态待确认' : '入口已不可用') }}</option>
        <option v-for="app in apps" :key="app.id" :value="app.id">{{ app.name }}</option>
      </select>
    </label>
    <p v-if="!apps.length && !busy && !issue">{{ t('添加应用或文件夹，然后选择要绑定的电脑快捷入口。') }}</p>
    <div class="picker-actions">
      <button type="button" :disabled="busy || !loaded || apps.length >= 32" @click="add('add')"><Monitor aria-hidden="true" />{{ t('添加应用') }}</button>
      <button type="button" :disabled="busy || !loaded || apps.length >= 32" @click="add('add-folder')"><Folder aria-hidden="true" />{{ t('添加文件夹') }}</button>
      <button type="button" :disabled="busy" :aria-label="t('重新读取快捷入口')" :title="t('重新读取快捷入口')" @click="catalog.reload"><RefreshCw aria-hidden="true" /></button>
    </div>
    <p v-if="issue" class="error" role="alert">{{ issue }}</p>
    <p v-else-if="apps.length >= 32">{{ t('最多添加 32 个快捷入口') }}</p>
  </div>
</template>
<style scoped>
.application-picker { display: grid; gap: 8px; min-width: 0; }
label { display: grid; gap: 6px; font-size: 13px; }

.picker-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 36px; }
svg { width: 16px; height: 16px; flex: none; }
p { margin: 0; font-size: 12px; line-height: 1.6; color: var(--muted); overflow-wrap: anywhere; }
.error { color: var(--danger-text); }
</style>
