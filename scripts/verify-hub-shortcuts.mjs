import assert from 'node:assert/strict';
import { expect } from '@playwright/test';
import { join } from 'node:path';

export async function verifyHubShortcuts(page, output) {
  const checks = [];
  await page.setViewportSize({ width: 1120, height: 900 });
  await page.locator('.desktop-sidebar').getByRole('button', { name: 'HuB', exact: true }).click();
  const hub = page.locator('.hub-workspace');
  const properties = hub.locator('.hub-properties');
  await hub.getByRole('button', { name: '新建方案', exact: true }).first().click();
  await hub.locator('.hub-preview-widget').nth(7).click();
  const picker = properties.locator('.application-picker');
  const select = picker.getByLabel('电脑快捷入口', { exact: true });
  await expect(select).toBeEnabled();
  await expect(select.locator('option')).toHaveCount(1);
  await expect(picker.getByText('添加应用或文件夹，然后选择要绑定的电脑快捷入口。')).toBeVisible();

  await picker.getByRole('button', { name: '添加应用', exact: true }).click();
  await expect(select).toHaveValue('a'.repeat(32));
  await expect(select.locator('option:checked')).toHaveText('Sample App');
  await hub.getByRole('button', { name: '保存并同步', exact: true }).click();
  assert.equal(await page.evaluate(() => window.__hubLibrary.plans[0].document.pages[0].widgets[7].options.launchItems[0].application), 'a'.repeat(32));
  checks.push('empty-launcher-adds-application-and-saves-binding');

  await page.evaluate(() => window.__cancelFolderPicker = true);
  await picker.getByRole('button', { name: '添加文件夹', exact: true }).click();
  await expect(select).toBeEnabled();
  await expect(select).toHaveValue('a'.repeat(32));
  await expect(select.locator('option')).toHaveCount(2);
  await page.evaluate(() => window.__cancelFolderPicker = false);
  await picker.getByRole('button', { name: '添加文件夹', exact: true }).click();
  await expect(select).toHaveValue('b'.repeat(32));
  checks.push('cancel-keeps-binding-and-folder-add-selects-new-entry');

  await page.evaluate(() => window.__failApplicationAdd = true);
  await picker.getByRole('button', { name: '添加应用', exact: true }).click();
  await expect(picker.getByRole('alert')).toBeVisible();
  await expect(select).toBeEnabled();
  await expect(select).toHaveValue('b'.repeat(32));
  await page.evaluate(() => { window.__failApplicationAdd = false; window.__failHubApplications = true; });
  await picker.getByRole('button', { name: '重新读取快捷入口', exact: true }).click();
  await expect(picker.getByRole('alert')).toContainText('快捷入口读取失败');
  await expect(select.locator('option')).toHaveCount(3);
  await page.evaluate(() => window.__failHubApplications = false);
  await picker.getByRole('button', { name: '重新读取快捷入口', exact: true }).click();
  await expect(picker.getByRole('alert')).toHaveCount(0);
  checks.push('add-and-refresh-errors-preserve-selection-and-recover');

  for (const width of [480, 760, 1120]) {
    await page.setViewportSize({ width, height: 900 });
    await select.scrollIntoViewIfNeeded();
    assert(await picker.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  }
  await page.screenshot({ path: join(output, 'hub-launcher-picker.png'), fullPage: true });
  await hub.getByRole('button', { name: '保存并同步', exact: true }).click();
  await page.locator('.desktop-sidebar nav button').last().click();
  const settings = page.locator('#pc-shortcuts');
  if (!await settings.evaluate(el => el.open)) await settings.locator('summary').click();
  await expect(settings.locator('li')).toHaveCount(2);
  await settings.getByRole('button', { name: '移除 工作资料 (Q4) & Notes', exact: true }).click();
  await page.locator('.desktop-sidebar').getByRole('button', { name: 'HuB', exact: true }).click();
  await expect(select.locator('option:checked')).toHaveText('入口已不可用');
  await select.selectOption('a'.repeat(32));
  await hub.getByRole('button', { name: '保存并同步', exact: true }).click();
  checks.push('settings-catalog-synchronizes-and-removed-binding-is-explicit');

  await hub.locator('.hub-preview-widget').nth(6).click();
  const types = properties.getByLabel('操作类型', { exact: true });
  await types.first().selectOption('launch');
  const actionPicker = properties.locator('.application-picker').first();
  const actionSelect = actionPicker.getByLabel('电脑快捷入口', { exact: true });
  await expect(actionSelect).toBeEnabled();
  await actionSelect.selectOption('a'.repeat(32));
  await actionPicker.getByRole('button', { name: '添加文件夹', exact: true }).click();
  await expect(actionSelect).toHaveValue('b'.repeat(32));
  await hub.getByRole('button', { name: '保存并同步', exact: true }).click();
  assert.equal(await page.evaluate(() => window.__hubLibrary.plans[0].document.pages[0].widgets[6].options.actionKeys[0].steps[0].command.id), 'b'.repeat(32));
  checks.push('action-deck-launch-command-adds-and-saves-folder-binding');
  return checks;
}
