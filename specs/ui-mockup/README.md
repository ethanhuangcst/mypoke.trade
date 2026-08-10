# MyPoke.trade — UI 静态原型

路径：`specs/ui-mockup/`

依据：

- [`../requirement.md`](../requirement.md)
- [`../story-mapping.md`](../story-mapping.md)
- [`../ui-guideline.md`](../ui-guideline.md)

## 如何查看

用浏览器直接打开索引，或打开任一屏幕 HTML：

```bash
open specs/ui-mockup/index.html
open specs/ui-mockup/01-catalog.html
```

或任意静态服务器（可选）：

```bash
npx serve specs/ui-mockup
```

**原型约定（2026-08-09）：**

- 无左侧原型导航、无顶部状态说明条；跳转靠索引与页内链接
- 正文默认**简体中文**；页头 中 / 日 / EN 只切换选中态，**不改写页面文案**（`locale-demo.js`）
- 变体入口：`07-success.html?flow=previous`、`07-success.html?flow=want`、`16-previous-detail.html?mode=create`、`06-own-condition.html?demo=upload`
- **筛选芯片（方案 C）：** 芯片内 `维度：当前值` **同行横排**（`.chip-dim` + `.chip-val`）；三枚等宽一行；分隔线「筛选条件」。验收见 APP-CAT-001 · APP-SRCH-001。
- **卡牌瓦片：** 桌面 **4 列** / 窄屏 **2 列**；缩略图下固定四行——**印刷名**（随印刷池）、`系列: …`、`卡号：…`、`USD …`；登录后底部 **收藏状态底栏**（已有 / 有过 / 想要 · 色圆+短标签，见 `19`）。
- **详情大图：** 官方卡片 / 我的卡片 / 有过的卡 / 已有编辑（及想要→官方卡片）点击左侧图打开大图层，右上角「关闭」；静态示意 `17-image-lightbox.html`；交互试用 `?zoom=1`。

## 屏幕清单与故事映射

| 文件 | 屏幕 | 主要故事 |
| --- | --- | --- |
| `01-catalog.html` | 官方全集 · 底栏收藏状态标签 | APP-I18N-001, APP-NAV-001, APP-CAT-001/002 |
| `19-catalog-status-tags.html` | 收藏状态底栏设计确认（色圆+短标签） | APP-CAT-002 |
| `02-catalog-guest.html` | 官方全集（访客） | APP-NAV-002/003 |
| `03-search.html` | 搜索「喷火龙」+ 三枚筛选芯片（可点选缩小结果） | APP-SRCH-001/002, APP-CAT-001 |
| `18-image-search-recognize.html` | 图片找卡 · 识别结果；`?phase=loading` 图鉴扫描识别中 | APP-SRCH-002, AGT-VISION-001 |
| `04-set.html` | 系列总览 | APP-SET-001 |
| `05-print-detail.html` | 官方卡片 · 点击左侧图放大（`?zoom=1`） | APP-PRNT-001/003, AGT-TR-001, APP-I18N-001 |
| `17-image-lightbox.html` | 卡片大图预览（右上关闭；四入口共用） | APP-PRNT-001, APP-OWN-001, APP-BIND-002, APP-PREV-004 |
| `06-own-condition.html` | 加入已有 · 品相编辑；左侧缩略图 lightbox（官方/上传）；上传后 AI 品相甄别（`?demo=upload`） | APP-OWN-001/004, AGT-COND-001, APP-COND-001 |
| `07-success.html` | 烟花成功：已有 / 有过（`?flow=previous`）/ 想要（`?flow=want`）；主 CTA 均为返回卡片详情 | APP-OWN-001, APP-PREV-001, APP-WANT-001 |
| `08-binder.html` | 我的卡册 · 已拥有 | APP-BIND-001 |
| `09-binder-previous.html` | 有过的卡 Tab（卡片网格 · 无列表内按钮） | APP-PREV-002 |
| `16-previous-detail.html` | 有过的卡片 / 加入有过 · 底栏短标签单行 | APP-PREV-001/004, APP-BIND-002 |
| `10-copy-detail.html` | 我的卡片（已有 · 同 06 布局）· 底栏短标签单行 | APP-BIND-002, APP-COND-001 |
| `20-edit-footer-actions.html` | 编辑底栏确认：短标签 + 浅云脚条单行 | APP-BIND-002, APP-PREV-004 |
| `21-site-dedication-footer.html` | 站点献词页脚（文案 + 视觉确认） | 全站 chrome |
| `22-readme.html` | 架构说明 README（品牌左；语言右仅中/EN；Corpus；三服务卡片；无主导航/用户区；底栏献词同全站） | `architecture.md` · ADR-006 · APP-NAV-001 · knowledge `header-brand-readme` |
| `11-want.html` | 想要的卡 | APP-WANT-002/003 |
| `12-want-empty.html` | 想要空态 | APP-WANT-002 |
| `13-login.html` | 登录回流 | APP-ACCT-002, APP-NAV-003/004 |
| `14-register.html` | 注册 | APP-ACCT-001 |
| `15-valuation-fail.html` | 估值失败可重试 | APP-VAL-001, AGT-VAL-003 |
| `23-header-brand-nav.html` | Header：Logo+MyPoke 居左；四导航页面居中；产品名**新标签**开 README；hover 无变色 | APP-NAV-001 |

