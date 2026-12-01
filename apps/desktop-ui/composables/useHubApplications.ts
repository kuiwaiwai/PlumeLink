import { onScopeDispose, ref, watch, type Ref } from 'vue';
import { invoke } from '@tauri-apps/api/core';
import { invokeWithTimeout } from '../bridge';
import { errorText } from '../../../shared/format';
import { displayMessage, t } from '../../../shared/i18n';

type Application = { id: string; name: string };
export const applicationCatalogRevision = ref(0);
export function notifyHubApplicationsChanged() { applicationCatalogRevision.value++; }

export function useHubApplications(active: Readonly<Ref<boolean>>, kind: Readonly<Ref<string | undefined>>) {
  const apps = ref<Application[]>([]);
  const issue = ref('');
  const loading = ref(false);
  const adding = ref(false);
  const loaded = ref(false);
  let epoch = 0;
  let pending = false;
  let disposed = false;

  async function reload() {
    if (disposed || !active.value) return;
    if (loading.value || adding.value) { pending = true; return; }
    pending = false;
    const mark = ++epoch;
    loading.value = true;
    issue.value = '';
    try {
      const value = await invokeWithTimeout<Application[]>('application_action', { action: 'list' });
      if (mark === epoch) { apps.value = value; loaded.value = true; }
    } catch {
      if (mark === epoch) issue.value = t('快捷入口读取失败，请重试。');
    } finally {
      if (mark === epoch) {
        loading.value = false;
        if (pending) void reload();
      }
    }
  }

  async function add(action: 'add' | 'add-folder') {
    if (disposed || !active.value || !loaded.value || loading.value || adding.value) return;
    const existing = new Set(apps.value.map(app => app.id));
    const mark = ++epoch;
    adding.value = true;
    issue.value = '';
    try {
      const value = await invoke<Application[]>('application_action', { action });
      notifyHubApplicationsChanged();
      if (mark === epoch) {
        apps.value = value;
        return value.find(app => !existing.has(app.id))?.id;
      }
    } catch (reason) {
      if (mark === epoch) issue.value = displayMessage(errorText(reason, t('快捷入口操作失败')));
    } finally {
      adding.value = false;
      if (pending) void reload();
    }
  }

  watch([active, kind, applicationCatalogRevision], ([shown, type]) => {
    if (shown && (type === 'action' || type === 'launcher')) void reload();
    else {
      epoch++;
      loading.value = false;
      pending = false;
    }
  }, { immediate: true });
  onScopeDispose(() => { disposed = true; epoch++; });
  return { apps, issue, loading, adding, loaded, reload, add };
}
