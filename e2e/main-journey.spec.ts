import { expect, test, type Page } from '@playwright/test';

/**
 * 主链路 E2E（阶段六 6.1）：登录 → 建待办 → AI 对话（mock SSE）。
 *
 * 只保主链路的理由：E2E 全覆盖维护成本爆炸；AI 真实调用既慢又不稳定
 * （成本 + 随机性双重问题）。AI 段在 Playwright 网络层拦截 /api/chat
 * 返回合成 SSE 帧——前端 chat-stream.ts 的分帧/分发逻辑被真实执行，
 * mock 的是外部依赖而非被测代码。
 */

/** 与 /api/chat 真实事件协议一致的合成 SSE 流（chat → delta → tool → delta → done） */
const MOCK_CHAT_ID = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const MOCK_SSE_BODY = [
  `data: ${JSON.stringify({ type: 'chat', chatId: MOCK_CHAT_ID })}`,
  `data: ${JSON.stringify({ type: 'delta', content: '好的，已为你' })}`,
  `data: ${JSON.stringify({
    type: 'tool',
    name: 'create_todo',
    args: { title: '写周报' },
    ok: true,
  })}`,
  `data: ${JSON.stringify({ type: 'delta', content: '创建待办「写周报」。' })}`,
  `data: ${JSON.stringify({ type: 'done', title: 'E2E 会话' })}`,
  '',
  '',
].join('\n\n');

/** 拦截聊天 API：SSE 流 + 消息历史（模拟服务端落库），不触碰真实 AI 服务 */
async function mockChatApi(page: Page) {
  const now = new Date().toISOString();
  // GET /api/chats/{id}：done 后前端会 refetch 历史并替换本地流式副本——
  // 该请求被发起本身即证明首条 chat 事件的 chatId 已被客户端持久化
  await page.route(`**/api/chats/${MOCK_CHAT_ID}`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        chat: {
          id: MOCK_CHAT_ID,
          title: 'E2E 会话',
          createdAt: now,
          updatedAt: now,
        },
        messages: [
          {
            id: 'm-user',
            role: 'user',
            content: '帮我创建一个写周报的待办',
            createdAt: now,
          },
          {
            id: 'm-assistant',
            role: 'assistant',
            content: '好的，已为你创建待办「写周报」。',
            createdAt: now,
          },
        ],
      }),
    }),
  );
  await page.route('**/api/chat', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/event-stream; charset=utf-8',
      body: MOCK_SSE_BODY,
    }),
  );
}

test('未登录访问仪表盘被重定向到登录页', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('heading', { name: '登录 AI 助理 Dashboard' })).toBeVisible();
});

