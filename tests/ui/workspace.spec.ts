import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { expect, test, type Page } from '@playwright/test';
import mysql from 'mysql2/promise';

const mysqlOptions = require('../../backend/src/mysql-options.cjs').mysqlOptions;
const password = process.env.HOPER_DEV_PASSWORD;
const uri = process.env.HOPER_DATABASE_URL;
const screenshots = '.local/playwright/option-c';
const sizes = [[1920, 1080], [1440, 900], [1366, 768], [1280, 800], [1024, 768], [768, 1024], [390, 844]];

test.beforeAll(async () => {
  if (!password || !uri || process.env.HOPER_TRIAL_DEMO !== '1') {
    throw new Error('Provide the isolated hoper_test connection, demo flag and seeded account password.');
  }
  const database = new URL(uri);
  if (database.protocol !== 'mysql:' || database.pathname !== '/hoper_test' || database.search || database.hash
    || !['127.0.0.1', 'localhost', '[::1]'].includes(database.hostname)) {
    throw new Error('UI tests require an isolated, loopback hoper_test database.');
  }
  await mkdir(screenshots, { recursive: true });
});

async function signIn(page: Page, role: 'admin' | 'ceo' | 'teacher' | 'admissions' | 'finance', email = role + '@example.test') {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill(password!);
  const submit = page.getByRole('button', { name: 'Đăng nhập' });
  await expect(submit).toBeEnabled();
  const login = page.waitForResponse(response => response.url().endsWith('/api/v1/auth/login') && response.request().method() === 'POST');
  await submit.click();
  expect((await login).status()).toBe(200);
  await expect(page).toHaveURL(role === 'teacher' ? /\/teacher$/ : /\/hub$/);
  const session = (await page.context().cookies()).find(cookie => cookie.name === 'hoper_session');
  if (!session) throw new Error('Fixture session missing.');
  const hash = createHash('sha256').update(session.value).digest();
  const db = await mysql.createConnection(mysqlOptions(uri));
  try {
    const [rows] = await db.execute<import('mysql2').RowDataPacket[]>('SELECT user_id FROM login_sessions WHERE token_hash=?', [hash]);
    expect(rows).toHaveLength(1);
  } finally { await db.end(); }
  await expect(page.getByRole('main')).toHaveCount(1);
}

async function snapshot(page: Page, name: string) {
  await page.screenshot({ path: screenshots + '/' + name + '.png', animations: 'disabled' });
}