## 设计说明

### 弹层布局（06 / 10 共用）

```
┌────────────────────────────┐
│ 标题（加入已有 / 我的卡片）   │
├────────────┬───────────────┤
│  大图+链接  │ 描述 + 元数据   │
│            │ 新卡价格  USD … [AI] │
│            │ 品相估值  USD … [AI] │
│            │ （标签列与系列/编号左对齐）│
├────────────┴───────────────┤
│ 〔仅加载/失败时〕状态条      │
│ 品相列表                      │
├────────────────────────────┤
│        保存 / 取消 / 移除…   │
└────────────────────────────┘
```

**价格（06 / 10）**：缩略图右侧事实列表用**共享标签列**（系列 / 编号 / 新卡价格 / 品相估值左对齐）；金额在标签**右侧**同行并与 AI 徽标垂直居中对齐。蓝条只用于估算中 / 失败。重新打开须 DB 回填「品相估值」。

### 弹层布局（16 有过的卡片 · 同 10 壳层）

```
┌────────────────────────────┐
│ 加入有过 / 有过的卡片 · 标题  │
├────────────┬───────────────┤
│  大图+链接  │ 描述 + 卡片信息 │
├────────────┴───────────────┤
│ 不再拥有的原因              │
│ [卖出][遗失][其他] [说明…]  │  ← 说明始终在行内；非「其他」禁用
├────────────────────────────┤
│  取消 · 保存 或 重新拥有/移除… │
└────────────────────────────┘
```

**官方卡片（05）** 为单行布局（左图 · 右信息 · 底三按钮，约 488px）。

- **气质：** 对齐 [pokemon.com/us](https://www.pokemon.com/us) 的白顶栏 + 官方黄蓝字标；儿童向圆角卡、状态圆标、烟花成功
- **Logo：** `assets/pokemon-logo.svg`（International Pokémon wordmark）；PNG 备用 `pokemon-logo.png`
- **字体：** Fredoka / Nunito / JetBrains Mono（Google Fonts）
- **顶栏品牌（定稿 · `23` / `22`）：** Logo + MyPoke.Trade 叠放居左；四导航 pill 页面居中；产品名新标签开 README；hover 无黄底/改色。其它列表原型若仍为旧横排 brand，以 `23` 为准。
- **页头工具：** 已登录 `.avatar` = 无图时黄底首字徽章，有图时 `.avatar-photo` 照片圆裁（无黄橙底）；未登录 `.guest-label` + 「登录」文字链；`.locale-switch` = 白底 pill 框内始终展示横向 中/日/EN（当前项黄底）；README chrome 仅中/EN
- **全集英雄区：** 大号字标 + 产品名；**无**口语 tagline；其下搜索行（输入 52px 高）+ 筛选芯片
- **控件描边/圆角：** `.btn` / `.chip` / 搜索 / 表单 / `.locale-switch` 共用 `--control-border`（navy 2px）+ `--radius-control`（pill）
- **阴影：** `--shadow-control` / `--shadow-card` 浅蓝短影；无厚底块影
- **样式：** 共享 token 与按钮见 `assets/mockup.css`；弹层 `card-panel.css`；编辑 `own-edit.css`；有过原因区 `previous-detail.css` + `previous-edit.js`；筛选演示 `filter-demo.js`
- **卡面：** 几何渐变占位（非角色立绘）
- **文案：** 中文示意；实现时全部改为 i18n key（见 ui-guideline / requirement）
- **非交互产品：** 静态 HTML，按钮多为页面跳转示意
- **商标：** 字标用于视觉原型对齐官网；上线授权需自行确认
- **语言演示：** `01` / `05` 含 `locale-demo.js`；`05` 另含 `print-translate-demo.js`

## 未单独出屏（可后续补）

- 重置密码邮件流（APP-ACCT-003）
- 「从我的卡册中移除」二次确认弹层
