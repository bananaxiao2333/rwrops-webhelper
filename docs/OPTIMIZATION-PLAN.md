# RWROPS Web Helper — 视觉与导航体验优化规划

> 目标：把现有 React SPA 从「字小、拥挤、导航埋在文本后面」提升为「层级清晰、字号可读、首屏即可导航」。
> 主线：① 设计 Token（字号/对比度/间距）② 导航页信息架构 ③ 无障碍与加载性能（附带收益）。
> 约束：不重写现有技术栈（React 19 + Vite 8 + 原生 CSS + Iconify），不改动数据契约（`result.json` schema 2），不改变 6 语言 i18n 的 key 体系。

> 备注：最初的需求被理解为纯性能/无障碍优化，实施中途用户澄清重点是**视觉效果与导航页面**。本文件已按实际目标重写；性能与 a11y 改动作为附带收益保留。

---

## 1. 目标与非目标

### 1.1 目标（Must Have）

| 编号 | 能力 | 验收标准 |
|---|---|---|
| G1 | 键盘可达 | 所有可交互元素可用 Tab 到达、Enter/Space 激活，焦点始终可见 |
| G2 | 语义结构 | 每页有且仅有一个 h1，标题不跳级； landmark（header/nav/main/footer）齐备 |
| G3 | 图标语义 | 装饰图标对屏幕阅读器隐藏；纯图标按钮有可访问名称 |
| G4 | 表单可达 | 所有 input/select 有可见 label 或 aria-label；错误可感知 |
| G5 | 模态框可达 | 主对话框有初始焦点、Esc 关闭、焦点陷阱、关闭后焦点归还 |
| G6 | 路由可达 | 路由切换移动焦点到主内容并播报；document.title 全程正确 |
| G7 | 首屏瘦身 | three.js / html2canvas 从首屏 modulepreload 移除，首屏 JS < 400KB |
| G8 | 数据加载 | metadata 与 result.json 并行请求；移除人为 580ms 延迟；图片懒加载 |
| G9 | 工程健康 | 移除死代码、重复 @import、重复 media query；lint/test/build 全绿 |

### 1.2 非目标

- 不做数据分片（需与 rwr-static 数据生成端协同，超出前端仓库范围）
- 不引入 MUI 组件重写 UI（现状几乎没有用 MUI，改写风险大于收益）
- 不做 axe/Lighthouse 自动化 CI（本轮以可验证的静态检查 + 手动清单为准）
- 不移除 hashRouter 的 history monkey-patch（它承担 `?pkg=` 透传，移除会破坏链接分享；列为已知债）

---

## 2. 现状基线与问题清单

### 2.1 实测基线（2026-11-28）

| 指标 | 现状 | 目标 |
|---|---|---|
| 首页 TTFB | 1.46s | ≤ 1.5s（CDN 侧，前端不可控） |
| 主 JS 完成 | 4.38s | 明显下降 |
| 首屏 modulepreload JS | ~2.0MB（含 three.js 870K、html2canvas 195K） | < 400KB |
| result.json | 4.34MB，`max-age=0` 每次重验 | 并行化 + 去人为延迟 |

### 2.2 问题分级

**P0（严重）**
- P0-1 `rwr-images` 1.9MB base64 随文档 chunk 加载（数据侧，记录不修）
- P0-2 three.js（870K）+ html2canvas（195K）被首屏 modulepreload
- P0-3 result.json 4.34MB 串行加载 + 580ms 人为延迟 + 零缓存
- P0-4 约 15 处 div/span 伪按钮无键盘可达（MetaGen / StallGenerator / DocsPage / Tour / ShareModal / Exchange*）

**P1（重要）**
- P1-1 h1 仅 2 处；多个页面无 h1；首页 h1→h3 跳级
- P1-2 139 处 Iconify `<Icon>` 无 `aria-hidden`
- P1-3 表单控件仅靠 placeholder，无 label/aria-label
- P1-4 内联 `outline: none` 无焦点替代
- P1-5 路由切换无焦点管理、无播报；history monkey-patch 全局污染
- P1-6 `/tools/showcase` 提前 return 导致 document.title 不更新
- P1-7 hamburger `aria-expanded={false}` 硬编码
- P1-8 listbox 无键盘导航、`aria-selected={false}` 硬编码
- P1-9 图片仅 1 处 `loading="lazy"`
- P1-10 `ToolsListPage` 静态 + 动态双导入，lazy 失效
- P1-11 模态框无焦点陷阱 / Esc / 初始焦点
- P1-12 字体重复引入（index.html link + main.css @import）

