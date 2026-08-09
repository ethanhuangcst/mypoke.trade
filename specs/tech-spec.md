# 技术栈与依赖

跨项目共用。密钥清单模板见 [`keys.cn.example.md`](./keys.cn.example.md)；本地填写 `keys.cn.md`（已 gitignore）并将运行时密钥写入 `.env.local`——切勿将真实密钥、`keys.cn.md` 或 `.env.local` 提交到公共仓库。产品行为写在各项目的需求文档中，不在本文。

面向**中国大陆**与**香港**；优先选用在这些地区可用的服务。

## 技术栈

| 类别 | 技术 | 版本 |
| --- | --- | --- |
| 框架 | Next.js（App Router） | 16.2.11 |
| UI / 语言 | React · TypeScript；i18n locales `zh-CN`（默认）/ `ja` / `en`；页头始终展示横向语言三钮 | 19.2.4 · 5.9.3 |
| 样式 | Tailwind CSS；控件视觉 token 对齐 [`ui-guideline.md`](./ui-guideline.md)（`--control-border` navy 2px、`--radius-control` pill、`--shadow-control`） | 4.3.1 |
| 状态 / 表单 | React Query · Zustand · RHF + Zod + `@hookform/resolvers` | 5.101.1 · 5.0.14 · 7.80.0 + 4.4.3 + latest |
| 存储 | PostgreSQL（应用数据） | 17+ |
| ORM / 客户端 | 按项目选型（优先 `pg` / Drizzle；避免引入第二套 ORM） | — |
| AI | `openai` SDK → 通义千问 DashScope compatible-mode | 6.39.0 |
| 测试 | Vitest · RTL · Playwright | 4.1.9 · 16.3.2 · 1.61.1 |

规则：尽量少依赖；优先平台与标准库；**应用持久化使用 PostgreSQL**——禁止把用户/业务数据写入本地 JSON（`data/`）作为正式存储。只接入产品实际需要的第三方能力——不要默认把下文所有服务都接上。

## 部署拓扑（三独立服务）

产品运行时为 **三个可独立部署的服务**（详见 [`architecture.md`](./architecture.md)、[`ADR-006`](./adr/ADR-006-three-independent-services.md)）：

| 服务 | 栈建议 | 持有密钥（示例） |
| --- | --- | --- |
| **mypoke-web** | Next.js 16（本表 UI/BFF 栈） | 会话、App `DATABASE_URL`、Resend、`AGENT_BASE_URL` + 服务凭证、`RAG_BASE_URL` + 服务凭证、TCGdex（目录） |
| **poketrade-agent** | Node/TS HTTP 服务（可与 Web 同 monorepo `apps/agent`） | DashScope chat/vision、TCGdex（C2）、`RAG_BASE_URL` + 凭证；**无** App DB |
| **poke-rag** | Node/TS HTTP 服务（`apps/rag`） | Embedding、RAG `DATABASE_URL`（pgvector）；**无** 用户会话 |

浏览器只访问 Web。Agent / RAG 端口不对公网。本地 `make up` 应拉起三者（+ Postgres）。

## 最小依赖策略

- 尽量少用依赖——优先平台能力、标准库与现有技术栈，再考虑新增包。
- 保持架构干净：不为「以防万一」引入可选库。
- **存储：PostgreSQL 为唯一正式持久化**。禁止使用本地 JSON 文件、MongoDB、服务端 SQLite 等作为应用数据存储（fixtures / 测试种子除外）。

## 国家 / 地区限制

可用性可能变化；在该地区构建或运行时，优先使用替代方案。

### 中国大陆

| 不可用 / 不稳定 | 替代方案 |
| --- | --- |
| **OpenAI（ChatGPT API）**（`api.openai.com`） | **DashScope（通义千问）** — OpenAI 兼容 + 原生图像 API |
| **Google Maps Platform**（客户端/服务端直连） | **高德地图（AMap）** · 或仍需 Google 数据时用 **Google Maps MCP for China**（`GMAPS_MCP_URL` / `GMAPS_MCP_BEARER`） |
| **npmjs.org** 注册源（慢或被拦） | **npmmirror** — `https://registry.npmmirror.com` |

### 香港

| 不可用 / 不稳定 | 替代方案 |
| --- | --- |
| **OpenAI（ChatGPT API）**（`api.openai.com`） | **DashScope（通义千问）** — OpenAI 兼容 + 原生图像 API |
| **npmjs.org** 注册源（往往较慢） | **npmmirror** — `https://registry.npmmirror.com` |

说明：

- 香港一般可直连 Google Maps；高德 / Maps MCP 主要用于中国大陆。
- 面向中国大陆或香港的项目，默认 LLM 优先使用 Qwen DashScope。

## npm 安装

在**中国大陆**与**香港**，请通过阿里云 npmmirror 安装包：

```bash
npm config set registry https://registry.npmmirror.com
# 或单次：
npm install --registry=https://registry.npmmirror.com
```

其他地区可用默认 npm 注册源。

