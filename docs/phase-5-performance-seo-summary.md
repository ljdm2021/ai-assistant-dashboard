# 阶段 5：性能与 SEO 冲刺 总结

> 对应计划：[02-ai-assistant-dashboard-detailed-plan.md](file:///d:/web/ai-assistant-dashboard/02-ai-assistant-dashboard-detailed-plan.md)
> 完成日期：2026-11-30
> 实际用时：1 天（计划 1 周；阶段 1~4 已把 RSC 直出、dynamic import、fetch 缓存做在前面，本阶段以"测量 + 查漏"为主）

## 1. 关键步骤回顾

| 步骤 | 计划内容 | 实际完成情况 | 与计划差异及原因 |
|---|---|---|---|
| 5.4 基线 | 优化前 Lighthouse（移动模拟） | ✅ 已完成 | 本地基线：三页面 performance 99~100（已近满分），真正的优化空间在 a11y 与包体积——如实记录，不做假优化 |
| 5.1 LCP | RSC 直出 + priority + next/font | ✅ 核查完成 | RSC 直出（阶段二起）、next/font 自托管（阶段一）早已就位；站内无栅格图片，LCP 元素为文本卡片，无 priority 需求。LCP 本地 760~790ms |
| 5.2 包体积 | analyzer + 重组件 dynamic import | ✅ 已完成 | **聊天路由 First Load JS 269→175kB（-35%）**：Markdown/highlight.js 经 dynamic 拆出；`pnpm analyze` 产出三份 treemap 报告 |
| 5.3 请求去重 | React cache() + 预取 + 缓存审计 | ✅ 已完成 | `getCurrentUser = cache(auth)` 收敛会话读取；审计结论：本站 fetch 缓存仅天气（revalidate 1800）+ 客户端 Query，无漏配；Link 预取默认开启 |
| 5.5 SEO | metadata + OG 图 + sitemap + robots | ✅ 已完成 | metadata OG/Twitter 字段、satori 动态 OG 图（1200x630 PNG 实测 200）、sitemap.xml、robots.txt；后台路由显式 Disallow |
| 加分修复 | — | ✅ 额外 | 生产环境 Auth.js `UntrustedHost` 崩溃修复（trustHost）；a11y 92→100 |

## 2. 知识点清单

- **生产/开发环境行为差异**：
  - Auth.js v5 dev 默认信任 localhost，`NODE_ENV=production` 必须显式 `trustHost: true`（或 AUTH_TRUST_HOST），否则 session 接口全部 500：[auth.config.ts](file:///d:/web/ai-assistant-dashboard/src/lib/auth.config.ts)
  - dev 登录按钮 `NODE_ENV !== 'production'` 门控，生产模式天然隐藏
- **Next 15 缓存默认值变化（高频考点）**：
  - fetch 默认 `no-store`（14 是强制缓存）→ 缓存决策显式化，本项目逐条审计：仅天气 fetch 带 `revalidate: 1800`，其余 API 数据走客户端 TanStack Query
  - 缓存三层：fetch revalidate（服务端数据缓存）/ unstable_cache（任意函数）/ TanStack Query staleTime（客户端）
- **React cache() 请求级去重**：`getCurrentUser = cache(async () => auth())`——作用域是单次渲染请求，多 RSC 组件并发调用只解一次 JWT，请求结束即失效，不会跨请求泄漏：[auth.ts](file:///d:/web/ai-assistant-dashboard/src/lib/auth.ts#L15-L22)
- **dynamic import 粒度**：组件级 `dynamic(() => import('./markdown'))` 把 react-markdown + remark/rehype + highlight.js（聊天路由约 60% 体积）拆成按需 chunk，新会话/降级态完全不加载：[chat-message.tsx](file:///d:/web/ai-assistant-dashboard/src/components/chat/chat-message.tsx)
- **Bundle Analyzer**：`@next/bundle-analyzer` 基于 webpack stats，必须走 webpack 构建（Turbopack 忽略 webpack 配置）；`pnpm analyze` 门控在 ANALYZE 环境变量，日常构建不受影响
- **SEO 全家桶**：
  - metadata API 继承合并（layout template + page title/description）
  - `opengraph-image.tsx`（next/og + satori）构建期渲染 PNG；**satori 默认字体无 CJK 字形**，中文会渲染成豆腐块
  - sitemap/robots 路由约定文件；私有仪表盘的 Disallow 策略
- **无障碍量化修复**：小号错误文字对比度 `--destructive` 亮度 0.6→0.53（≥4.5:1）；`<main>` 地标补齐（landmark-one-main）
- **Lighthouse 工程化**：Auth.js v5 会话 JWT 是 EncryptJWT（A256CBC-HS512 + HKDF 派生密钥），可用 `@auth/core/jwt#encode` 本地铸造合法 cookie 打穿登录墙做自动化测量

## 3. 面试重点问答（至少 5 组）

### Q1：Next.js 15 在缓存上最大的变化是什么？你是怎么应对的？
**答**：fetch 默认从"强制缓存"变为 `no-store`，GET 也不再默认静态化——缓存从隐式默认变成显式决策。好处是不再出现"为什么改了数据不刷新"的诡异缓存 bug，代价是容易漏配。我的应对是逐条审计：天气 fetch 显式 `revalidate: 1800`（30 分钟 ISR 式）；业务 API 数据全部走 TanStack Query 客户端缓存；RSC 内聚合查询直接查 DB 不经过 fetch 层，天然不受影响。审计结论写进了 README，"知道每一份数据从哪层缓存来"比记住默认值更重要。
**追问预备**：追问 unstable_cache——它是函数级缓存可打 tag，配合 revalidateTag 精细失效，本项目统计聚合数据量小暂未用，量大后是首选。

### Q2：React 的 cache() 和 useMemo/useCallback 有什么区别？为什么它不会跨请求泄漏数据？
**答**：useMemo 是组件生命周期内的计算缓存，cache() 是**服务端渲染请求级**的缓存——同一个请求里多个服务端组件调用同一个 cache 包装的函数，参数相同就只执行一次；请求结束缓存即销毁。这正是它安全的原因：缓存键绑定在请求上下文上，用户 A 的会话数据不可能泄漏给用户 B 的请求。我在项目里用 `getCurrentUser = cache(auth)` 收敛会话读取，一个页面多个并行异步组件共享一次 JWT 解码。注意它只能在 RSC/服务端环境用，客户端组件里是 no-op。
**追问预备**：追问和请求记忆化（fetch 自动去重）的关系——React 19 对 fetch 做了请求级去重，cache() 把同样能力扩展到任意异步函数。

### Q3：你的包体积优化怎么做的？数据是什么？
**答**：两条主线。一是按需加载：Recharts（阶段四）和聊天 Markdown 渲染器（本阶段）都走 `dynamic(ssr:false)`——Markdown 这条把 /chat 的 First Load JS 从 269kB 降到 175kB（-35%），因为 react-markdown + remark-gfm + rehype-highlight + highlight.js 占聊天路由约 60% 体积，而它们只在出现第一条 AI 回复时才需要。二是审计：@next/bundle-analyzer 产出 treemap 报告确认没有误引（lucide-react 是 ESM 按需引入，无全量图标问题）。原则是"无 SEO/首屏需求的重组件一律按需"。
**追问预备**：追问 dynamic import 的代价——chunk 请求瀑布与骨架闪烁，所以要配等高 skeleton 防 CLS；追问 ssr:false 限制——Next 15 不允许 RSC 内使用，必须包客户端壳。

### Q4：Lighthouse 怎么测登录墙内的页面？
**答**：Lighthouse 每次冷启动自己的 Chrome 实例，带不了浏览器 cookie。我的方案是本地铸造合法会话：Auth.js v5 的 session token 不是普通 JWT，而是加密令牌（EncryptJWT，A256CBC-HS512，密钥由 AUTH_SECRET 经 HKDF + cookie 名作 salt 派生）——直接调 `@auth/core/jwt` 的 encode 用同一份 AUTH_SECRET 铸出 dev 用户的 token，再通过 `--extra-headers` 注入 Cookie 头。curl 验证 200（无 cookie 是 307），Lighthouse 即可测到真实仪表盘首屏。脚本已进仓库（scripts/lh-mint-session.mjs / lh-run.mjs），密钥只从本地 .env 读取。
**追问预备**：追问为什么不改应用加后门——不为测量改产品行为；追问线上怎么办——线上 Lighthouse 配合 CI 用测试账号登录态（Playwright 先登录再导 cookie），阶段六处理。

### Q5：私有仪表盘的 SEO 应该怎么做？你的 Lighthouse SEO 分反而降了，为什么？
**答**：私有仪表盘的正确策略恰恰是"别让爬虫索引后台"：robots.txt 显式 Disallow /todos /calendar /chat /settings，sitemap 只列公开登录页，OG 图必须公开（matcher 放行 opengraph-image，社交爬虫不带 cookie）。Lighthouse SEO 分从 100 掉到 63~91 正是这两件事的副作用：一是 is-crawlable 审计把"被 robots 屏蔽"记为失败——但私有页面本来就不该被索引，这是审计模型和业务目标的错位；二是 meta-description 审计失败，根因是 Next 15 对动态路由把元数据流式注入 body 而非 head（实测 `document.head` 里没有），而真实爬虫走 Next 的 htmlLimitedBots 通道会拿到完整阻塞式 HTML，不受影响。结论：SEO 类指标要看"语义正确"而不是"分数最高"。
**追问预备**：追问 OG 图怎么生成——next/og（satori）在构建期把 JSX 渲染成 1200x630 PNG，satori 默认字体无 CJK，中文文案会变豆腐块，所以 OG 图用英文。

### Q6：Core Web Vitals 你的数据如何？本地满分还能讲什么？
**答**：本地生产构建（移动模拟）：LCP 760~790ms、CLS 0、TBT 19~170ms、Performance 99~100。本机能到这个水平是因为 RSC 直出（数据随 HTML 到）、无第三方脚本、字体自托管。但我如实记录两点：一是 localhost 无网络延迟，线上（Vercel）数字会有回退空间，部署后复测才完整（阶段六）；二是依然有优化痕迹可讲——TBT 170ms 来自概览页的虚拟列表/Query 初始化，unused-JS 审计显示共享 chunk 里有 36% 未用代码（highlight.js 的按需加载残留），这些是后续靶子。"满分"不是终点，能说清每个指标的计算方式（LCP=最大内容元素绘制、TBT=长任务阻塞总和、CLS=布局位移分数累加）和剩余瓶颈才是面试价值。
**追问预备**：追问 INP——Core Vitals 已用 INP 替代 FID（2024-03 起），Lighthouse 的 TBT 是 INP 的实验室代理。

## 4. 踩坑与解决记录

| 问题 | 现象 | 根因 | 解决方案 | 教训 |
|---|---|---|---|---|
| 生产模式登录全挂 | `next start` 后所有 session 请求 UntrustedHost 错误 | Auth.js v5 生产环境不再默认信任 Host（dev 默认信任 localhost） | authConfig 显式 `trustHost: true` | 环境差异要在 staging/生产构建里早暴露，`next start` 冒烟应进验收清单 |
| Lighthouse 读不到登录页外的页面 | 配置文件方式注入 extraHeaders 未生效，全部 307 到 /login | config-file 的 settings.extraHeaders 未按预期传递（且 PowerShell 会把逗号参数拆成数组） | Node 脚本 spawn CLI 用参数数组传 `--extra-headers` | 测量工具链的"悄悄失效"最危险，必须用 finalUrl 断言测量目标 |
| OG 图 307 | /opengraph-image 被登录墙拦截 | matcher 只排除了带扩展名的路径，metadata 图片路由无扩展名 | matcher 增加 `opengraph-image` 排除 | 面向爬虫的资源（OG 图/robots/sitemap）必须公开，路由保护要留白名单 |
| OG 图中文变豆腐块 | satori 渲染的中文是空白方块 | satori 默认字体不含 CJK 字形 | OG 图文案改用拉丁字符 | 引入 CJK 需自带 Noto Sans SC 字体文件，成本收益不划算 |
| Lighthouse 报 meta-description 缺失 | HTML 里明明有 description | Next 15 动态路由把元数据流式注入 body，不在 head（Lighthouse 只查 head） | 如实记录为已知测量差异；真实爬虫走 htmlLimitedBots 通道拿完整 head | 工具告警 ≠ 真实问题，追到机制层面再决定要不要修 |
| SEO 分数下降 | todos 100→63、login 100→91 | is-crawlable（robots Disallow，刻意）+ meta-description（流式 quirk） | 均为预期/无害，README 说明 | 优化前后分数对比必须逐项归因，否则"分数下降"无法对外解释 |
| @next/bundle-analyzer 类型报错 | tsc 报 analyzeMode 不存在 | 该包类型是 analyzerMode（webpack-bundle-analyzer 词汇） | 改 analyzerMode: 'static' | 新依赖先看类型定义再写配置 |

## 5. 量化数据（优化前后对比表）

Lighthouse 13.6，移动模拟（默认节流），本地生产构建（localhost，无网络 RTT）：

| 指标 | 优化前 | 优化后 | 变化 |
|---|---|---|---|
| /chat First Load JS | 269 kB | **175 kB** | **-35%** |
| /chat 路由体积 | 110 kB | 16.8 kB | -85%（Markdown 拆为按需 chunk） |
| /login Accessibility | 92 | **100** | 对比度 + main 地标修复 |
| / Accessibility | 100 | 100 | 保持（--destructive 加深后按钮白字对比度同步提升） |
| / Performance | 99 | 99 | 本地已饱和 |
| / LCP（移动模拟） | 759 ms | 765 ms | 持平（本机无网络延迟） |
| / TBT | 143 ms | 170 ms | 波动（±50ms 内为运行噪音） |
| CLS（三页面） | 0 | 0 | 骨架等高占位策略（阶段二起）有效 |
| Best Practices | 100 | 100 | — |
| SEO | 100 | 91~63* | *刻意屏蔽私有页索引 + Next 流式元数据 quirk（见 Q5） |

其他产出：
- `pnpm analyze` 报告：.next/analyze/{client,nodejs,edge}.html（webpack 构建）
- 对照数据点：同代码 webpack 构建共享 JS 103 kB < Turbopack 144 kB（Turbopack tree-shaking 仍弱于 webpack，值得持续观察）
- Lighthouse 会话工具链：scripts/lh-mint-session.mjs + lh-run.mjs（可复现测量）

## 6. 遗留问题 / 下一阶段输入

- [ ] 线上 Lighthouse 复测：待阶段六部署 Vercel 后跑一次，补齐"线上 vs 本地"对比（本地基线 JSON 已留存于测量记录）
- [ ] Turbopack 产物比 webpack 大约 30%（shared 144 vs 103 kB）：观察后续 Next 版本，暂不回退 webpack
- [ ] 共享 chunk 8846f035 有 21kB unused JS（highlight.js 相关残留）：可把 sonner/lucide 进一步按入口拆分，属 P2
- [ ] login 页 meta 在 body 的流式 quirk：如需强制，可验证 htmlLimitedBots 配置或改静态化登录页（低优先级）
- [ ] focus sessions 数据源（阶段四遗留）：专注时长卡片仍无数据
- [ ] E2E/单测/README/部署 → 阶段六全部待办

## 7. 本阶段 commit 索引

- `87238bd` `fix(a11y): darken destructive color and add main landmark for contrast audits` — 对比度 0.6→0.53 + (auth) 布局 main 地标
- `c9bce9f` `perf: lazy-load chat markdown renderer out of first-load bundle` — Markdown/highlight.js 拆按需 chunk（/chat First Load -35%）
- `b6d9348` `feat(seo): add og metadata, satori og image, sitemap and robots` — metadata OG/Twitter、next/og OG 图、sitemap、robots、matcher 放行
- `db7844a` `feat(perf): add bundle analyzer, cached session getter and tooling` — ANALYZE 门控 analyzer、getCurrentUser cache()、trustHost、Lighthouse 工具脚本
- （本文件随 `docs: add phase-5 performance seo summary` 提交）