test('主链路：登录 → 创建待办 → AI 对话', async ({ page }) => {
  // ── Act 1：开发登录（Auth.js v5 credentials + server action 表单）──
  await page.goto('/login');
  await page.getByRole('button', { name: '开发登录（本地免 GitHub 凭据）' }).click();
  await expect(page).toHaveURL(/\/(\?.*)?$/);
  await expect(page.getByRole('heading', { name: '概览' })).toBeVisible();

  // ── Act 2：创建待办 → 详情编辑 → 勾选完成 → 日历标记 → 删除（乐观更新走 TanStack Query 真实链路）──
  await page.goto('/todos');
  // 本地时区的今天，格式对齐 <input type="date"> 的 yyyy-MM-dd
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  await page.getByLabel('待办标题').fill('E2E 主链路待办');
  await page.getByLabel('优先级').selectOption('high');
  await page.getByLabel('截止日期').fill(todayStr);
  await page.getByRole('button', { name: '添加' }).click();
  const list = page.getByLabel('待办列表');
  await expect(list).toContainText('E2E 主链路待办');
  await expect(list).toContainText('高'); // 优先级标签渲染正确

  // 点击标题打开详情弹层 → 编辑标题 + 描述 → 保存 → 列表乐观更新反映新值
  await page.getByLabel('查看「E2E 主链路待办」详情').click();
  const dialog = page.getByRole('dialog', { name: '待办详情' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('标题').fill('E2E 主链路待办（已编辑）');
  await dialog.getByLabel('描述').fill('详情弹层编辑产生的描述');
  await dialog.getByRole('button', { name: '保存' }).click();
  await expect(dialog).toBeHidden();
  await expect(list).toContainText('E2E 主链路待办（已编辑）');

  // 受控 checkbox 的状态经 TanStack Query 异步变更，click 后用断言自动重试等待到位
  // （check() 内置的"点击后立即校验 state"与 React 受控更新存在竞态）
  await page.getByLabel('标记「E2E 主链路待办（已编辑）」为已完成').click();
  await expect(page.getByLabel('标记「E2E 主链路待办（已编辑）」为未完成')).toBeChecked();

  // 带截止日期的待办应在日历周视图今天格子中渲染为标记
  await page.goto('/calendar');
  const dueList = page.getByLabel(/到期的待办$/);
  await expect(dueList).toContainText('E2E 主链路待办（已编辑）');

  // 创建日程并关联该待办：事件卡应显示「待办：标题」徽标
  await page.getByLabel('日程标题').fill('E2E 关联日程');
  await page.getByLabel('开始时间').fill(`${todayStr}T18:00`);
  await page.getByLabel('结束时间').fill(`${todayStr}T19:00`);
  // 此时待办已是完成态，下拉选项带（已完成）后缀
  await page.getByLabel('关联待办').selectOption({ label: 'E2E 主链路待办（已编辑）（已完成）' });
  await page.getByRole('button', { name: '添加' }).click();
  await expect(page.getByText('E2E 关联日程')).toBeVisible();
  await expect(page.getByText('待办：E2E 主链路待办（已编辑）')).toBeVisible();

  // 点击事件标题打开详情弹层 → 编辑标题 → 保存 → 周视图乐观更新反映新标题
  await page.getByLabel('查看「E2E 关联日程」详情').click();
  const eventDialog = page.getByRole('dialog', { name: '日程详情' });
  await expect(eventDialog).toBeVisible();
  await eventDialog.getByLabel('标题').fill('E2E 关联日程（已改）');
  await eventDialog.getByRole('button', { name: '保存' }).click();
  await expect(eventDialog).toBeHidden();
  await expect(page.getByText('E2E 关联日程（已改）')).toBeVisible();

  // 待办详情弹层应列出已安排时段（新标题），且可解关联
  await page.goto('/todos');
  await page.getByLabel('查看「E2E 主链路待办（已编辑）」详情').click();
  await expect(dialog).toContainText('已安排时段');
  await expect(dialog).toContainText('E2E 关联日程（已改）');
  await dialog.getByLabel('取消关联日程「E2E 关联日程（已改）」').click();
  await expect(dialog).not.toContainText('E2E 关联日程');
  await dialog.getByRole('button', { name: '取消' }).click();
  await expect(dialog).toBeHidden();

  await page.getByLabel('删除待办「E2E 主链路待办（已编辑）」').click();
  await expect(page.getByText('E2E 主链路待办（已编辑）')).toBeHidden();

  // ── Act 3：AI 对话（mock SSE）──
  await mockChatApi(page);
  await page.goto('/chat');
  const input = page.getByLabel('消息输入框');
  await expect(input).toBeVisible(); // 假 key 让服务端走 ChatClient 分支而非降级态

  await input.fill('帮我创建一个写周报的待办');
  await page.getByLabel('发送').click();

  // 用户消息回显 + 两段 delta 拼接后的完整助手回复 → SSE 分帧解析正确；
  // done 后历史替换本地副本，此处可见即证明历史 refetch（带 chatId）成功。
  // 工具卡片是流式瞬态 UI（历史不持久化 tool 事件），协议解析由 chat-stream 单测覆盖
  await expect(page.getByText('帮我创建一个写周报的待办')).toBeVisible();
  await expect(page.getByText('已为你创建待办「写周报」。')).toBeVisible();
});