async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test('manager navigates seven widths and opens students without losing list context', async ({ page }) => {
  await signIn(page, 'ceo');
  await expect(page.getByRole('heading', { name: 'Việc cần xử lý' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Lịch hôm nay', exact: true })).toBeVisible();
  const contrast = await page.locator('.workspace-frame').evaluate(frame => {
    const theme = getComputedStyle(frame);
    function ratio(first: string, second: string) {
      function luminance(token: string) {
        const hex = theme.getPropertyValue(token).trim().slice(1);
        const color = hex.length === 3 ? [...hex].map(digit => digit + digit).join('') : hex;
        const channels = [0, 2, 4].map(index => parseInt(color.slice(index, index + 2), 16) / 255);
        const [r, g, b] = channels.map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
        return .2126 * r + .7152 * g + .0722 * b;
      }
      const colors = [luminance(first), luminance(second)];
      return (Math.max(...colors) + .05) / (Math.min(...colors) + .05);
    }
    return {
      text: ratio('--text', '--surface'),
      muted: ratio('--muted', '--canvas'),
      button: ratio('--primary-text', '--brand'),
      input: ratio('--control-border', '--surface'),
      focus: ratio('--focus', '--surface'),
    };
  });
  expect(Math.min(contrast.text, contrast.muted, contrast.button)).toBeGreaterThanOrEqual(4.5);
  expect(Math.min(contrast.input, contrast.focus)).toBeGreaterThanOrEqual(3);
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await noOverflow(page);
    await snapshot(page, 'dashboard-' + width);
  }
  const drawerTrigger = page.getByRole('button', { name: 'Mở điều hướng' });
  await drawerTrigger.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Điều hướng Hoper Hub' })).toBeVisible();
  await snapshot(page, 'mobile-drawer');
  await page.keyboard.press('Escape');
  await expect(drawerTrigger).toBeFocused();
  await page.setViewportSize({ width: 1440, height: 900 });
  const collapse = page.getByRole('button', { name: 'Thu gọn thanh bên' });
  await collapse.click();
  await expect(page.getByRole('button', { name: 'Mở rộng thanh bên' })).toHaveAttribute('aria-expanded', 'false');
  const rail = page.getByRole('navigation', { name: 'Không gian làm việc' });
  await expect(rail.getByRole('link', { name: 'Học vụ', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Điều hướng chính' })).toHaveCount(0);
  await snapshot(page, 'desktop-rail');
  await page.getByRole('button', { name: 'Mở rộng thanh bên' }).click();
  await rail.getByRole('link', { name: 'Học vụ', exact: true }).click();
  await expect(page).toHaveURL(/\/hub\/students$/);
  const sidebar = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await expect(sidebar.getByRole('link', { name: 'Học viên', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(sidebar.getByRole('link', { name: 'Hóa đơn', exact: true })).toHaveCount(0);
  await snapshot(page, 'academic-sidebar');

  for (const path of ['/hub/parents', '/hub/teachers', '/hub/catalog', '/hub/classes', '/hub/enrollments', '/hub/schedule',
    '/hub/leads', '/hub/trials', '/hub/tuition-plans', '/hub/invoices', '/hub/payments', '/hub/reports?section=finance']) {
    await page.goto(path);
    await expect(page.locator('main .page-header h1')).toBeVisible();
    await expect(page.locator('main [aria-busy=true]')).toHaveCount(0);
    await noOverflow(page);
  }

  let release!: () => void;
  const delay = new Promise<void>(done => { release = done; });
  await page.route('**/api/v1/students', async route => {
    await delay;
    await route.fulfill({ status: 503, json: { code: 'SERVICE_UNAVAILABLE', requestId: 'ui-fixture' } });
  });
  await page.goto('/hub/students');
  const loadingRegion = page.locator('main [aria-busy=true]');
  await expect(loadingRegion.locator('.loading-state')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Đang tải…' })).toHaveCount(1);
  await expect(loadingRegion.getByRole('status')).toHaveCount(0);
  await snapshot(page, 'students-loading');
  release();
  const alert = page.getByRole('main').getByRole('alert');
  await expect(alert).toContainText('ui-fixture');
  await page.unroute('**/api/v1/students');
  await page.getByRole('button', { name: 'Tải lại' }).click();
  await expect(alert).toHaveCount(0);

  const name = 'Học viên kiểm thử ' + randomUUID().slice(0, 8);
  await page.getByText('Tạo học viên', { exact: true }).click();
  const form = page.locator('details[open] form');
  await expect(form.getByLabel('Tên', { exact: true })).toHaveAttribute('required', '');
  await snapshot(page, 'student-form');
  await form.getByLabel('Tên', { exact: true }).fill(name);
  await form.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  await snapshot(page, 'student-detail');
  await page.getByText('Sửa hồ sơ', { exact: true }).click();
  await page.locator('details[open] form').getByLabel('Tên', { exact: true }).fill(name + ' mới');
  await page.locator('details[open] form').getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByRole('heading', { name: name + ' mới', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Quay lại danh sách' }).click();
  await page.getByLabel('Tìm theo tên').fill(name);
  await page.getByRole('button', { name: 'Tìm kiếm' }).click();
  const table = page.getByRole('table', { name: 'Học viên' });
  const studentLink = table.getByRole('link', { name: name + ' mới', exact: true });
  await expect(studentLink).toBeVisible();
  await snapshot(page, 'students-table');
  await page.setViewportSize({ width: 1366, height: 768 });
  await studentLink.click();
  const detail = page.getByRole('dialog', { name: 'Hồ sơ học viên' });
  await expect(detail.getByRole('heading', { name: name + ' mới', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/hub\/students$/);
  await expect(page.getByLabel('Tìm theo tên')).toHaveValue(name);
  await expect(studentLink).toHaveAttribute('aria-current', 'true');
  await noOverflow(page);
  await snapshot(page, 'student-split-1366');
  const profileTab = detail.getByRole('tab', { name: 'Hồ sơ', exact: true });
  await profileTab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(detail.getByRole('tab', { name: 'Ghi danh', exact: true })).toBeFocused();
  await expect(detail.getByRole('tabpanel', { name: 'Ghi danh', exact: true })).toBeVisible();
  await page.keyboard.press('Home');
  await expect(profileTab).toBeFocused();
  await detail.getByText('Sửa hồ sơ', { exact: true }).click();
  await detail.getByLabel('Tên', { exact: true }).fill('Bản nháp kiểm thử');
  page.once('dialog', confirmation => confirmation.dismiss());
  await detail.getByRole('button', { name: 'Đóng hồ sơ' }).click();
  await expect(detail.getByLabel('Tên', { exact: true })).toHaveValue('Bản nháp kiểm thử');
  page.once('dialog', confirmation => confirmation.accept());
  await page.keyboard.press('Escape');
  await expect(detail).toHaveCount(0);
  await expect(studentLink).toBeFocused();
  await expect(page.getByLabel('Tìm theo tên')).toHaveValue(name);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(table.locator('tbody tr').first()).toHaveCSS('display', 'block');
  const row = table.getByRole('row').filter({ has: page.getByRole('link', { name: name + ' mới', exact: true }) });
  const rowHeader = await row.getByRole('rowheader').getAttribute('id');
  const stateHeader = await table.getByRole('columnheader', { name: 'Trạng thái' }).getAttribute('id');
  await expect(row.getByRole('cell', { name: 'Đang hoạt động' })).toHaveAttribute('headers', stateHeader + ' ' + rowHeader);
  await noOverflow(page);
  await snapshot(page, 'students-cards');
  await studentLink.click();
  await expect(detail.getByRole('link', { name: 'Mở hồ sơ đầy đủ' })).toHaveAttribute('href', /\/hub\/students\/.+/);
  await expect(page.locator('.detail-panel:modal')).toBeVisible();
  await snapshot(page, 'student-detail-mobile');
  await page.keyboard.press('Escape');
  await expect(studentLink).toBeFocused();
  await studentLink.click();
  await detail.getByRole('link', { name: 'Mở hồ sơ đầy đủ' }).click();
  await expect(page).toHaveURL(/\/hub\/students\/.+/);
  await expect(page.getByRole('heading', { name: name + ' mới', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Quay lại danh sách' }).click();
  await expect(page.getByLabel('Tìm theo tên')).toHaveValue(name);
  await page.getByLabel('Tìm theo tên').fill(randomUUID());
  await page.getByRole('button', { name: 'Tìm kiếm' }).click();
  await expect(page.getByText('Không tìm thấy kết quả.', { exact: true })).toBeVisible();
  await snapshot(page, 'students-empty');
  await page.getByRole('button', { name: 'Xóa bộ lọc' }).first().click();
  await expect(page.getByLabel('Tìm theo tên')).toHaveValue('');
});

test('admin retains accounts and business navigation; saves and restores fixture account status', async ({ page }) => {
  await signIn(page, 'admin');
  await expect(page.getByText('Tài khoản đang hoạt động', { exact: true })).toBeVisible();
  await snapshot(page, 'admin-dashboard-desktop');
  const navigation = page.getByRole('navigation', { name: 'Không gian làm việc' });
  await expect(navigation.getByRole('link', { name: 'Tuyển sinh', exact: true })).toBeVisible();
  await navigation.getByRole('link', { name: 'Quản trị', exact: true }).click();
  const form = page.getByRole('form', { name: 'admissions@example.test' });
  await expect(form.getByLabel('Trạng thái')).toHaveValue('active');
  await snapshot(page, 'accounts-desktop');
  await form.getByLabel('Trạng thái').selectOption('locked');
  await form.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(form.getByText('Đã khóa', { exact: true }).first()).toBeVisible();
  await expect(form.getByRole('status')).toHaveText('Đã lưu.');
  await form.getByLabel('Trạng thái').selectOption('active');
  await form.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(form.locator('.status-badge')).toHaveText('Đang hoạt động');
  await page.locator('.workspace-account summary').click();
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/hub/accounts');
  await expect(page).toHaveURL(/\/login$/);
});

test('teacher can open scoped calendar and trial filter; protected Hub stays denied', async ({ page }) => {
  await signIn(page, 'teacher');
  await expect(page.getByRole('heading', { name: 'Buổi tiếp theo' })).toBeVisible();
  await snapshot(page, 'teacher-dashboard');
  for (const path of ['/teacher/schedule', '/teacher/classes', '/teacher/profile']) {
    await page.goto(path);
    await expect(page.locator('main .page-header h1')).toBeVisible();
  }
  await page.goto('/teacher/schedule');
  await expect(page.getByRole('heading', { name: 'Lịch theo ngày' })).toBeVisible();
  await snapshot(page, 'teacher-schedule');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/teacher/trials');
  const trigger = page.getByRole('button', { name: 'Bộ lọc', exact: true });
  await trigger.click();
  await expect(page.getByRole('dialog', { name: 'Bộ lọc lịch học thử' })).toBeVisible();
  await snapshot(page, 'trial-filters');
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await noOverflow(page);
  await page.goto('/hub/payments');
  await expect(page.getByRole('heading', { name: 'Bạn không có quyền vào trang này' })).toBeVisible();
});

test('public intake and browser attendance complete the CRM and finance journey', async ({ page }) => {
  // Verify the service points to the isolated fixture before the anonymous write.
  await signIn(page, 'admissions');
  await page.context().clearCookies();
  await page.goto('/vi/trial');
  await expect(page.getByText('Biểu mẫu kiểm thử.', { exact: false })).toBeVisible();
  const fixture = randomUUID().slice(0, 8);
  await page.locator('[name=contact]').fill('Liên hệ kiểm thử ' + fixture);
  await page.locator('[name=channel]').fill('ui-' + fixture + '@example.test');
  await page.locator('[name=consent_accepted]').check();
  await page.getByRole('button', { name: 'Gửi yêu cầu' }).click();
  await expect(page.getByRole('heading', { name: 'Đã tiếp nhận yêu cầu' })).toBeVisible();
  await expect(page.locator('.trial-receipt strong')).toHaveText(/^TR-/);
  const reference = (await page.locator('.trial-receipt strong').textContent())!;
  await page.goto('/en/trial');
  await expect(page.locator('[lang=en]')).toBeVisible();

  const child = spawn(process.execPath, ['backend/test/journey-smoke.mjs'], {
    env: { ...process.env, HOPER_E2E_REFERENCE: reference },
    stdio: ['ignore', 'pipe', 'inherit'],
    windowsHide: true,
  });
  type Stage = { stage: string; teacherPath?: string; studentName?: string; financeEmail?: string; invoiceId?: string; paymentId?: string };
  const stages: Stage[] = [];
  const output = createInterface({ input: child.stdout });
  output.on('line', line => {
    if (line.startsWith('{')) stages.push(JSON.parse(line) as Stage);
  });
  let exit: number | null | undefined;
  child.on('exit', code => { exit = code; });
  try {
    await expect.poll(() => stages.some(stage => stage.stage === 'browser-attendance') || exit !== undefined, { timeout: 25_000 }).toBe(true);
    const attendance = stages.find(stage => stage.stage === 'browser-attendance');
    expect(attendance, 'API journey must provide an attendance checkpoint').toBeDefined();
    await signIn(page, 'teacher');
    await page.goto(attendance!.teacherPath!);
    await expect(page.getByRole('heading', { name: 'Điểm danh' })).toBeVisible();
    await page.getByRole('combobox', { name: attendance!.studentName!, exact: true }).selectOption('PRESENT');
    await page.getByRole('button', { name: 'Lưu điểm danh' }).click();
    await expect(page.getByText('Đã lưu điểm danh.')).toBeVisible();
    await page.getByText('Sửa ghi chú', { exact: true }).click();
    await page.locator('details[open] textarea').fill('Fictional journey lesson');
    await page.getByRole('button', { name: 'Lưu ghi chú' }).click();
    await expect(page.getByText('Đã lưu ghi chú.')).toBeVisible();
    await snapshot(page, 'attendance');
    await expect.poll(() => exit, { timeout: 25_000 }).toBe(0);
    const result = stages.find(stage => stage.stage === 'passed');
    expect(result).toBeDefined();
    await page.context().clearCookies();
    await signIn(page, 'finance', attendance!.financeEmail);
    await page.goto('/hub/invoices/' + result!.invoiceId);
    await expect(page.getByText('800.000 VND', { exact: true }).first()).toBeVisible();
    await snapshot(page, 'invoice-detail');
    await page.goto('/hub/payments/' + result!.paymentId);
    await expect(page.getByText('Đã xác nhận', { exact: true }).first()).toBeVisible();
    await page.goto('/hub/reports?section=finance');
    await expect(page.getByText('400.000 VND', { exact: true }).first()).toBeVisible();
    await snapshot(page, 'finance-report');
  } finally {
    output.close();
    if (exit === undefined) child.kill();
  }
});
