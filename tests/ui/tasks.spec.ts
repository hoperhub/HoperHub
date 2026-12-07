import { createHash, randomUUID } from 'node:crypto';
import { expect, test, type BrowserContext } from '@playwright/test';
import mysql, { type RowDataPacket } from 'mysql2/promise';

const mysqlOptions = require('../../backend/src/mysql-options.cjs').mysqlOptions;

const { newSession } = require('../../backend/src/security.cjs');

async function session(db: mysql.Connection, context: BrowserContext, origin: string, role: string) {
  const { token, hash, nonce } = newSession();
  await db.execute(
    "INSERT INTO login_sessions (token_hash, user_id, csrf_nonce, expires_at) SELECT ?, id, ?, UTC_TIMESTAMP(3) + INTERVAL 10 MINUTE FROM users WHERE email = ?",
    [hash, nonce, role + '@example.test'],
  );
  await context.addCookies([{ name: 'hoper_session', value: token, url: origin, httpOnly: true, sameSite: 'Lax' }]);
}

test('giao việc từ hồ sơ, kiểm quyền, hoàn tất và cập nhật Dashboard', async ({ page, browser, baseURL }) => {
  const uri = process.env.HOPER_DATABASE_URL;
  if (!uri || !baseURL || process.env.HOPER_TRIAL_DEMO !== '1') throw new Error('Provide an isolated seeded hoper_test instance.');
  const url = new URL(uri);
  if (url.protocol !== 'mysql:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.pathname !== '/hoper_test' || url.search || url.hash) throw new Error('Test requires loopback hoper_test.');
  const student = randomUUID();
  const title = 'Xác nhận học bù ' + student.slice(0, 8);
  const due = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
  const db = await mysql.createConnection(mysqlOptions(uri));
  const receiver = await browser.newContext({ baseURL });
  const outsider = await browser.newContext({ baseURL });
  try {
    await session(db, page.context(), baseURL, 'ceo');
    await session(db, receiver, baseURL, 'admissions');
    await session(db, outsider, baseURL, 'teacher');
    expect((await page.request.get('/api/v1/auth/me')).status()).toBe(200);
    const [users] = await db.execute<RowDataPacket[]>(
      "SELECT id, role_id FROM users WHERE email IN ('admissions@example.test', 'teacher@example.test')",
    );
    const { value } = (await page.context().cookies()).find(cookie => cookie.name === 'hoper_session')!;

    const [sessions] = await db.execute<RowDataPacket[]>('SELECT user_id FROM login_sessions WHERE token_hash = ?', [
      createHash('sha256').update(value).digest(),
    ]);
    expect(sessions).toHaveLength(1);
    const admissions = users.find(user => user.role_id === 'admissions')!.id;
    const teacher = users.find(user => user.role_id === 'teacher')!.id;
    await db.execute('INSERT INTO students (id, name, owner_id) VALUES (?, ?, ?)', [student, title, admissions]);
    await page.goto('/hub/students/' + student);
    await page.getByRole('link', { name: 'Tạo công việc' }).click();
    await expect(page).toHaveURL(new RegExp('/hub/tasks\\?student=' + student));
    const form = page.locator('details.primary-action');
    await form.getByLabel('Tiêu đề').fill(title);
    await form.getByLabel('Người phụ trách').selectOption(admissions);
    await form.getByLabel('Hạn xử lý').fill(due);
    await form.getByRole('button', { name: 'Tạo công việc' }).click();
    const created = page.getByRole('link', { name: 'Mở công việc vừa tạo' });
    await expect(created).toBeVisible();
    const path = (await created.getAttribute('href'))!;
    const api = '/api/v1' + path.replace('/hub', '');
    const { csrf_token } = await (await page.request.get('/api/v1/auth/csrf')).json();
    const headers = { Origin: new URL(page.url()).origin, 'X-CSRF-Token': csrf_token };
    const denied = await page.request.post('/api/v1/tasks', {
      headers, data: { title, student_id: student, assignee_id: teacher },
    });
    expect(denied.status()).toBe(400);
    expect((await denied.json()).code).toBe('TASK_ASSIGNEE_UNAVAILABLE');

    const assignee = await receiver.newPage();
    await assignee.goto('/hub');
    const dueLink = assignee.getByRole('link', { name: /^Đến hạn hôm nay \(/ });
    await expect(dueLink).toHaveText('Đến hạn hôm nay (1)');
    await dueLink.click();
    await expect(assignee).toHaveURL(/due=today$/);
    await expect(assignee.getByRole('heading', { name: 'Hôm nay', exact: true })).toBeVisible();
    await assignee.setViewportSize({ width: 390, height: 844 });
    const task = assignee.getByRole('link', { name: title, exact: true });
    await task.click();
    const panel = assignee.getByRole('dialog', { name: 'Chi tiết công việc' });
    await expect(panel.getByRole('link', { name: 'Mở hồ sơ học viên' })).toHaveAttribute('href', '/hub/students/' + student);
    await assignee.keyboard.press('Escape');
    await expect(task).toBeFocused();
    await task.click();
    await panel.getByLabel('Trạng thái').selectOption('done');
    await panel.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(panel.getByText('Đã lưu công việc.')).toBeVisible();
    await panel.getByRole('tab', { name: 'Hoạt động' }).click();
    await expect(panel.getByText('Trạng thái: Hoàn tất')).toBeVisible();
    await panel.getByRole('button', { name: 'Đóng công việc' }).click();
    await expect(task).toHaveCount(0);
    await assignee.setViewportSize({ width: 1440, height: 900 });
    const sidebar = assignee.getByRole('navigation', { name: 'Điều hướng chính' });
    await sidebar.getByRole('link', { name: 'Đã hoàn thành', exact: true }).click();
    await expect(assignee).toHaveURL(/status=done$/);
    await expect(sidebar.getByRole('link', { name: 'Đã hoàn thành', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(task).toBeVisible();
    await task.click();
    await expect(panel).toBeVisible();
    await assignee.screenshot({ path: '.local/playwright/option-c/tasks-reference-1440.png', animations: 'disabled' });
    await assignee.goto('/hub');
    await expect(dueLink).toHaveText('Đến hạn hôm nay (0)');
    expect((await page.request.patch(api, {
      headers, data: { assignee_id: admissions, status: 'todo', due_on: due, version: 1 },
    })).status()).toBe(409);
    const unrelated = await outsider.newPage();
    await unrelated.goto('/teacher');
    expect((await unrelated.request.get(api)).status()).toBe(403);
    expect((await assignee.request.get('/api/v1/tasks?scope=all')).status()).toBe(403);

    await db.execute('UPDATE students SET owner_id = NULL WHERE id = ?', [student]);
    const detail = await assignee.request.get(api);
    expect(detail.status()).toBe(200);
    expect((await detail.json()).student_id).toBeNull();
    expect((await assignee.request.get('/api/v1/students/' + student)).status()).toBe(404);
    const reassign = await page.request.post('/api/v1/tasks', {
      headers, data: { title, student_id: student, assignee_id: admissions },
    });
    expect(reassign.status()).toBe(400);

    const overdue = await page.request.post('/api/v1/tasks', {
      headers, data: { title: 'Việc quá hạn thử nghiệm', assignee_id: admissions, due_on: '2000-01-01' },
    });
    expect(overdue.status()).toBe(201);
    await assignee.goto('/hub');
    await assignee.getByRole('link', { name: 'Quá hạn (1)', exact: true }).click();
    await expect(assignee.getByRole('link', { name: 'Việc quá hạn thử nghiệm', exact: true })).toBeVisible();

    await assignee.goto('/hub/tasks');
    const disclosure = assignee.locator('details.list-filter-disclosure');
    const filter = disclosure.locator('summary');
    const dueControl = disclosure.locator('select[name="due"]');
    await expect(dueControl).toBeHidden();
    await expect(assignee.getByRole('list', { name: 'Quá hạn', exact: true })).toBeVisible();
    await expect(assignee.getByRole('list', { name: 'Đã hoàn thành', exact: true })).toBeVisible();
    await assignee.getByRole('list', { name: 'Quá hạn', exact: true }).getByRole('link').click();
    await expect(panel.getByRole('heading', { name: 'Việc quá hạn thử nghiệm' })).toBeVisible();
    await assignee.screenshot({ path: '.local/playwright/option-c/tasks-grouped-1440.png', animations: 'disabled' });
    await panel.getByRole('button', { name: 'Đóng công việc' }).click();
    await filter.click();
    await dueControl.selectOption('overdue');
    await assignee.getByRole('button', { name: 'Áp dụng' }).click();
    await expect(dueControl).toBeHidden();
    await expect(assignee.getByRole('list', { name: 'Đã hoàn thành', exact: true })).toHaveCount(0);
  } finally {
    await Promise.all([db.end(), receiver.close(), outsider.close()]);
  }
});
