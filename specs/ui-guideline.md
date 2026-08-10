# MyPoke.trade — UI 视觉与交互指南

产品行为见 [`requirement.md`](./requirement.md)；技术栈见 [`tech-spec.md`](./tech-spec.md)；架构见 [`architecture.md`](./architecture.md)。

**视觉事实来源：** 静态原型 [`ui-mockup/`](./ui-mockup/)（共享样式 `assets/mockup.css` + 弹层 `card-panel.css` / `own-edit.css` / `previous-detail.css`）。本文令牌与组件约定须与原型一致；冲突时以原型 + 本指南修订记录为准，再回写代码。索引与屏幕清单见 [`ui-mockup/README.md`](./ui-mockup/README.md)。

本文定义 **适合小朋友（及陪同家长）** 的界面语言：视觉气质对齐 [Pokémon 官网](https://www.pokemon.com/us)（浅色顶栏、黄蓝字标、圆润欢快），同时服务收藏产品信息架构。所有用户可见文案通过 i18n key；**locale：`zh-CN`（默认）、`ja`、`en`**。本文多语言仅为源文案参考。

**品牌 Logo：** 界面使用与官网一致的 **Pokémon 官方字标**（黄字蓝描边 International wordmark）作为主品牌识别；产品名 `MyPoke.Trade` 作为副标，不得压过字标。字标资源见 `ui-mockup/assets/pokemon-logo.svg`（及 PNG）。上线前须确认商标/授权合规；本产品仍**不是**宝可梦公司官方应用，不得暗示官方背书。

**其它法律边界：** 不得用未授权角色立绘作随意 UI 装饰。卡面图仅使用 TCGdex / 用户自有上传图。

---

## 1. 设计命题

| 项 | 选择 |
| --- | --- |
| 主体 | 宝可梦 TCG 收藏助手 — 像「翻开自己的图鉴」 |
| 受众 | 小朋友为主；家长可代操作；触控优先 |
| 单页首要工作 | 让孩子一眼看懂「这是什么卡、我有没有、值多少（USD）」 |
| 签名记忆点 | **官方 Pokémon 字标** + **状态圆标**（已有 / 有过 / 想要）+ **成功烟花** |

**一句气质：** 像 [pokemon.com](https://www.pokemon.com/us) 一样干净的白顶栏与黄蓝字标，底下是欢快可点的卡册——不是交易终端。

---

## 2. 设计令牌（Token System）

实现时以 CSS 变量落地（`:root` / Tailwind theme），禁止组件内散落魔法色值。

### 2.1 色彩 — 官方语汇映射

对齐公众认知中的宝可梦主色（Logo 黄 / 蓝、精灵球红），再扩展儿童友好的功能色。

| Token | Hex | 角色 |
| --- | --- | --- |
| `--poke-yellow` | `#FFCB05` | 品牌主高光、主 CTA 填充、焦点环外光 |
| `--poke-blue` | `#3D7DCA` | 导航激活、链接、次要 CTA、标题描边感 |
| `--poke-navy` | `#003A70` | 主标题字色、页脚、强对比文字 |
| `--poke-red` | `#EE1515` | 危险操作、精灵球高亮点、删除确认强调 |
| `--poke-white` | `#FFFFFF` | 卡片面、弹层底 |
| `--sky-wash` | `#E8F4FF` | 页面大气底（动画天空感） |
| `--cloud` | `#F7FBFF` | 分区浅底、输入框底 |
| `--ink` | `#1A1A2E` | 正文 |
| `--ink-muted` | `#5C6578` | 辅助说明、时间戳 |
| `--owned` | `#3DDC84` | 已有状态（草地系欢快绿） |
| `--owned-soft` | `#D8FFEA` | 已有底 / 角标底 |
| `--wish` | `#FF6B9D` | 想要状态（糖果粉，非警告红） |
| `--wish-soft` | `#FFE0EC` | 想要底 |
| `--history` | `#8B7CFF` | 有过状态（柔和紫，表示「回忆」） |
| `--history-soft` | `#EBE6FF` | 有过底 |
| `--warn` | `#FFB020` | 非阻断提醒（品相磨损提示等） |
| `--error` | `#E03535` | 表单/网络错误（比品牌红略沉，避免「游戏失败」惊吓感） |
| `--success` | `#2ECF6F` | 保存成功、校验通过 |
| `--shadow` | `rgba(0, 58, 112, 0.1)` | 短影底色（navy） |
| `--shadow-sky` | `rgba(61, 125, 202, 0.14)` | 浅蓝柔光，对齐语言开关 / 控件短影 |

**渐变（大气，非紫粉网红渐变）：**

- `--hero-sky`: `linear-gradient(180deg, #B8E0FF 0%, #E8F4FF 42%, #FFF9E6 100%)` — 天空接到阳光草地感
- `--cta-shine`: `linear-gradient(180deg, #FFE566 0%, #FFCB05 55%, #F0B400 100%)` — 主按钮轻微卡通高光
- `--ball-red`: `linear-gradient(180deg, #FF4A4A 0%, #EE1515 100%)` — 仅用于小面积装饰点 / 危险主按钮，不大面积铺底

**使用规则（与 `mockup.css` 一致）：**

1. **页面舞台底（body）：** 近官网浅灰 `#F5F5F5` + 顶部极淡黄光晕 / 底部浅蓝洗（见原型 `body::before`），**不是**整页铺满 `--hero-sky`。`--sky-wash` / `--cloud` 用于分区浅底、芯片 hover、输入底。
2. **App 舞台（`.screen-frame`）：** 内容落在居中圆角舞台内（见 §3.0），舞台内顶栏为纯白。
3. 主 CTA：黄底（`--cta-shine`）+ navy 字 + **navy 2px 描边 + pill** + `--shadow-control`；次 CTA：白底 + 同款描边 / pill；破坏性：白底红字 + 红描边（同 pill），须二次确认。
4. 「已有 / 有过 / 想要」**固定**用 `--owned` / `--history` / `--wish`（及对应 `*-soft` 底），不得用灰阶区分（色觉辅助见 §7）。
5. 价格与数据数字用 `--ink`；缺价占位用 `--ink-muted` + 明确文案 key，不用「—」独自表达含义。
6. **禁止**整页纯黑暗色模式作为默认（儿童日间可读优先）。

**刻意避开的默认风：** 奶油底+陶土红衬线、近黑底+荧光绿、报纸细线无圆角排版。

### 2.2 字体

| 角色 | 推荐（Web） | 用途 |
| --- | --- | --- |
| Display | **Fredoka** + CJK 回退 | 品牌名、空态大标题、烟花成功标题 — 圆胖、有玩具感 |
| Body | **Nunito** + CJK 回退 | 段落、按钮、表单、导航 — 圆角无衬线，儿童友好 |
| Data | **JetBrains Mono**（或 **IBM Plex Mono**）+ CJK 回退 | 卡号、系列码、价格 USD — 等宽易核对 |
| CJK | **Noto Sans SC**（栈内另含 PingFang / 微软雅黑等） | 中日文缺字回退；勿单独用等宽字体排中文标题/表头 |

**字号阶梯（桌面 / 移动下限）：**

| Token | Desktop | Mobile min | 用途 |
| --- | --- | --- | --- |
| `--text-hero` | 40–48px | 32px | 着陆/空态主标题 |
| `--text-title` | 28–32px | 24px | 页面标题 |
| `--text-section` | 22px | 20px | 区块标题、弹层标题 |
| `--text-body` | 18px | 16px | 正文（儿童略大于成人站） |
| `--text-label` | 15–16px | 15px | 按钮、Tab、角标 |
| `--text-caption` | 13–14px | 13px | 时间戳、来源说明（仍须可读） |

- 字重：标题 600–700；正文 500–600；说明 500。避免过细 300。
- 行高：正文 1.5–1.65；标题 1.2。
- **禁止**用官方 Pokémon Logo 字体或仿冒字标作 UI 字。
- 布局按英文约 **+30%** 预留下拉/换行空间（i18n）。

### 2.3 圆角、间距、阴影

| Token | 值 | 用途 |
| --- | --- | --- |
| `--radius-sm` | 12px | 小标签、内部小块 |
| `--radius-md` | 20px | 次级容器 |
| `--radius-lg` | 28px | 卡牌瓦片、弹层 |
| `--radius-stage` | 32px | **App 舞台** `.screen-frame` 外圆角（原型） |
| `--radius-pill` / `--radius-control` | `999px` | **控件统一弧度**（语言三钮、主按钮、筛选芯片、搜索框、表单控件、Tab、主导航项） |
| `--control-border` | `2px solid var(--poke-navy)` | **控件描边**（对齐语言开关；原型 `--control-stroke`） |
| `--space-1`…`--space-8` | 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 px | 统一间距 |
| `--shadow-control` | `0 2px 0 rgba(0,58,112,0.1), 0 4px 12px var(--shadow-sky)` | 搜索/按钮/芯片/语言钮统一短影 |
| `--shadow-card` | `0 2px 0 rgba(0,58,112,0.08), 0 6px 18px var(--shadow-sky)` | 卡瓦片轻浮起（**禁止** 6–8px 厚底块影） |
| `--shadow-card-hover` | `0 3px 0 …, 0 10px 22px …` | 悬停略抬 |
| `--shadow-modal` | `0 8px 32px rgba(0,58,112,0.16)` | 弹层、舞台外框 |

触控目标：**最小 44×44px**；主按钮高度建议 **48–56px**。卡牌网格间隙桌面 16–20px，移动 12px。

### 2.4 签名元素

1. **状态 Poké 圆标**：卡瓦片下方三枚圆形指示（已有绿 / 有过紫 / 想要粉）。点亮时有轻微「弹一下」；未点亮为浅灰描边空心。旁附可选文字标签（大屏），小屏仅圆标 + `aria-label`（i18n）。
2. **轻浮卡瓦片**：白底 + navy 轻描边 + `--shadow-card` 浅蓝短影（与控件短影同语汇）；悬停略抬、按下缩短阴影。卡瓦片**不**强制 pill（圆角用 `--radius-lg`）。
3. **烟花成功**：保存已有 / 有过 / 想要成功后全屏轻量粒子烟花（需求强制），配短成功文案；约 1.6–2.2s 后淡出，不挡下一次操作。

---

## 3. 布局概念

### 3.0 App 舞台（原型 `.screen-frame`）

全站内容落在 **居中舞台** 内（原型已统一，生产应保留同一气质）：

| 项 | 约定（对齐 `mockup.css`） |
| --- | --- |
| 最大宽 | 约 **1120px**，水平居中 |
| 外形 | 圆角 **32px**、半透明白底、极淡 navy 描边、`--shadow-modal` |
| 内结构 | 上：白顶栏（`.app-header`）；中：主内容（`.app-main`）；下：**献词页脚**（`.site-dedication`） |
| 外底 | body 浅灰舞台 + 光晕（§2.1）；**无**左侧原型导航、**无**顶部「屏幕编号」状态条 |

静态 HTML 以 `index.html` 与页内链接跳转；变体用 query（如 `07-success.html?flow=want`）。见 [`ui-mockup/README.md`](./ui-mockup/README.md)。

### 3.1 第一视区（官方全集默认落地）

**一屏一件事：** 品牌 + 一句说明 + 搜索/筛入口 + 卡牌网格开始出现。  
不在第一视区堆统计条、活动促销、多段营销文案。

```
┌─ screen-frame ─────────────────────────────────┐
│  [Pokémon字标]                  问候 头像 退出 [中|日|EN] │
│  MyPoke.Trade      [官方全集] [我的卡册] [想要] [用户] │  ← 产品名居左 · 四导航居中
│           [ Pokémon 官方字标 · 大 ]               │
│              MyPoke.Trade                        │
│     [ 搜索……          ] [搜索] [图片找卡]         │
│  ▢ 卡   ▢ 卡   ▢ 卡   ▢ 卡                        │
│  ── ● ──                                           │
│         For my son, Aidan                          │
└────────────────────────────────────────────────────┘
```

### 3.0.1 献词页脚（`.site-dedication`）

全站舞台底部一条安静铭牌（原型 `21-site-dedication-footer.html`；**含 `/readme`**，见原型 `22`）：

| 项 | 约定 |
| --- | --- |
| 文案 | **固定英文** `For my son, Aidan`（i18n key `footer.dedication`；三 locale 同值，**不译**） |
| 视觉 | 浅云底脚条 + 居中黄线/微型精灵球分隔 + Fredoka 献词行（navy · 略开字距） |
| 层级 | 不抢顶栏 Pokémon 字标；无营销链接、无多语言副行 |
| 范围 | WebApp 各页与架构说明页共用 `AppFooter` |

### 3.0.2 顶栏品牌导航（原型 `23`）

| 项 | 约定 |
| --- | --- |
| Logo | 顶行左侧 Pokémon 字标（叠放在产品名之上；不与产品名横排） |
| 工具 | 顶行右侧：用户区 + 语言三钮（中 / 日 / EN） |
| 第二行 | `MyPoke.Trade` **居左**（与字标同宽、在 Logo 正下方居中）；四枚导航 pill **同一行且页面水平居中**（产品名不随导航居中） |
| 产品名 | `target="_blank"` **新标签页**打开 **`/[locale]/readme`**（架构说明）；**不是**弹层、**不是**第五导航项 |
| Hover | `.brand-product--readme`：**禁止**黄底 / 改色 / 改字重 / 下划线；外观与默认态一致；键盘 `focus-visible` 描边仍保留 |
| 原型 | `23-header-brand-nav.html` |

### 3.0.3 架构说明页（`/readme` · 原型 `22`）

| 项 | 约定 |
| --- | --- |
| 标题 | **架构说明**（i18n `readme.title`）；**无** `Architecture · ADR-006` eyebrow |
| 入口 | 任意页顶栏产品名 → **新标签**打开 `/[locale]/readme`（见 §3.0.2） |
| Chrome | **无**主导航、**无**用户登录信息；Pokémon + MyPoke.Trade 叠放 **居左**（回全集，与 WebApp 品牌一致）；语言 **右**（仅 **中文 / EN**，标签「中文」/「EN」）；访问 `/ja/readme` **重定向**到 `zh-CN` |
| 产品名 hover | 同 §3.0.2：无黄底、无改色、无风格变化 |
| 页脚 | 与 WebApp 相同：底部 **站点献词**（`.site-dedication` · `For my son, Aidan`）；文内另有 docfoot（源文档与路由） |
| 内容 | Hero 三服务 **disc** 列表 · 架构目标表 · 逻辑视图 SVG · 边界原则表 · 服务职责**三卡片并排**（能力 **一行一项 disc**） |
| RAG | 知识层写明 **Corpus** 框架；路径 `knowledge/corpus/{topic}`；topics：condition / valuation / variant / auth |
| 样式 | `src/styles/readme.css` 与 `specs/ui-mockup/assets/readme.css` 对齐；须覆盖 Tailwind Preflight，恢复 `ul { list-style: disc }` |
| 字体 | 沿用 §2.2（含 **Noto Sans SC**）；表头/meta 用 body 栈，**勿**用等宽排中文 |
| 文案 | `messages/*/readme.*`；EN mypoke-web 子弹见 [`knowledge/ui/header-brand-readme.md`](./knowledge/ui/header-brand-readme.md) |
| 访客 | 可打开（无需登录） |
| 知识 | [`knowledge/ui/header-brand-readme.md`](./knowledge/ui/header-brand-readme.md) |

- **品牌优先：** 第一视区主视觉为 **大号 Pokémon 官方字标**（`.hero-logo`，约 320px 宽）+ 其下产品名（`.brand-product-hero`，`--font-display` · ~1.15rem）；**不**再跟口语 tagline。字标与产品名不可被其它文案压过。
- **顶栏第一行：** 白底；左 Logo；右用户区 + **横向语言三钮**（见 §4.0）。
  - 已登录：问候 + 头像圆盘 + 退出文字链（无自定义图时为**黄底**训练家徽章首字；有上传头像时为照片圆裁、**无**黄/橙底）
  - 未登录：**访客** + **登录**文字链
- **顶栏第二行：** 产品名居左；四菜单 pill **同一行页面居中**（§3.0.2）；产品名 hover 无视觉变化；品牌叠放与 README chrome 一致
- **搜索行（2026-08-09）：** **单行**三控件——搜索框 +「搜索」+「图片找卡」（i18n `search.uploadFind`）。整组宽度与下方 **卡牌网格同列对齐**：左缘对齐第一行第一张卡左缘，右缘对齐第一行最后一张卡右缘（与 `.card-grid` / `.app-main` 内容宽一致，**不要**再缩成独立 `34.5rem` 窄条导致按钮掉行）。输入框组内弹性占位；`min-height: 52px`；pill、navy 描边、`--shadow-control`。窄屏可允许三控件换行，但仍保持与网格同宽容器。
- **图片找卡 · AI 识别条（2026-08-09 · 原型 `18-image-search-recognize.html`）：** 搜索行与筛选下方、结果网格上方；居中「图鉴扫描条」气质（浅金→白→云底、`--shadow-card`、`--radius-lg`），**禁止**需求沟通用的红/蓝/黑线框。结构：黄底「AI 识别」徽章 + 标题；**右上角圆形 ×**（40px、navy 描边、白底）关闭识别条；左缩略图（卡面浮起 + 放大镜角标 → lightbox）；右字段清单须含**卡名（印刷原文，不译）、卡号、系列、稀有度、印刷语言**等（标签用「印刷语言」；EN `Print language` 标签列加宽且 `nowrap`，禁止断行）；技能/招式仍可原文/译文。识别成功后：**自动文字搜**（无需再点搜索）；搜索框填「卡名 卡号」；筛选系列/稀有度/印刷语言跟识别；识别条保留在结果上。× **关闭并清空**搜索框、筛选与结果。**再次上传**进入「正在识别中」时同样立即清空旧查询/筛选/结果（ADR-014），避免与上一张卡混淆。
- **图片找卡 · 识别中（loading / soft · 2026-08-09）：** 禁止仅静态文案「正在识别卡片…」。签名态为 **图鉴扫描**：上传缩略图居中（卡面比例竖卡）+ **黄扫描光带**自上而下循环扫过卡面 + 下方 **不确定进度轨**（加粗黄→蓝箔光滑动条，`role="progressbar"`，`data-testid="image-search-progress"`）+ Fredoka 状态文案；约 10s 追加软提示 `search.imageStillWorking`。`prefers-reduced-motion: reduce` 时扫描光带停在中部、进度轨静态半透明满宽。原型：`18-image-search-recognize.html?phase=loading`。
- **搜索 placeholder：** `search.placeholder` 说明空格/`+` 组合；示例随 locale（zh-CN `皮卡丘 25` · ja `ネイティオ 079` · en `Pikachu 25`）。
- **筛选芯片 + 状态图例：** 搜索行下方；图例仅说明圆标含义（✓ / ◌ / ★），非筛选控件。筛选条可继续用较窄工具条宽；**搜索行以网格宽为准**。
- **卡牌网格：** 桌面 **4 列**；窄屏 **2 列**。见 §4.1、§8。
- **不全幅英雄摄影卡：** 主角是网格里的卡图，避免再叠巨大装饰英雄图抢字标。

### 3.2 主导航（四项）

顺序固定（需求）：**官方全集 · 我的卡册 · 想要的卡 · 用户管理**。

| 规则 | 说明 |
| --- | --- |
| 形态 | 顶栏第二行页面居中；每项 pill；移动端可为底栏（拇指区），图标+短标签 |
| 激活态 | **`--poke-blue` 实心底 + 白字**（原型 `.main-nav a.active`）；未激活深灰字，hover 浅灰底 |
| 未登录 | 「我的卡册」「想要的卡」可点，点击走登录回流（需求） |
| 「有过的卡」 | 仅在「我的卡册」内 Tab，不进顶级导航 |

### 3.3 信息架构表面

| 表面 | 视觉要点 |
| --- | --- |
| 官方全集 / 搜索 / 系列 | 官方图鉴缩略图；个人角标按登录态 |
| 我的卡册 · 已拥有 | 顶部「总价值（USD）」欢快数字条；自定义图优先 |
| 我的卡册 · 有过 | 与已拥有相同的**卡片网格**；顶栏**官方价合计**（非 AI 估值）；点卡片打开 **有过的卡片**（`16`） |
| 有过的卡片 / 加入有过 | 同 `card-panel--edit`（约 548px，布局同 **10**）；下：**不再拥有的原因**（见 §4.1）；无品相 / 无 AI 估值；查看底栏：重新拥有 / 再次想要 / 移除 / 关闭；加入底栏：**取消** · **保存到有过的卡** |
| 想要的卡 | 顶部合计用官方价；圆标粉点缀 |
| 官方卡片弹层 | 纵向居中 `card-panel`（约 488px）· 左官方图 · 右描述+信息 · 底三按钮 |
| 我的卡片 / 已有编辑弹层 | 同 `card-panel--edit` · 上信息 / 分隔 / 下估值+品相 · 可改图与品相 |
| 登录 / 注册 | 简洁表单卡居中，天空底；错误明确可改 |

**默认：少用卡片套卡片。** 卡牌瓦片本身已是交互容器；列表外层不要再叠一层灰卡片墙。弹层、表单、总价值条才用容器底。

---

## 4. 组件模式

### 4.0 页头工具（头像 · 语言 · 控件 chrome）

对齐原型 `01-catalog.html` 与 ADR-003：

| 元素 | 外观 | 行为 |
| --- | --- | --- |
| **头像** `.avatar` | navy **3px** 描边圆盘。**首字徽章**（无图）：黄底（`--cta-shine`）+ Display 字，为顶栏唯一黄圆。**照片**（`img.avatar` / `.avatar-photo`）：`object-fit: cover`，背景透明/无色，**禁止**黄橙底透出 | 身份标识，非语言入口 |
| **访客** `.guest-label` | `--font-body` · navy · `font-weight: 700` · ~0.95rem（与问候同阶；禁止弱化灰 / 系统默认细体） | 仅未登录展示 |
| **登录** | 文字链蓝（同 `.btn-logout` 字阶） | 未登录 → `/login`（可带 `next`） |
| **退出** | 文字链蓝（`.btn-logout`） | 登出 |
| **语言** `.locale-switch` | 白底 + `--control-border` + pill；框内始终 **中 \| 日 \| EN**（`--font-data`）；当前项黄底 `aria-pressed="true"` | 切换 UI locale；**无** hover 下拉 / 无单独「中」圆钮 |
| **搜索框** | `min-height: 52px`；padding `0 18px`；`--control-border` + pill + `--shadow-control`；placeholder `#8a93a6` | 关键词搜索 |
| **控件参考** | 语言框的描边 + pill + `--shadow-control` | 主/次按钮、筛选芯片、搜索框、表单、Tab **共用同一套** |

**静态原型约定：** `locale-demo.js` **只切换**语言钮选中态，**不改写**页面正文（始终简体中文示意）。生产实现按 APP-I18N-001 切换 UI 壳与触发卡片重译；**不**切换 TCGdex 卡池。

### 4.1 卡牌瓦片（网格单元）

必含：官方缩略图 + **四行文案** + 状态圆标区（登录后）。稀有度**不**出现在列表瓦片上（筛选芯片负责）。

| 行 | 内容 | i18n / 数据 |
| --- | --- | --- |
| 1 | 印刷名（当前印刷池 `name`：`en` / `zh-tw` 繁中 / `ja` 日文） | 直出字段 |
| 2 | 系列行 | `catalog.setLine` → 源文案参考 `Set: {name}`；zh-CN `系列: {name}` |
| 3 | 卡号行 | `catalog.numberLine` → `No.: {number}`；zh-CN `卡号：{number}`；`{number}` = `localId` 或 `localId/{set official count}`（有官方张数时） |
| 4 | 价格快照（USD） | `catalog.price` / `catalog.priceUnavailable`；**M11** AI 市价补全用 **navy 小徽标「AI」**（与加入已有 `card-panel-price-ai-mark` 同款，金额与徽标垂直居中），**禁止**再写「· AI估值」长文案；TCGdex 挂牌仍可「· TCGdex」 |

缺数据：占位色块（无角色）+ 系列/卡号用 `—`；价格用 unavailable key。TCGdex 有挂牌时禁止用 AI 价替换（见 [`mvp-plan.md`](./mvp-plan.md) M11）。

交互：

- Hover（指针设备）：上浮约 3px、改用 `--shadow-card-hover`；`transform` 过渡 ~180ms
- Press：下沉 1px、阴影缩短
- Focus-visible：`--poke-yellow` 外环 3px + navy 内线

### 4.2 收藏状态底栏（瓦片）

登录后，每张卡牌瓦片在价格行下方展示 **状态底栏**（原型 `19` / `01`）：

| 槽位顺序 | 状态 | 色 | 点亮字形 | i18n 标签 |
| --- | --- | --- | --- | --- |
| 1 | 已有 | `--owned` | ✓ | `catalog.badgeOwned` |
| 2 | 有过 | `--history` | ◌ | `catalog.badgePrevious` |
| 3 | 想要 | `--wish` | ★ | `catalog.badgeWant` |

| 元素 | 约定 |
| --- | --- |
| 容器 | `.status-tags`：浅云底脚条、圆角、三等分槽位；`aria-label` = `catalog.badgesLabel` |
| 点亮 | `.status-tag.is-on`：色圆 + 状态色短标签；布尔聚合，**不**显示 ×N |
| 未点亮 | 空心圆 + 灰字；**仍占位**，避免网格跳动 |
| 访客 | **整条隐藏**（勿展示未点亮个人状态以免误导） |

色觉辅助：点亮时字形与颜色同时变化，不只靠颜色。

官方卡片底栏操作钮仍用 §4.3 状态色按钮，与瓦片底栏标签是不同表面。

### 4.3 主按钮层级

| 层级 | 外观（原型 class） | 例子（英文源文案参考） |
| --- | --- | --- |
| Primary | `.btn-primary`：黄底 + navy `2px` + pill + `--shadow-control` | `Save`, `Search` |
| Secondary | `.btn-secondary`：白底 + 同款 navy 描边 / pill | `Upload photo`, `Cancel` |
| Tertiary | 文字链蓝 | `View set`, `Log out` |
| Danger | `.btn-danger`：白底红字 + 红描边（同 pill） | `Remove from my binder` |

#### 状态操作钮（官方卡片底栏等）

官方卡片底栏三钮**等宽**，使用状态色「浅底 + 色描边 + 色字」（非黄主 CTA）：

| 按钮 | 原型 | 底 / 边 / 字 |
| --- | --- | --- |
| 已有 | `.btn-owned` | `--owned-soft` / `--owned` / 深绿字 |
| 有过 | `.btn-history` | `--history-soft` / `--history` / 深紫字 |
| 想要 | `.btn-wish` | `--wish-soft` / `--wish` / 玫红字 |

成功烟花弹层内的主/次 CTA **仍用** Primary / Secondary（黄 / 白），不用状态实心钮，以保持三流成功壳同构（§4.8）。

按钮文案用 **动词结果清晰** 的 i18n；同一动作全流程同名。

### 4.3.1 目录筛选芯片

用于 **缩小网格内可见条目**（非排序）。与页头 **界面语言** 三钮无关。

| 表面 | 芯片 |
| --- | --- |
| 官方全集 `01`、访客 `02` | 系列：全部 / 稀有度：全部 / 印刷语言：英文版 |
| 搜索结果 `03` | 同上（与关键词叠加） |
| 我的卡册 · 已拥有 `08`、有过的卡 `09`、想要的卡 `11` | 同上 |
| 系列总览 `04` | **仅** 稀有度：全部 / 印刷语言：英文版 |

**文案：** i18n 键输出 `{维度}：{当前值}`。选中非默认值后更新芯片文字（如 `稀有度：全息稀有`）。禁止用 `印刷 · EN` 或裸 `语言` 作为产品文案。

**下拉选项：** 稀有度选项文案走 `filter.rarity*`（筛选值仍为 TCGdex 英文 rarity）；系列选项显示名随 UI locale（`GET /api/filters/meta?locale=`）。印刷语言选项键：`filter.printEn` / `filter.printZhTw` / `filter.printJa` / `filter.all`。

**拉丁文疏朗：** 英文界面冒号用 ASCII `:` 且两侧留白（勿贴成 `Set:All`）；芯片字重不宜过重；维度可用短标签（如 `Print`）以免等宽三枚时截断。

**默认：** 系列 = 全部；稀有度 = 全部；印刷语言 = **英文版**（`en`）。用户可选 **繁体中文版**（`zh-tw`）、**日语版**（`ja`）或 **全部**（`all` = en+zh-tw+ja）。

**交互：**

- 点芯片 → popover 选项列表（`role="listbox"`）；`Escape` / 点外关闭
- 非默认筛选：`aria-pressed="true"` + 黄底（同 `.chip[aria-pressed="true"]`）
- 无匹配：空态 + 建议放宽筛选（i18n）；更新结果计数

**排序（独立）：** 搜索等列表默认卡名 A–Z；不在芯片中切换排序。

**样式（方案 C · 同行标签）：** 搜索行下方 **虚线分隔「筛选条件」**；三枚芯片 **同一行等宽**；每枚芯片内文案为 **`维度：当前值` 同行横排**（`.chip-dim` + `：` + `.chip-val`）+ ▾；软底 `--cloud`、轻 pill、无重阴影。非默认：浅黄底 + navy 内描边。Popover 不变。

**实现参考：** 静态 `assets/filter-demo.js`；生产 `src/components/catalog/FilterChips.tsx` + `globals.css`（方案 C）；BFF 查询参数见 [`architecture.md`](./architecture.md) §7。

### 4.4 弹层（官方卡片 / 我的卡片 / 已有编辑）

共用 **`card-panel`**（`assets/card-panel.css`）；编辑类另加 **`card-panel--edit`**（`assets/own-edit.css` + `own-edit.js`）。

#### 官方卡片（目录浏览，mock `05`）

| 区域 | 内容 |
| --- | --- |
| 关闭 | 右上角 **小叉**（`.modal-close` · `×` · `aria-label`=`card.close`）；与加入已有同款，**禁止**大号「关闭」pill 按钮 |
| 标题 | `官方卡片 · {卡名}` |
| 主体 | 左：官方图（无上传）；右：**描述置顶** + 卡片信息（系列/编号/语言/类型/市价/趋势/更新） |
| 市价 | TCGdex：`USD … · TCGdex`；AI 补全：`USD …` + navy **AI** 徽标（与加入已有同款，垂直居中） |
| 底栏 | 已有 / 有过 / 想要（等宽三按钮） |

- 宽度约 **488px**；纵向居中；一屏无内滚
- 无上传链接；无品相编辑；无免责声明条（市价来源可在信息区「更新」行体现；AI 徽标 `title`/`aria-label` 用 `card.aiListingDisclaimer`）

#### 卡片大图预览（四入口共用，mock `17`）

适用于：**官方卡片**、**我的卡片**、**有过的卡片**、**已有/有过编辑**（想要入口打开的是官方卡片，同样适用）。

| 元素 | 约定 |
| --- | --- |
| 触发 | 点击详情左侧 `.card-panel-photo`（或等效缩略图）；`cursor: zoom-in`；键盘 Enter/Space |
| 层 | 全屏半透明 navy 遮罩（`z-index` 高于详情弹层）；居中大图，`object-fit: contain`，最大约视口高 |
| 关闭 | **右上角** pill「关闭」（`card.close`）；点遮罩；Escape（**优先关大图**，不关详情） |
| 无障碍 | `role="dialog"` + `aria-modal`；打开时焦点到关闭钮；关闭归还焦点到触发图 |

实现参考：`assets/image-lightbox.css` / `image-lightbox.js`；生产组件与知识笔记见 [`knowledge/ui/card-image-lightbox.md`](./knowledge/ui/card-image-lightbox.md)。

#### 有过的卡片 / 加入有过（mock `16`）

与 **我的卡片（10）** 共用 `card-panel--edit` + `own-edit.css`；原因区样式见 `previous-detail.css` + `previous-edit.js`。

| 区域 | 内容 |
| --- | --- |
| 标题 | `有过的卡片 · {卡名}` 或 `加入有过 · {卡名}` |
| **上方** | 左：图 +「上传卡片照片」「恢复官方图鉴」+ **有过** 角标；右：描述 + 卡片信息 |
| **分隔线** | `card-panel-split` |
| **下方** | **不再拥有的原因**：同一行横向三枚 `reason-chip`（卖出 / 遗失 / 其他）+ 右侧说明输入框（选「其他」时启用）；控件字阶对齐 `own-cond-row`，非 display 圆体加重 |
| 底栏（查看） | **浅云脚条**单行：保存 · 重新拥有 · 再次想要 · 移除 · 取消（短标签） |
| 底栏（加入） | 同脚条：取消 · 保存 |

- 宽度约 **500px**；官方卡片点「有过」与 09 列表点卡进入**同一页面**（`?mode=create` / 默认查看）
- **无品相区、无 AI 估值条**；原因区字阶与「我的卡片」品相行一致（`font-body` · ~0.73–0.76rem · weight 600/700）；选中用 `--history` 左侧条强调（与已有品相黄条区分）
- 查看态含「保存」以便修改原因后落库；与确认原型 `20` 视觉同族，按钮为短标签等分单行

#### 我的卡片 / 已有编辑（mock `10` / `06`）

| 区域 | 内容 |
| --- | --- |
| 标题 | `我的卡片 · {卡名}` 或 `加入已有 · {卡名}` |
| **上方** | 左：图 +「上传卡片照片」「恢复官方图鉴」；右：描述 + 卡片信息 |
| **分隔线** | 全宽 `card-panel-split` |
| **下方** | 估值条 + 品相五档（`NM - 近未使用 · …` 纵向列表） |
| 底栏 | 见下表 |

| 表面 | 底栏操作 |
| --- | --- |
| 已有编辑（06） | 保存到我的卡册 · 取消 |
| 我的卡片（10） | **浅云脚条**单行：保存 · 不再拥有（→ `16`） · 移除 · 取消 |

- 宽度约 **500px**；一屏无内滚
- 关闭：×、Escape、遮罩、底栏「取消」
- 官方卡片底栏：§4.3 状态操作钮（已有 / 有过 / 想要）
- 底栏视觉：`.card-panel-actions--edit` 浅云脚条（与全集状态标签同族），短标签等分单行（约 0.76rem / 高 36px）

**官方卡片译文（mock `05`）：**

- **不展示**「AI 翻译 · 非官方」「源：TCGdex EN」条；**不提供**「查看英文原文」
- 翻译中：描述区可短暂「正在翻译…」；失败时平静保留英文正文（无角标堆砌）
- 信息行「语言」= **印刷语言**（`EN` / `繁中` / `日` 等，随卡片 `printLanguage`），与页头 UI locale 分开（页头语言见 §4.0）

**TCGdex 数据策略：** 图鉴正文与默认卡图从 **`en`** 读取，再经 Agent 译为 UI locale；见 [`knowledge/tcgdex-i18n-probe.md`](./knowledge/tcgdex-i18n-probe.md)。筛选见 §4.3.1。

### 4.5 品相选择与编辑交互

五档品相在编辑弹层中用**纵向紧凑行**（非大芯片）：`{码} - {标签} · {说明}`，例如 `NM - 近未使用 · 几乎没有使用痕迹`。选中：黄底 + 左侧黄条。

**上传自定义照片成功后：**

- 立即给出非阻断提示（toast 或编辑区内说明条），说明照片已上传，且 **AI 图像识别已/正在自动甄别品相**，用户仍可手动修改（文案走 i18n，见需求）
- AI 建议返回后：预选对应品相行；可加轻量「AI 建议」标注（非官方鉴定）
- 建议加载中：品相区小进度，不锁死整窗；失败则提示改手选，不假装已选中
- 建议失败或超时：提示可手动选择品相（不默认强行选中某一档）；不阻断保存；文案禁止使用「Timeout」

**编辑弹层布局（06 / 10 共用，见 §4.4）：** 上方信息行 → 分隔线 → 下方估值 + 品相纵向列表；弹层内部无滚动条（`overflow: hidden`；元素尺寸紧凑，一屏可见）。

**探针结论（2026-08-09，TCGdex Card API）：** 有官方描述字段——见 [`tcgdex.dev` Card 对象](https://tcgdex.dev/reference/card)：`description`（Pokemon）、`effect`（Trainer/Energy）。多语言见 [`knowledge/tcgdex-i18n-probe.md`](./knowledge/tcgdex-i18n-probe.md)。

### 4.5.1 不再拥有的原因行（有过 · `16`）

与品相行同字阶、同 shell；**不得**拆成「芯片一行 + 说明另起一行」。

| 项 | 约定 |
| --- | --- |
| 容器 | `.reason-row`：`display: flex`；芯片组与说明输入**同一水平行**（窄屏可换行，但语义仍是一行控件组） |
| 选项 | 三枚芯片：`sold` / `lost` / `other`（i18n：`previous.reason.*`） |
| 选中态 | 淡紫底（`--history-soft`）+ 左侧 `--history` 内条；**勿**用 display 圆体加粗或黄底品相选中色 |
| 说明输入 | 始终渲染在芯片右侧；`placeholder` 走 i18n（如「选『其他』时填写说明」） |
| 启用规则 | `reason !== other` → `disabled`；`reason === other` → 可编辑且保存前必填 |
| 字阶 | `font-body` · ~0.73–0.76rem，对齐 `own-cond-row` / `card-panel-facts` |
| 参考资产 | mock `16-previous-detail.html` + `assets/previous-detail.css`；实现：`PreviousEdit` + `globals.css` `.reason-*` |

加入态底栏顺序：**取消**（secondary）→ **保存到有过的卡**（primary）；与 mock `16` 一致。

### 4.6 总价值条

- 位置：卡册 / 想要列表顶部
- 数字用 Data 字体、偏大；币种 **USD** 始终可见
- 缺估值项不计入；条目仍显示「估值不可用」类占位（需求）
- 加载时先显示已存合计，价格刷新用小自旋/闪光，不整页空白

### 4.7 空态 / 错误 / 加载

| 状态 | 表现 |
| --- | --- |
| 空态 | Display 短句 + 一个主行动（如「去官方全集看看」）；可用简单 SVG 精灵球剪影（几何），无版权角色 |
| 错误 | 说明发生了什么 + 如何改（重试 / 改搜索）；语气平静、不道歉堆砌；禁止吓人全红屏 |
| 加载 | **按组件**骨架或三点弹跳；约 10s 软提示「还需要更多时间」（i18n，禁用「Timeout」字样）；目标 ≤20s |
| 估值中 | 独立进度区：状态文案 + **不定进度条**（禁止假进度跳满）；主保存钮 **禁用变灰**；取消仍可用；约 10s 软提示「还需要更多时间」 |

### 4.8 烟花成功

原型：`07-success.html`（`assets/screens.js`）；变体 `?flow=previous` / `?flow=want`，`return=` 指回来源详情。

| `flow` | 卡片样式 | 标题（zh 源文案） | 主 CTA | 次 CTA |
| --- | --- | --- | --- | --- |
| （默认）已有 | 黄边 `.success-msg` | 已加入我的卡册！ | 返回卡片详情 | 去看看卡册 → `08` |
| `previous` | 紫边 `.success-msg--history` | 已加入「有过的卡」 | 返回卡片详情 | 去看看有过的卡 → `09` |
| `want` | 粉边 `.success-msg--wish` | 已加入「想要的卡」 | 返回卡片详情 | 查看想要的卡 → `11` |

- 触发：已有 / 有过 / 想要**保存成功**
- 视觉：黄 / 蓝 / 红 / 白粒子短爆（有过可掺紫、想要可掺粉）+ 成功短句；按钮为 **Primary / Secondary**（不用状态色实心钮）
- **三流同构：** 左主右次；主均为 **返回卡片详情**
- `prefers-reduced-motion: reduce`：仅成功卡片 + 静态装饰，无粒子；按钮仍保留

---

## 5. 动效（动画风，有纪律）

**原则：** 欢快来自「弹性与节奏」，不是到处闪。每条用户路径保留 2–3 个有意动效即可。

| 场景 | 动效 | 时长 / 缓动 |
| --- | --- | --- |
| 首屏标题 | 轻 fade-up | 400ms，`cubic-bezier(0.34, 1.3, 0.64, 1)` |
| 卡入栅格 | 错峰 fade-up（每张延迟 ≤40ms，最多首屏一批） | 280ms |
| 按钮 | 按下缩放 0.96 | 120ms |
| 状态圆标点亮 | scale 0.8→1.1→1 | 360ms spring |
| 弹层 | scale+fade | 200ms |
| 烟花 | 粒子 + 文案 | 总长 ≤2.2s |
| 导航切换 | 内容区短 crossfade | 180ms |

**禁止：** 无限循环大幅晃动、自动播放长动画挡操作、视差过重导致眩晕、加载用「假进度条跳满」。

---

## 6. 文案语气（儿童向）

- 短句、主动、具体。好：「保存到我的卡册」；坏：「提交表单」。
- 空态给下一步；错误给修法。
- AI 估值必须标明**非官方**（i18n 固定提醒），不说「官方鉴定价」。
- 不使用恐吓、嘲讽、赌博式催促文案。
- 所有字符串走 i18n key；本文英文仅为源文案参考。

**示例 key 方向（非最终命名）：**

| 场景 | en 参考 | zh-CN 参考 | ja 参考 |
| --- | --- | --- | --- |
| 软等待 | `Still working — hang tight!` | `还在努力，再等一等！` | `もう少し待ってね` |
| 保存成功（已有） | `Added to your collection!` | `已加入我的卡册！` | `コレクションに追加したよ！` |
| 保存成功（有过） | `Added to Previously owned!` | `已加入「有过的卡」` | （待定 ja） |
| 保存成功（想要） | `Added to Want list!` | `已加入「想要的卡」` | （待定 ja） |
| 返回卡片详情 | `Back to card details` | `返回卡片详情` | （待定 ja） |
| 去看看卡册 | `View your collection` | `去看看卡册` | （待定 ja） |
| 查看想要的卡 | `View Want list` | `查看想要的卡` | （待定 ja） |
| 去看看有过的卡 | `View Previously owned` | `去看看有过的卡` | （待定 ja） |
| 想要重复 | `This card is already in Want list` | `这张卡片已在「想要的卡」中` | `すでにほしいリストに入っています` |
| 缺价 | `Price unavailable` | `暂无价格` | `価格なし` |

---

## 7. 无障碍与家长友好

- 对比度：正文与底对比 ≥ WCAG AA；黄底按钮配 navy 字（不用白字上浅黄）。
- 焦点：始终可见；弹层打开焦点陷阱，关闭归还焦点。
- 键盘：Escape 关弹层；主操作可 Tab 到达。
- 动效：尊重 `prefers-reduced-motion`。
- 状态不只靠颜色（圆标内符号）。
- 触控间距充足，避免误触移除；**从我的卡册中移除** / 不再想要须二次确认。
- 图片：卡图 `alt` 含卡名（i18n/数据拼接）；装饰图 `alt=""`。

---

## 8. 响应式

| 断点 | 网格列数（参考） | 导航 |
| --- | --- | --- |
| <960px | 2 列 | 底栏或折叠顶栏 |
| ≥960px | **4 列** | 顶栏完整标签 |

总价值条在窄屏可换行：标签上一行、数字下一行，不横向溢出。

---

## 9. 图像与素材

| 类型 | 规则 |
| --- | --- |
| 官方图鉴图 | 目录、官方卡片、系列、想要列表 |
| 用户自定义图 | 仅已有/有过副本的列表与我的卡片 |
| UI 装饰 | 几何、光斑可作点缀；**Logo 仅用官方 Pokémon 字标资源**；禁止未授权角色立绘乱贴 |
| 上传预览 | 圆角内居中 contain，勿拉伸变形 |

---

## 10. 反模式（不要做）

1. 深色炫光仪表盘、密密麻麻数据表当首页。
2. 紫粉霓虹渐变、玻璃拟态堆叠、无意义 01/02/03 装饰编号。
3. 把「有过的卡」做成第五个顶级导航。
4. 用红色表示「想要」（与危险/精灵球红冲突）——想要用粉。
5. 硬编码中文或英文文案在组件里（生产）；原型中文仅为示意。
6. 估值失败却显示假价格或空白当成功。
7. 烟花或动画无法关闭/无减动效分支。
8. 第一视区堆活动、统计、地址、多 CTA 墙。
9. 用几何「假 Logo」或仿冒字标替代官方 Pokémon wordmark。
10. 语言做成与头像同形的黄圆，或恢复 hover 下拉语言菜单。
11. 按钮/搜索恢复厚底块影；或成功弹层主 CTA 偏离「返回卡片详情」。
12. 重新引入左侧原型导航 / 顶部屏幕编号条作为产品 UI。

---

## 11. 实现落点（给工程）

**令牌与组件的可运行参考：** [`ui-mockup/assets/mockup.css`](./ui-mockup/assets/mockup.css)（完整 `:root` 与 `.screen-frame` / `.btn*` / `.locale-switch` / `.success-msg*`）。工程实现应移植同一套变量名，避免另起魔法色。

```css
:root {
  --poke-yellow: #ffcb05;
  --poke-blue: #3d7dca;
  --poke-navy: #003a70;
  --poke-red: #ee1515;
  --sky-wash: #e8f4ff;
  --ink: #1a1a2e;
  --owned: #3ddc84;
  --owned-soft: #d8ffea;
  --wish: #ff6b9d;
  --wish-soft: #ffe0ec;
  --history: #8b7cff;
  --history-soft: #ebe6ff;
  --control-border: 2px solid var(--poke-navy);
  --radius-control: 999px;
  --radius-lg: 28px;
  --radius-stage: 32px;
  --shadow-control: 0 2px 0 rgba(0, 58, 112, 0.1), 0 4px 12px rgba(61, 125, 202, 0.14);
  --shadow-card: 0 2px 0 rgba(0, 58, 112, 0.08), 0 6px 18px rgba(61, 125, 202, 0.14);
  --font-cjk: "Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei",
    "Noto Sans TC", "PingFang TC", sans-serif;
  --font-display: "Fredoka", var(--font-cjk), system-ui, sans-serif;
  --font-body: "Nunito", var(--font-cjk), system-ui, sans-serif;
  --font-data: "JetBrains Mono", var(--font-cjk), ui-monospace, monospace;
}
```

| 原型资产 | 用途 |
| --- | --- |
| `mockup.css` | 令牌、顶栏、网格、按钮、烟花、筛选 |
| `card-panel.css` | 官方卡片 / 编辑弹层壳 |
| `image-lightbox.css` / `image-lightbox.js` | 详情大图预览（四入口） |
| `own-edit.css` + `own-edit.js` | 品相区、上传示意 |
| `previous-detail.css` + `previous-edit.js` | 有过原因区 |
| `screens.js` | 烟花 + `flow` / `return` |
| `filter-demo.js` / `locale-demo.js` | 筛选与语言钮示意 |

- 字体经 `next/font` 自托管或等价方式加载，避免布局抖动。
- 动效优先 CSS / 轻量库；烟花可为 Canvas 或 CSS particles，保持主包精简（见 tech-spec 少依赖）。
- 组件与测试：断言 `data-testid` / role / i18n key，不锁死某一语言文案。
- 实践笔记：[`knowledge/ui/control-chrome-locale.md`](./knowledge/ui/control-chrome-locale.md)、[`knowledge/ui/collection-detail-mockups.md`](./knowledge/ui/collection-detail-mockups.md)。

---

## 12. 设计自检（DoD 前）

- [ ] 去掉导航后，第一屏仍能认出是 MyPoke.Trade / 宝可梦卡收藏氛围（品牌测试）
- [ ] 内容落在圆角 App 舞台内；页外浅灰底，非整页 `--hero-sky` 铺满
- [ ] 主色能指认黄 / 蓝 / 红语汇，且已有/想要/有过三色稳定
- [ ] 导航激活为蓝底白字 pill；官方卡片底栏为绿/紫/粉状态钮
- [ ] 儿童在手机上可舒服点按（44px+）
- [ ] 成功三流：主「返回卡片详情」+ 清单次 CTA；边色黄/紫/粉对应流
- [ ] 空态、错误、10s 软等待均有 i18n（zh-CN / ja / en）
- [ ] 页头最右始终展示横向语言三钮（白底 + navy 2px + pill，非黄圆）；官方卡片无 AI 译文角标/无原文按钮
- [ ] 主按钮 / 次按钮 / 筛选芯片 / 搜索框与语言开关同描边与 pill 弧度
- [ ] 目录筛选芯片：`维度：当前值` 格式；印刷语言与界面语言分离；搜索页含三枚芯片
- [ ] 浅蓝短影（`--shadow-control` / `--shadow-card`），无厚底块影
- [ ] 有过的卡片「不再拥有的原因」字阶与品相行/信息区一致
- [ ] 使用官方 Pokémon 字标资源；无仿冒字标、无未授权角色立绘装饰
- [ ] 详情点击左侧图可开大图；右上关闭；Escape 优先关大图
- [ ] 与 `ui-mockup` 对应屏目视对照通过；桌面与移动无横向溢出

---

## 13. 修订记录

| 日期 | 说明 |
| --- | --- |
| 2026-08-10 | README：产品名新标签开 `/readme`；chrome 品牌左/语言右（仅 zh-CN·en）；Corpus；三卡片 disc；**含献词页脚**；原型 `22`/`23` |
| 2026-08-10 | 顶栏：Logo+MyPoke **居左**；四导航 **页面居中**；产品名 hover 无黄底/改色；原型 `23` |
| 2026-08-10 | 市价 AI：列表/官方详情用 navy「AI」徽标（与加入已有同款、垂直居中）；官方详情关闭改为 `modal-close` 小叉 |
| 2026-08-10 | 站点献词页脚：固定英文 `For my son, Aidan`；微型精灵球分隔；原型 `21` |
| 2026-08-09 | 图片找卡识别中：图鉴扫描（缩略图 + 黄光带 + 不确定进度轨）；禁静态文案占位；原型 `18?phase=loading` |
| 2026-08-09 | 关闭回流：列表 stash 含 binder/want；不再拥有→返回详情→关闭 → 我的卡册 |
| 2026-08-09 | 有过原因行：芯片与说明同排；说明始终可见、非 other 禁用；见 §4.5.1 |
| 2026-08-09 | 详情大图预览：四入口点击左侧图；右上关闭；Escape 优先关大图；mock `17` / `image-lightbox.*` |
| 2026-08-10 | 编辑底栏：短标签单行 + 浅云脚条（mock `20`）；我的卡片「保存/不再拥有/移除/取消」；有过查看含「保存」改原因 |
| 2026-08-09 | 卡牌瓦片：桌面 4 列 / 窄屏 2 列；四行文案（英文名、系列、卡号、USD）；见 §4.1 / §8 / knowledge `catalog-card-tile` |
| 2026-08-09 | 按现有 mockup 回写：App 舞台 `.screen-frame`、页底浅灰光晕、导航蓝激活、状态操作钮、§4.0 页头、烟花三流表、实现资产表 |
| 2026-08-09 | 印刷语言选项：`en` / `zh-tw` / `ja` / `all`；瓦片第 1 行为印刷池原名（见 knowledge `print-language-pools`） |
| 2026-08-09 | 目录筛选芯片：`系列·全部` / `稀有度·全部` / `印刷语言·英文版`；popover 交互；搜索页 `03` 可交互示意 |
| 2026-08-10 | 成功反馈三流统一主 CTA「返回卡片详情」（ADR-005） |
| 2026-08-09 | 想要成功反馈与有过同构：主「返回卡片详情」/ 次「查看想要的卡」；粉边；按钮 chrome 统一 |
| 2026-08-09 | 控件统一：按钮/芯片/搜索/表单对齐语言开关（navy 2px 描边 + pill 圆角） |
| 2026-08-09 | 语言切换：始终展示横向三钮（中/日/EN），无 hover / 无下拉 |
| 2026-08-09 | 阴影：搜索/按钮/卡片改用浅蓝短影（`--shadow-control` / `--shadow-card`），去掉厚底块影 |
| 2026-08-09 | 有过保存成功：文案「已加入有过的卡」；主按钮「返回卡片详情」；次按钮「去看看有过的卡」；紫边 success 变体 |
| 2026-08-09 | 页头：头像黄底训练家徽章；语言区横向三钮常显；有过原因区字阶对齐品相行 |
| 2026-08-09 | 上传头像圆裁无黄橙底；仅无图首字徽章保留黄底 |
| 2026-08-09 | 有过的卡片：同 10 的 `card-panel--edit`；横向原因行；加入/查看/`不再拥有` 同一页 `16`；无品相无 AI 估值 |
| 2026-08-09 | 弹层：`card-panel` 官方卡片 / `card-panel--edit` 上下分区（信息｜估值+品相）；我的卡片与已有编辑同布局；移除按钮文案「从我的卡册中移除」 |
| 2026-08-08 | 初版：儿童向、官方色系映射、动画风签名元素与组件约定 |
