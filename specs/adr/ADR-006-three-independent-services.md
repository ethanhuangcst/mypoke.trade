# ADR-006: WebApp、Agent、RAG 为三个独立服务

## Status

Accepted

## Context

早期 MVP 将 `poketrade-agent` 与 Poke-RAG Retriever 放在 Next.js BFF 同进程内同步编排，以降低起步成本。随着能力（读卡、估价、翻译、prefetch）与时延/密钥/扩缩需求增加，同进程耦合带来：

- AI 长请求阻塞 Web 进程
- LLM / Embedding 密钥与会话密钥同生命周期
- RAG 索引构建与 Web 发布绑死
- 无法按负载独立扩缩 Agent 与检索

## Decision

MyPoke.trade 以 **三个独立服务** 部署与演进（各自进程、各自发布、网络 API 通信）：

| 服务 | 名称（逻辑） | 职责 |
| --- | --- | --- |
| **1. WebApp** | `mypoke-web` | Next.js UI + BFF：鉴权、目录/收藏、直调 TCGdex（浏览/文字搜）、调用 Agent/RAG 的 HTTP 客户端、用户库读写 |
| **2. Agent** | `poketrade-agent` | 短循环 harness：task API、DashScope、TCGdex MCP（C2）、调用 RAG 服务（C3）；**无**用户业务库直写 |
| **3. RAG** | `poke-rag` | 检索 / prefetch / 索引构建；语料与向量索引所有权；**不**跑 Agent 循环 |

约束：

1. 浏览器 **只** 访问 WebApp。
2. Agent 与 RAG **不**暴露给浏览器；仅服务间调用（内网 + 服务凭证）。
3. 估值等业务落库由 **WebApp** 在收到 Agent 结构化结果后写入 PostgreSQL。
4. 本地与生产均按三服务建模（可用 compose 一键起）；禁止把 Agent/RAG 实现回并进 Next 路由「当作永久架构」。

## Consequences

- 需定义 WebApp↔Agent、WebApp↔RAG、Agent↔RAG 的 HTTP（或等价）契约与超时。
- `make up` / 部署清单须覆盖三进程（外加 PostgreSQL）。
- 测试可按服务拆分 CI 包；契约测可用 stub 对端——**但 MVP 功能闭环验收必须打真实 LLM / API / Agent / RAG**（见 [`mvp-plan.md`](../mvp-plan.md) §0）；CI 绿不等于闭环完成。
- 演进（异步估价队列）优先发生在 **Agent 服务内部**，不改变三服务边界。

## Date

2026-08-09

## Amendments

| 日期 | 说明 |
| --- | --- |
| 2026-08-09 | 澄清：三服务独立 ≠ 允许用 stub 冒充 MVP 闭环；闭环定义见 mvp-plan §0 |
| 2026-08-09 | 交付粒度改为十期（M01–M10）；闭环按「路径所用依赖必真」 |