## 第三方能力与 API

### DashScope（通义千问）对话能力：`QWEN_CHAT_MODEL`

- API 配置
  - Model-name=`QWEN_CHAT_MODEL`（按项目可降级 `QWEN_CHAT_MODEL_FALLBACK`）
  - Host=`QWEN_HOST`
  - API-Key=`QWEN_API_KEY`
  - Base_URL=`QWEN_BASE_URL`
  - Workspace=`QWEN_WORKSPACE` · Region=`QWEN_REGION`
- 技术要点
  - 端点：经 `openai` SDK 调用 OpenAI 兼容 `/chat/completions`
  - 参数：在 OpenAI 兼容面使用 `max_completion_tokens`（**不要**用 `max_tokens`）
  - 用途：LLM 对话、JSON 生成、嵌入
  - **中国大陆 / 香港优先选用**
  - 失败时：向调用方返回错误，供组件展示错误并重试——禁止静默空成功
  - 产品行为：见项目需求文档

### DashScope（通义千问）视觉读卡：`QWEN_VL_MODEL`

- API 配置
  - Model-name=`QWEN_VL_MODEL`（例：`qwen-vl-plus`；本仓库 MaaS 已验证可用）
  - 共用 `QWEN_API_KEY` / `QWEN_BASE_URL` / `QWEN_WORKSPACE`（OpenAI 兼容 `/chat/completions` + `image_url`）
- 技术要点
  - 用途：Agent C1 `read_card_from_image` / task `image_search`
  - **禁止**用纯文本聊天模型（如 `qwen-plus`）冒充 VL：接口可能接受 `image_url`，但会返回 `confidence: 0`、空线索，UI 表现为「未能识别可用线索」
  - 未配置 `QWEN_VL_MODEL` 时 Agent 应显式失败（`VISION_FAILED`），不得静默回退到 `QWEN_CHAT_MODEL`（除非其名称本身含 `vl`）
  - 服务端先将卡图长边缩至约 1024px JPEG 再送模

### DashScope（通义千问）图像生成：`QWEN_IMAGE_MODEL`

- API 配置
  - Model-name=`QWEN_IMAGE_MODEL`
  - Host=`QWEN_HOST`
  - API-Key=`QWEN_API_KEY`
  - Base_URL（原生）=`QWEN_NATIVE_BASE_URL`
- 技术要点
  - 端点：原生 `…/services/aigc/multimodal-generation/generation`（不要假设与 OpenAI `/images` 一一对应）
  - 参数：仅使用 `QWEN_IMAGE_MODEL` **API 文档已记载**的 size、quality、参考图字段——禁止自造尺寸或画质档位
  - 用途：文生图 / 图像编辑
  - **性能调优（组件目标 ≤20s；软提示约 10s——见「性能」）：**
    - 使用任务可接受的**最低**文档尺寸与画质——不要为「更好效果」擅自升高；不支持的参数会失败或浪费时间
    - **每个逻辑请求一张图**（`n: 1` 或厂商等价参数）；禁止对同一输出并行重复调用
    - **在服务端缩小参考图**后再做多模态 / 编辑（例如长边约 1024px，合理 JPEG/WebP），以降低上传与上游处理耗时
    - **短而结构化的提示词**——只写任务摘要；避免重复界面上已展示的长上下文
    - 文本已可用时，**不要**把依赖的文本 LLM 与图像生成串在同一关键路径上——先返回文本，再尽快返回图像
    - 服务端路由：复用单一 HTTP 客户端；出站 **HTTP 超时约 25s**（高于 20s 目标的缓冲）——**不要**另做一套 **10s 硬中止**，在 UI 仍显示进度时把请求掐掉
    - 上游较慢时：保持请求直至超时/错误；客户端约 10s 后提示「还需要更多时间」（见「性能」）——禁止把服务端切断映射成「Timeout」字样
    - 重试：每条尝试路径最多 **一次** 由用户显式触发的重试；禁止在 20s 内自动循环重试
  - 失败时：向调用方返回错误——禁止静默空图
  - 产品行为：见项目需求文档


### Resend 能力：事务性邮件

- API 配置
  - Service=`Resend`（或 SMTP）
  - Host=`RESEND_HOST`（或 `SMTP_URL`）
  - API-Key=`RESEND_API_KEY`（或 SMTP 用 `SMTP_URL`）
  - Base_URL=`RESEND_BASE_URL`
- 技术要点
  - 事务性邮件（如密码重置、引导邮件）
  - 密钥管理：`RESEND_KEY_MGMT_SITE` · `import { Resend } from 'resend'`
  - 失败时：向调用方返回错误——未获提供商确认前不得声称发送成功
  - 产品行为：见项目需求文档


### TCGdex 能力：宝可梦 TCG 目录

- API 配置
  - Service=`TCGdex`
  - Host=`TCGDEX_HOST`
  - API-Key=无
  - Base_URL=`TCGDEX_BASE_URL`
