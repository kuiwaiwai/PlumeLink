import { expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { join } from 'node:path';

export async function verifyHubManagement(page, output) {
  const checks = [];
  await page.setViewportSize({ width: 1120, height: 900 });
  const navigation = page.locator('.desktop-sidebar');
  await navigation.getByRole('button', { name: 'HuB', exact: true }).click();
  const hub = page.locator('.hub-workspace');
  const properties = hub.locator('.hub-properties');
  const dialog = page.getByRole('dialog');
  const button = name => hub.getByRole('button', { name, exact: true });
  await button('新建方案').first().click();
  const selector = properties.getByLabel('选择组件', { exact: true });
  const ids = await selector.locator('option').evaluateAll(options => options.map(option => option.value).filter(Boolean));
  await selector.selectOption(ids[3]);
  await properties.getByLabel('名称', { exact: true }).fill('管理验收CPU');
  await selector.selectOption(ids[4]);
  await selector.selectOption(ids[3]);
  await expect(properties.getByLabel('名称', { exact: true })).toHaveValue('管理验收CPU');
  await properties.getByLabel('名称', { exact: true }).fill('');
  await selector.selectOption(ids[4]);
  await expect(selector).toHaveValue(ids[3]);
  await expect(hub.getByRole('alert')).toBeVisible();
  await properties.getByLabel('名称', { exact: true }).fill('管理验收CPU');
  await selector.selectOption(ids[4]);
  checks.push('direct-widget-switch-preserves-drafts-and-blocks-invalid-names');

  await button('管理组件').click();
  await dialog.getByLabel('组件类型', { exact: true }).selectOption('media');
  await expect(dialog.locator('.hub-managed-widget')).toHaveCount(1);
  await dialog.getByLabel('搜索组件', { exact: true }).fill('not-matched');
  await expect(dialog.locator('.hub-managed-widget')).toHaveCount(0);
  await dialog.getByRole('button', { name: '清除筛选', exact: true }).click();
  await expect(dialog.locator('.hub-managed-widget')).toHaveCount(8);
  await page.keyboard.press('Escape');
  checks.push('widget-manager-combines-type-and-text-filters-and-clears-them');

  await button('新建页面').click();
  await button('页面设置').click();
  await dialog.getByRole('button', { name: '删除页面', exact: true }).click();
  await expect(dialog).toContainText('及其 0 个组件');
  await dialog.getByRole('button', { name: '取消', exact: true }).click();
  await expect(dialog.getByLabel('刷新间隔', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: '删除页面', exact: true }).click();
  await dialog.getByRole('button', { name: '删除页面', exact: true }).click();
  await expect(hub.getByLabel('页面', { exact: true }).locator('option')).toHaveCount(1);
  await button('撤销修改').click();
  await expect(hub.getByLabel('页面', { exact: true }).locator('option')).toHaveCount(2);
  await button('重做修改').click();
  checks.push('page-delete-confirms-count-cancels-and-remains-undoable');

  async function plans() {
    await hub.getByLabel('方案操作', { exact: true }).click();
    await button('管理方案').click();
  }
  await plans();
  await dialog.getByRole('button', { name: '复制方案 新方案', exact: true }).click();
  await dialog.getByRole('button', { name: '复制方案 新方案', exact: true }).click();
  await expect(dialog.locator('.hub-managed-widget')).toHaveCount(3);
  const names = await dialog.locator('.hub-managed-open strong').allTextContents();
  assert.equal(new Set(names).size, 3);
  await dialog.getByLabel('搜索方案', { exact: true }).fill('副本 2');
  await expect(dialog.locator('.hub-managed-widget')).toHaveCount(1);
  await dialog.getByLabel('搜索方案', { exact: true }).fill('');
  await dialog.getByRole('button', { name: '删除方案 新方案 副本 2', exact: true }).click();
  await expect(dialog.locator('.hub-confirm-name')).toHaveText('新方案 副本 2');
  await page.keyboard.press('Escape');
  await expect(hub.getByLabel('方案', { exact: true }).locator('option')).toHaveCount(3);
  await plans();
  await dialog.getByRole('button', { name: '删除方案 新方案 副本 2', exact: true }).click();
  await dialog.getByRole('button', { name: '删除方案', exact: true }).click();
  await expect(hub.getByLabel('方案', { exact: true }).locator('option')).toHaveCount(2);
  await button('撤销修改').click();
  await expect(hub.getByLabel('方案', { exact: true }).locator('option')).toHaveCount(3);
  await button('保存并同步').click();
  checks.push('layout-manager-search-unique-copies-named-delete-cancel-and-undo');

  await hub.getByLabel('方案操作',{exact:true}).click();await button('重命名方案').click();await dialog.getByLabel('方案名称',{exact:true}).fill('🙂'.repeat(24));await dialog.getByRole('button',{name:'保存',exact:true}).click();
  await hub.getByLabel('方案操作',{exact:true}).click();await button('复制方案').click();await button('保存并同步').click();const copied=await page.evaluate(()=>window.__hubLibrary.plans.map(plan=>plan.name));
  for(const name of copied){assert(name.length<=48);assert.equal(new TextDecoder().decode(new TextEncoder().encode(name)),name);}checks.push('emoji-layout-name-copy-remains-well-formed-and-saves');

  for (const [language, labels] of [
    ['zh-CN', ['方案操作', '管理方案', '搜索方案']],
    ['zh-TW', ['方案操作', '管理方案', '搜尋方案']],
    ['en', ['Layout actions', 'Manage layouts', 'Search layouts']],
  ]) {
    await navigation.locator('nav button').last().click();
    await page.locator('#desktop-language').selectOption(language);
    await navigation.getByRole('button', { name: 'HuB', exact: true }).click();
    await hub.getByLabel(labels[0], { exact: true }).click();
    await hub.getByRole('button', { name: labels[1], exact: true }).click();
    await expect(dialog.getByLabel(labels[2], { exact: true })).toBeVisible();
    for (const width of [480, 760, 1120]) {
      await page.setViewportSize({ width, height: 900 });
      assert(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    }
    await page.screenshot({ path: join(output, 'layout-manager-' + language + '.png') });
    await page.keyboard.press('Escape');
  }
  checks.push('three-language-layout-manager-without-overflow-at-three-widths');
  return checks;
}
