# 阶段 1：工程地基 总结

> 对应计划：[02-ai-assistant-dashboard-detailed-plan.md](file:///d:/web/ai-assistant-dashboard/02-ai-assistant-dashboard-detailed-plan.md) 阶段一
> 完成日期：2026-11-30
> 实际用时：1 天（计划 1 周，提前完成脚手架全部内容）

## 1. 关键步骤回顾

| 步骤 | 计划内容 | 实际完成情况 | 与计划差异及原因 |
|---|---|---|---|
| 1.1 Next.js 15 初始化 | App Router + TS + Tailwind + src 目录 + pnpm | ✅ Next 15.5.29 / React 19.1 / Tailwind 4.3 | 无；目录非空导致脚手架建到临时目录再合并（见踩坑 1） |
| 1.2 Lint 工具链 | ESLint + Prettier + Husky + commitlint + lint-staged | ✅ 全部就位，pre-commit 与 commit-msg 钩子实测生效 | 无 |
| 1.3 TS strict + env 校验 | strict 增强 + zod 校验 env | ✅ 新增 noUncheckedIndexedAccess 等 4 项；env 在 next.config 导入即校验 | 无 |
| 1.4 响应式布局 | 三档（375/768/1440） | ✅ 单栏+底部 Tab / 图标栏两栏 / 三栏，浏览器实测通过 | AI 面板断点用 xl（≥1280）而非 lg，给平板留更多内容宽度 |
| 1.5 深色模式 | next-themes + CSS 变量 + 防 FOUC | ✅ class 策略 + OKLCH 语义色板，浏览器实测切换正常 | 无 |
| 1.6 Git 规范 | Conventional Commits | ✅ 首批 4 个 feat/chore commit + commitlint 校验通过 | 仓库已存在（远程 origin），直接在 main 上提交 |

## 2. 知识点清单

- **Next.js App Router**
  - 路由组 `(dashboard)`：不影响 URL 的目录分组，用于给登录页等未来路由排除外壳布局
  - Root Layout 与页面 Layout 职责分层：html/body + ThemeProvider 在根，外壳在路由组
  - `metadata` 导出与 `title.template`；`metadataBase` 属于 metadata 而非 next.config（踩坑 3）
- **Tailwind CSS v4**
  - CSS-first 配置：`@theme inline` 把 CSS 变量映射为语义 token（`bg-background` 等）
  - `@custom-variant dark`：v4 中自定义 class 策略暗色变体的官方写法
  - OKLCH 色域：感知均匀，明暗两套色板手写成本更低
- **next-themes 防 FOUC 原理**
  - 闪烁根因：SSR HTML 默认主题 → 水合后才切换。解法：阻塞内联脚本在 HTML 到达浏览器前设置 `<html class>`
  - `suppressHydrationWarning` 只抑制 html 节点因主题 class 产生的假水合告警
  - `disableTransitionOnChange`：切换瞬间禁用过渡动画，避免颜色渐变闪烁
- **pnpm 虚拟存储**
  - node_modules/.pnpm 为硬链接中转；移动项目目录会导致 virtual-store 路径失配（踩坑 2），删除 node_modules 重装即修复
- **Git Hooks（husky v9）**
  - `husky init` 生成 .husky/；hook 文件即纯 shell 脚本；`prepare: "husky"` 保证 clone 后自动安装
  - lint-staged 只对暂存文件跑 eslint --fix + prettier，兼顾速度与一致性

## 3. 面试重点问答

### Q1：为什么选 Next.js App Router 而不是 Vite SPA 或 Pages Router？
**答**：本项目的关键诉求是"仪表盘首屏快 + SEO + 全栈一体"。App Router 的 RSC 能把数据聚合留在服务端、减少客户端 JS；文件路由 + Route Handlers 让前后端同仓库；内置 Suspense 流式、next/font、图片优化等性能设施。Vite SPA 首屏与 SEO 要自建；Pages Router 是旧范式、社区已迁移。
**追问预备**：RSC 与 CSR 的取舍边界？→ 一次性聚合数据用 RSC 直出，需要乐观交互/流式更新的用 CSR（阶段四会实践）。

### Q2：深色模式为什么会"闪烁"？如何做到零闪烁？
**答**：默认主题的 SSR HTML 先到达，React 水合后才读取 localStorage 切换 class，用户看到明→暗跳变。解法分三层：① 在 `<html>` 内注入阻塞内联脚本（next-themes 自动做），水合前就设置 class；② 主题色全部走 CSS 变量，class 一换全站生效；③ `disableTransitionOnChange` 在切换帧禁用 transition 防渐变闪烁。另需 `suppressHydrationWarning` 抑制 html 上的假水合告警。
**追问预备**：为什么用 class 而不是 `media` 策略？→ media 只能跟随系统、无法手动切换与记忆。

### Q3：Tailwind v4 的 `@theme inline` 和普通 CSS 变量有什么区别？为什么深色模式必须这样接？
**答**：`@theme` 定义设计 token 并生成工具类；`inline` 让工具类直接引用变量值（`var(--background)`）而非拷贝静态值，这样 `.dark` 下变量改变时，所有 `bg-background` 等工具类自动跟随，无需为明暗各写一套工具类。
**追问预备**：v3 的 `darkMode: 'class'` 在 v4 对应什么？→ `@custom-variant dark (&:where(.dark, .dark *))`。

### Q4：为什么环境变量要用 zod 在启动时校验？和 dotenv-safe 之类方案比好在哪？
**答**：env 是系统边界。zod schema 声明式定义每个变量的类型/枚举/默认值，解析结果有完整类型推导；在 next.config 导入即触发校验，配置缺失时构建直接失败（fail fast），把事故从运行时 500 前移到启动阶段。相比字符串判空方案，它统一了校验与类型推导，且同一 schema 可复用到 API 入参校验。
**追问预备**：客户端能读这些变量吗？→ 只有 NEXT_PUBLIC_ 前缀会进客户端包；serverEnv 仅服务端导入。

### Q5： Husky + lint-staged 的工作机制？为什么不直接在 CI 里跑 lint？
**答**：husky 把 git hook 脚本化（pre-commit / commit-msg），lint-staged 只对暂存文件执行 eslint --fix + prettier，反馈在提交前、范围小速度快；commit-msg 钩子跑 commitlint 保证 Conventional Commits，历史可自动生成 changelog。本地钩子 + CI 检查是双保险：本地挡住大部分问题，CI 防止绕过钩子的提交。
**追问预备**：如何临时绕过？→ `git commit --no-verify`（所以 CI 仍需兜底）。

### Q6：响应式三档布局为什么侧边栏用 sticky 而移动端底部导航用 fixed？
**答**：侧边栏属于文档流内的一列（flex 子项），sticky + h-dvh 让它固定且不随页面滚动；底部 Tab 是覆盖式控件，fixed + inset-x-0 脱离文档流，主内容用 pb-20 预留空间，配合 `env(safe-area-inset-bottom)` 兼容 iPhone 安全区。
**追问预备**：为什么外层用 flex 而不是 grid？→ 两栏/三栏列宽固定 + 主区自适应，flex 更简单；grid-template-areas 更适合区域重排复杂的场景（计划文档 1.4 有对比）。

## 4. 踩坑与解决记录

| 问题 | 现象 | 根因 | 解决方案 | 教训 |
|---|---|---|---|---|
| 1. create-next-app 无法在非空目录运行 | 报错退出 | 目录已有计划文档；且目录名 `_scaffold` 不符合 npm 命名规范 | 脚手架到 `scaffold-tmp` 再整体移入根目录 | 脚手架到临时目录合并是非空目录的标准做法 |
| 2. 移动目录后 pnpm 报 ERR_PNPM_UNEXPECTED_VIRTUAL_STORE | add/install 失败 | node_modules/.pnpm 中的符号链接指向旧路径 scaffold-tmp/node_modules/.pnpm | 删除 node_modules 重新 `pnpm install` | 同卷移动 node_modules 不会修复内部绝对/相对链接，重装最快 |
| 3. next.config 写 metadataBase 报 Unrecognized key | 构建警告 | metadataBase 是 Metadata API 属性，不是 server config | 移到 `src/app/layout.tsx` 的 `export const metadata` | config 与 metadata 职责边界要分清 |
| 4. commitlint.config.mjs 触发 import/no-anonymous-default-export lint 告警 | eslint warning | 匿名对象直接 export default | 先赋值具名常量再导出 | 配置文件也走同一 lint 规则 |
| 5. 768~1023px 区间无主题切换入口 | 平板档按钮不可见 | 移动头部 md:hidden、侧边栏按钮 lg 才显示 | 侧边栏按钮改为全档可见（图标栏居中） | 三档布局要检查"断点缝隙"里的功能可达性 |

## 5. 量化数据

- `pnpm build`：9 个静态页面全部预渲染成功，First Load JS 122 kB（shared）
- `eslint`：0 errors / 0 warnings；`tsc --noEmit`：通过（strict + noUncheckedIndexedAccess）
- 浏览器实测：375px（无横向溢出、底部 5 Tab）、768px（图标栏）、1440px（三栏）、深色切换正常
- commit：4 个（chore/feat/feat/feat），全部通过 commitlint + lint-staged

## 6. 遗留问题 / 下一阶段输入

- [ ] `.env` 尚未创建（阶段二加 DATABASE_URL 时一并建立 `.env.example`）
- [ ] ESLint 暂用默认扁平配置，阶段二接入 `eslint-plugin-react-hooks` 规则细化（如需要）
- [ ] Biome 替代方案未实测（README 选型说明时补对比数据即可，不阻塞）
- [ ] shadcn/ui 未引入——计划放在需要组件时（阶段二表单/弹窗）再初始化，避免空装

## 7. 本阶段 commit 索引

- `cfae0f0` `chore: scaffold Next.js 15 project with lint and commit toolchain` — 脚手架 + 工具链 + 计划文档
- `34cf4d1` `feat: add zod env validation with fail-fast on invalid config` — env 校验 + next.config
- `ea09a86` `feat: add dark mode with next-themes and semantic CSS tokens` — 主题体系 + 根布局
- `4cd46fd` `feat: add responsive dashboard shell with three-tier layout` — 外壳布局 + 5 个占位页
- （后续）`fix: show theme toggle on tablet icon sidebar` — 平板档切换按钮修复
- （后续）`docs: add phase-1 engineering summary` — 本文档