- 技术要点
  - 目录、系列、图片、市场价格（TCGPlayer USD、Cardmarket EUR）、短期价格趋势（avg1/7/30）
  - 开源 · 无需密钥 · 文档见 `TCGDEX_DOCS`
  - 冒烟测试 2026-07-24：约 0.6s，卡牌详情含定价 · TCG 交易/价值分析 MVP 优先
  - 失败时：向调用方返回错误——禁止静默空成功
  - 产品行为：见项目需求文档


### PostgreSQL 能力：应用持久化

- API 配置
  - Service=`PostgreSQL`
  - Host=`DATABASE_HOST`
  - Port=`DATABASE_PORT`（默认 `5432`）
  - User=`DATABASE_USER`
  - Password=`DATABASE_PASSWORD`
  - Database=`DATABASE_NAME`
  - URL=`DATABASE_URL`（`postgresql://USER:PASSWORD@HOST:PORT/NAME`，优先使用此连接串）
- 技术要点
  - 用途：用户账户、卡册/想要/有过、品相与估值结果、会话与密码重置令牌等业务数据
  - **禁止**将上述数据写入本地 JSON（`data/`）作为正式存储
  - 连接仅在服务端使用——禁止 `NEXT_PUBLIC_*` 暴露数据库凭证
  - 失败时：向调用方返回错误——禁止静默空成功或假装已写入
  - 产品行为：见项目需求文档

## 环境变量

将密钥复制到 `.env.local`（已 gitignore；勿提交）。不要在源码中硬编码。规格仅列出**环境变量代码**——本地自行填值。模板见 [`keys.cn.example.md`](./keys.cn.example.md)。

```env
# QWEN DashScope（通义千问）
QWEN_API_KEY=
QWEN_HOST=
QWEN_BASE_URL=
QWEN_NATIVE_BASE_URL=
QWEN_WORKSPACE=
QWEN_REGION=
QWEN_CHAT_MODEL=
QWEN_CHAT_MODEL_FALLBACK=
QWEN_IMAGE_MODEL=
QWEN_KEY_MGMT_SITE=


# 邮件 / Resend
RESEND_API_KEY=
RESEND_HOST=
RESEND_BASE_URL=
RESEND_KEY_MGMT_SITE=
SMTP_URL=

# PostgreSQL
DATABASE_URL=
DATABASE_HOST=
DATABASE_PORT=
DATABASE_USER=
DATABASE_PASSWORD=
DATABASE_NAME=

```

## 性能

**延迟（所有组件——仅此一套约定）：**

- 软提示：约 **10s** 后展示「还需要更多时间」，同时继续等待（禁止使用「Timeout」字样）
- 目标：每个组件在 **≤20s** 内就绪
- **不要**另做一套冲突的 10s 硬超时，在无用户可见状态时提前放弃组件

**加载策略（所有组件）：**

- 独立组件之间**并行**请求
- 各块完成后即**流式 / 渲染**——不要因最慢的一块卡住整页
- 等待期间展示**按组件**的提示与进度
- **列表 / 目录分段加载**：官方全集、搜索结果、系列总览、我的卡册、想要的卡等大列表按页或游标分段拉取并追加——禁止一次性加载全量目录或全量用户副本；首屏尽快可交互（产品行为见需求文档）

**降级：**

- 仅在上游失败，或用户可见等待路径结束后组件仍为空时，使用**本地降级**
- **不要**在约 10s 时静默切到降级，而 UI 仍暗示正在实时生成

## 实现陷阱（必须遵守）

实现时对照项目需求文档核对：

| 领域 | 约定 |
| --- | --- |
| **地区 / LLM** | 中国大陆 / 香港 OpenAI 不可用或不稳定——使用 DashScope；不要假设全球统一 LLM 主机 |
| **对话** | OpenAI 兼容对话面使用 `max_completion_tokens`——**不要**用 `max_tokens` |
| **图像（DashScope）** | 原生多模态生成端点——不要假设 OpenAI `/images` 参数一一映射；仅用文档记载的 size/quality；见 DashScope 图像下的性能调优 |
| **地图** | 单一服务端 `GOOGLE_MAPS_API_KEY`——禁止 `NEXT_PUBLIC_*`；中国大陆默认高德，或用 Google Maps MCP；避免从大陆直连 Google 客户端 |
| **Tripadvisor** | 仅使用 Terra 主机；返回 UI 前将本地化字段展平为普通字符串 |
| **AKShare MCP** | 需要本地 `uv` / `uvx`；无 API Key——不要为其伪造 Finnhub 式 token |
| **延迟** | 软提示约 10s · 就绪目标 ≤20s——**仅此一套约定**（见「性能」——所有组件） |
| **存储** | PostgreSQL 为正式持久化——禁止本地 JSON 作为业务数据源；凭证仅服务端环境变量 |
| **列表加载** | 大列表分段加载（页/游标）——禁止一次性拉全量 TCGdex 目录或全量用户副本 |
| **密钥** | 仅通过 `.env.local` 环境变量——切勿在规格或仓库中提交真实密钥 |