**P2（一般）**
- P2-1 约 49 个 button 无 type
- P2-2 无 `<meta name="color-scheme">`
- P2-3 Detail 的 button 内嵌 h2（非法内容模型）
- P2-4 `aria-current="page"` 用在 button 上
- P2-5 死代码：`typeIcons` / `navConfig` / 未使用的 `allKeywords` 计算
- P2-6 重复 reduced-motion media query、`useIsMobile` 重复定义
- P2-7 assetLoader 缓存未命中时 O(n) 线性查找
- P2-8 dataSource schema 1 legacy 分支（计划内保留）

---

## 3. 改动设计

### 3.1 首屏瘦身（G7/G8）

1. **ShareModal**：`html2canvas` 改为点击截图时 `await import("html2canvas")`。
2. **VisualizationComponentPool**：21 个可视化改为 `React.lazy`，registry 里 `component` 存 lazy 组件，渲染处加 `<Suspense>`；Tour 与 Detail 只读取 registry 元数据（`shouldRender` / `tour` / `name`），不直接渲染组件，故报表侧不受影响。
3. **App.jsx**：`Detail` / `ShareModal` / `DocsPage` / `DocsListPage` / `GlobalSearch` / `ExchangeRollModal` / `Tour` / `List` 改 lazy；`TOOLS` 常量从 `ToolsListPage.jsx` 抽到独立的轻量 `tools/registry.js`，消除静态导入使 lazy 失效的问题。
4. **DataContext**：`fetch(metadataUrl)` 与 `fetch(dataUrl)` 用 `Promise.all` 并行；移除 80ms/500ms 人为延迟。
5. **图片**：全站 `<img>` 补 `loading="lazy"`（首屏 logo 除外）。
6. **字体**：删除 `main.css` 的 `@import`，只保留 `index.html` 的 link + preconnect。

### 3.2 无障碍（G1–G6）

1. **图标**：codemod 给 139 处 `<Icon>` 统一加 `aria-hidden="true"`；纯图标按钮的按钮本身已有 aria-label，保持不变。
2. **伪按钮**：15 处 div/span 改 `<button type="button">`；遮罩层 div 加 `aria-hidden="true"`，关闭动作由真实 button 承担。
3. **表单**：DocsPage / StallGenerator / MetaGen / ExchangeRollModal 的文本与数字 input 补 `aria-label`。
4. **焦点样式**：内联 `outline: none` 处补 `:focus-visible` box-shadow ring。
5. **模态框**：抽出 `useDialogA11y` hook（初始焦点、Esc、Tab 陷阱、关闭归还焦点），应用到 LanguageModal / ShareModal / GlobalSearch / ExchangeRollModal。
6. **路由**：新增 `RouteA11y` 组件，监听 location.pathname 变化 → 聚焦 `<main id="main-content">`（tabIndex=-1）并更新 aria-live 播报；修复 Showcase 提前 return，把 SEO 块前移。
7. **语义**：每页补 h1；DocsPage 标题 div 改 h1；List 页补 h1；Detail 的 button 内 h2 改 span；`aria-expanded` 绑定 sidebarOpen；`aria-selected` 绑定真实状态；listbox 补方向键导航。
8. **全局**：`index.html` 补 `<meta name="color-scheme" content="dark light">`；button 统一补 `type="button"`。

### 3.3 工程健康（G9）

- 删 `routes.jsx` 的 `typeIcons` / `navConfig`；删 App.jsx 无用的 `extractAllKeywords` 计算与导入。
- 合并重复的 `prefers-reduced-motion` media query。
- `useIsMobile` 抽到 `hooks.js` 共享。

---

## 4. 验证清单（每次交付前执行）

```bash
cd /Users/bananaxiao/Documents/RWR/rwrops_webhelper
npm run lint
npm test
npm run build
grep -c 'modulepreload' dist/index.html   # 检查首屏 preload 数量
du -sh dist/assets/*.js | sort -h | tail    # 检查 chunk 体积
```

浏览器侧人工检查：
1. 纯键盘从页面顶部 Tab 到底，所有可点元素可达且焦点可见；
2. 打开语言/分享/搜索对话框，Esc 可关闭，焦点不出界；
3. 路由切换后焦点落在主内容，屏幕阅读器播报页面名；
4. 首屏 network 面板无 `@react-three` / `html2canvas` 的 preload；
5. 200% 缩放下无横向溢出。

