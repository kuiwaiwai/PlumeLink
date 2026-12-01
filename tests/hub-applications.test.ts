import { afterEach, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref, type EffectScope } from 'vue';
import { invoke } from '@tauri-apps/api/core';
import { invokeWithTimeout } from '../apps/desktop-ui/bridge';
import { notifyHubApplicationsChanged, useHubApplications } from '../apps/desktop-ui/composables/useHubApplications';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('../apps/desktop-ui/bridge', () => ({ invokeWithTimeout: vi.fn() }));
const scopes: EffectScope[] = [];
afterEach(() => { for (const scope of scopes.splice(0)) scope.stop(); vi.resetAllMocks(); });
function catalog() {
  const scope = effectScope();
  scopes.push(scope);
  const state = scope.run(() => useHubApplications(ref(true), ref('launcher')))!;
  return { state, scope };
}

it('rechecks changes received while a catalog request is pending', async () => {
  let finish!: (value: unknown) => void;
  vi.mocked(invokeWithTimeout).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  vi.mocked(invokeWithTimeout).mockResolvedValue([{ id: 'new', name: 'New' }]);
  const { state } = catalog();
  notifyHubApplicationsChanged();
  await nextTick();
  expect(invokeWithTimeout).toHaveBeenCalledTimes(1);
  finish([{ id: 'old', name: 'Old' }]);
  await vi.waitFor(() => expect(state.apps.value).toEqual([{ id: 'new', name: 'New' }]));
  expect(invokeWithTimeout).toHaveBeenCalledTimes(2);
});

it('requires a successful initial read before calculating newly added entries', async () => {
  vi.mocked(invokeWithTimeout).mockRejectedValueOnce(new Error('offline'));
  const { state } = catalog();
  await vi.waitFor(() => expect(state.issue.value).not.toBe(''));
  expect(state.loaded.value).toBe(false);
  await state.add('add');
  expect(invoke).not.toHaveBeenCalled();
  vi.mocked(invokeWithTimeout).mockResolvedValue([]);
  await state.reload();
  expect(state.loaded.value).toBe(true);
  vi.mocked(invoke).mockResolvedValue([{ id: 'new', name: 'New' }]);
  expect(await state.add('add')).toBe('new');
});

it('ignores a late read after disposal and does not start queued work', async () => {
  let finish!: (value: unknown) => void;
  vi.mocked(invokeWithTimeout).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  const { state, scope } = catalog();
  notifyHubApplicationsChanged();
  await nextTick();
  scope.stop();
  finish([{ id: 'late', name: 'Late' }]);
  await nextTick();
  expect(state.apps.value).toEqual([]);
  expect(invokeWithTimeout).toHaveBeenCalledTimes(1);
});

it('retains the last known catalog when a refresh fails', async () => {
  const entries = [{ id: 'existing', name: 'Existing' }];
  vi.mocked(invokeWithTimeout).mockResolvedValue(entries);
  const { state } = catalog();
  await vi.waitFor(() => expect(state.loaded.value).toBe(true));
  vi.mocked(invokeWithTimeout).mockRejectedValue(new Error('offline'));
  await state.reload();
  expect(state.apps.value).toEqual(entries);
  expect(state.issue.value).not.toBe('');
});