---

## 5. 已知债（本轮不处理）

| 项 | 原因 |
|---|---|
| hashRouter 全局 monkey-patch | 承担 `?pkg=` 透传，替换需回归全部导航路径 |
| rwr-images 1.9MB base64 | 数据在文档侧，需改 rwr 数据生成管线 |
| result.json 4.34MB / max-age=0 | 需数据侧拆分 + 版本化 URL |
| MUI 依赖未使用 | 移除依赖需评估对 ThemeProvider 的影响 |

---

## 6. 实现对照

| 项 | 规划 | 实现 | 原因 |
|---|---|---|---|
| 优化主线 | 性能 + a11y | 视觉层级 + 导航优先，性能/a11y 为附带 | 用户中途澄清「说的是视觉效果、导航页面」 |
| 字号体系 | 修 a11y 对比度 | 重设 9 级 modular scale，下限 11px，正文 14–17px | 旧 token 下限仅 6px，是「看不清」的根因 |
| 首页信息架构 | 未涉及 | 导航卡片上移到首屏；长文移入双栏「关于」区 | 旧版要滚动 1.5 屏才能看到分类入口 |
| 分类卡片 | 未涉及 | 加大、顶部色条、色块标记、hover 反馈 | 让 15 个分类成为首页主角 |
| 侧栏 | 未涉及 | 加大点击区与字号、改进 active 态 | 导航项是主要交互，旧版 6–13px 太挤 |
| 详情页 infobox | 未涉及 | 288px 宽、标签列 46% | 修掉「PROBABILITY / Y」孤字换行 |
| 首屏分包 | 移除 three.js/html2canvas preload | 已实现：可视化池/路由 lazy + html2canvas 按需 + 移除 manualChunks | 顺带收益 |
| 数据加载 | metadata/data 并行 | 已实现：Promise.all + 去 580ms 人为延迟 | 顺带收益 |
| WCAG | 全量 | 部分：图标 aria-hidden、伪按钮、模态焦点、表单 label 等 | 用户未要求全量合规，保留后续空间 |
| rwr-images 1.9MB | 记录不修 | 未修 | 需数据侧配合 |

## 7. 仓库快照导入（新增功能）

> 需求：加载 RWR 个人仓库快照的 JSON / CSV，直接显示内容，并可导入摆摊生成器。

### 7.1 设计

- **解析层** `src/stashImport.js`（纯函数、可单测）：自动识别 JSON / CSV；CSV 用 RFC-4180 风格解析器处理带引号与逗号的道具名；`itemClass` 映射到 stall 的 type（0 weapon / 1 projectile / 3 carry_item）；快照 `key` 与游戏数据 key 精确匹配，补全价格与图标。
- **预览层** `src/tools/StashPreviewModal.jsx`：点击/拖拽载入文件 → 展示账号、服务器、快照时间、种类数、总件数 + 每个道具的图标、名称、数量、单价；支持「追加 / 替换」两种导入模式。
- **集成** `src/tools/StallGenerator.jsx`：工具栏新增 `STASH` 按钮；隐藏 file input 接受 `.json,.csv`。
- **可用化** `src/sections.js`：工具板块此前被 park（`DISABLED_SECTIONS` 含 `tools`），导致 `/tools/stall` 重定向首页；本轮恢复 `tools`，保留 `docs` parked。

### 7.2 验证（真实文件）

- 用 `ACCUTRON3_InvasionASIA3_20261118-210522-597092.{json,csv}` 测试：两种格式均解析出 51 种物品、463 件、账号/服务器一致，带逗号的名称（`Javelin, anti-personnel`）未损坏。
- 通过 CDP 驱动真实 UI：STASH 按钮 → 预览 modal → 注入文件 → 显示完整列表 → 点「Import 51 items to stall」→ localStorage 写入 51 条，数量/价格正确。
- 单元测试 `src/stashImport.test.js` 已加入 `npm test`（自包含 fixture，不依赖用户本机路径）。

### 实测视觉基线

- 优化前：分类卡片在首屏完全不可见；正文 10–15px；`--text-muted: #555b6b`。
- 优化后：1440×900 首屏可见全部 15 个分类卡片（3 行 × 5 列）；正文 14–17px；`--text-muted: #858fa3`。
