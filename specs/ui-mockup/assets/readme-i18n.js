/**
 * README mockup locale switch (zh-CN / en).
 * Demonstrates i18n shape for product /[locale]/readme (zh-CN / en).
 */
(function () {
  var dict = {
    "zh-CN": {
      "localeGroup": "语言",
      "nav.catalog": "官方全集",
      "nav.binder": "我的卡册",
      "nav.want": "想要的卡",
      "nav.readme": "系统架构",
      "nav.account": "用户管理",
      "hero.title": "架构说明",
      "hero.lead":
        "<p>MyPoke.trade 以三个独立服务部署：</p><ul><li><strong>mypoke-web</strong>（UI + BFF）</li><li><strong>poketrade-agent</strong>（任务型 Agent）</li><li><strong>poke-rag</strong>（检索与索引增强知识库 · <strong>Corpus</strong> 框架）</li></ul><p>浏览器只访问 Web；Agent / RAG 仅服务间调用。</p>",
      "meta.region": "面向 CN / HK · LLM：qwen / 千问",
      "meta.catalog": "目录数据：TCGdex MCP",
      "meta.db": "用户库与向量库逻辑分离",
      "goals.title": "架构目标",
      "goals.thGoal": "目标",
      "goals.thMeaning": "含义",
      "goals.browse": "目录可浏览",
      "goals.browseDesc": "未登录可查 TCGdex、搜索（含以图搜卡）、看印刷版详情",
      "goals.persist": "收藏可持久",
      "goals.persistDesc": "已有 / 有过 / 想要副本存 App PostgreSQL，按用户隔离",
      "goals.ai": "AI 可辅助",
      "goals.aiDesc": "独立 Agent：读卡、目录定位、品相、估价、翻译、缺价估算",
      "goals.rag": "知识可检索",
      "goals.ragDesc":
        "独立 RAG：Corpus 框架（仓库版本化语料）→ embedding → retrieve / prefetch",
      "goals.degrade": "故障可降级",
      "goals.degradeDesc": "Web / Agent / RAG / MCP / LLM 任一失败不得拖垮可浏览面",
      "goals.latency": "时延可预期",
      "goals.latencyDesc": "软提示约 10s；同步 task 就绪目标 ≤20s",
      "goals.evolve": "可独立演进",
      "goals.evolveDesc": "三进程独立发布与扩缩（ADR-006）",
      "diagram.title": "逻辑视图",
      "diagram.prose":
        "分层对应 <code>specs/architecture.md</code> §2：Browser → WebApp BFF → Agent / RAG → 外部与数据。",
      "diagram.aria": "三服务逻辑架构图",
      "diagram.webSub": "UI + BFF · 会话 · 用户库唯一写入口",
      "diagram.agentSub": "Task API · harness · 无 App DB 凭证",
      "diagram.note": "实线：产品主路径（BFF → Agent / RAG）· 虚线：出站外部依赖",
      "principles.title": "边界原则",
      "principles.thPrinciple": "原则",
      "principles.thMeaning": "含义",
      "p1.title": "浏览器只访问 WebApp",
      "p1.body": "不直连 Agent、RAG、LLM、MCP、数据库或密钥。",
      "p2.title": "三服务边界不可合并为长期架构",
      "p2.body": "Web 管会话与业务落库；Agent 管推理循环；RAG 管知识检索与索引。",
      "p3.title": "WebApp BFF 汇聚产品面",
      "p3.body":
        "鉴权、分页、错误码、i18n <code>messageKey</code>；以服务凭证调用 Agent / RAG。",
      "p4.title": "Agent 无用户业务库写权限",
      "p4.body": "返回结构化结果；Web 写入 <code>valuations</code> / 展示候选。",
      "p5.title": "MCP 只做工具边界",
      "p5.body":
        "Web（目录 / 文字搜）与 Agent（C2）均可调用；业务规则留在 Collection / prompts。",
      "p6.title": "RAG 的 Corpus 与索引由 RAG 服务所有",
      "p6.body": "语料经 Corpus 框架离线入库；Agent 仅经 HTTP 取 top-k。",
      "svc.title": "服务职责",
      "svc.webRole": "UI + BFF · 产品唯一入口",
      "svc.web1":
        "<strong>Auth</strong>：注册 / 登录 / 重置（Resend）",
      "svc.web2": "<strong>Catalog / Search</strong>：调 TCGdex MCP",
      "svc.web3": "<strong>以图搜卡</strong>：调 Agent 识别图片文字",
      "svc.web4":
        "<strong>已有 / 有过 / 想要</strong>：用户卡片副本（卡册）",
      "svc.web5": "<strong>智能估价</strong>：调用 Agent",
      "svc.web6": "<strong>智能估品相</strong>：调用 Agent",
      "svc.web7":
        "<strong>Agent / RAG Client</strong>：超时、凭证、错误映射",
      "svc.agentRole": "LLM：qwen / 千问。能力：",
      "svc.agent1": "<strong>C1</strong> 读卡",
      "svc.agent2": "<strong>C2</strong> 目录定位（MCP）",
      "svc.agent3": "<strong>C3</strong> 知识检索（RAG）",
      "svc.agent4": "<strong>C4</strong> 品相（图片识别与 OCR）",
      "svc.agent5": "<strong>C5</strong> 卡片按品相估价",
      "svc.agent6": "<strong>C6</strong> 卡片内容翻译",
      "svc.agent7": "<strong>C7</strong> 缺挂牌市价估算",
      "svc.ragSum":
        "检索 / prefetch / build-index<br />知识层采用 <strong>Corpus</strong> 框架（Git 真相源）",
      "svc.rag1": "<strong>Corpus</strong>：版本化 Markdown",
      "svc.rag2":
        "<strong>路径</strong>：<code>knowledge/corpus/{topic}</code>",
      "svc.rag3": "condition / valuation / variant / auth",
      "svc.rag4": "<strong>Embedding</strong>：qwen / 千问",
      "svc.rag5": "<strong>索引</strong>：PostgreSQL + pgvector",
      "svc.rag6":
        "<strong>调用</strong>：Agent 同步；Web 异步 prefetch",
      "foot.sources":
        "源文档：<code>specs/architecture.md</code> · <code>specs/adr/ADR-006-three-independent-services.md</code> · app / agent / rag design",
      "foot.route": "产品路由：<code>/[locale]/readme</code>（zh-CN / en）",
    },
    en: {
      "localeGroup": "Language",
      "nav.catalog": "Catalog",
      "nav.binder": "My binder",
      "nav.want": "Want list",
      "nav.readme": "Architecture",
      "nav.account": "Account",
      "hero.title": "Architecture notes",
      "hero.lead":
        "<p>MyPoke.trade deploys as three independent services:</p><ul><li><strong>mypoke-web</strong> (UI + BFF)</li><li><strong>poketrade-agent</strong> (task agent)</li><li><strong>poke-rag</strong> (retrieval-augmented knowledge · <strong>Corpus</strong> framework)</li></ul><p>The browser talks only to Web; Agent / RAG are service-to-service only.</p>",
      "meta.region": "CN / HK · LLM: qwen / 千问",
      "meta.catalog": "Catalog data: TCGdex MCP",
      "meta.db": "App DB and vector DB are logically separated",
      "goals.title": "Architecture goals",
      "goals.thGoal": "Goal",
      "goals.thMeaning": "Meaning",
      "goals.browse": "Browsable catalog",
      "goals.browseDesc":
        "Guests can browse TCGdex, search (incl. image search), and open print details",
      "goals.persist": "Persistent collection",
      "goals.persistDesc":
        "Owned / previously owned / wanted copies in App PostgreSQL, isolated per user",
      "goals.ai": "AI assistance",
      "goals.aiDesc":
        "Standalone Agent: read card, catalog resolve, condition, valuate, translate, missing-listing estimate",
      "goals.rag": "Retrievable knowledge",
      "goals.ragDesc":
        "Standalone RAG: Corpus framework (versioned repo corpus) → embedding → retrieve / prefetch",
      "goals.degrade": "Graceful degradation",
      "goals.degradeDesc":
        "Failure of Web / Agent / RAG / MCP / LLM must not take down browse-only surfaces",
      "goals.latency": "Predictable latency",
      "goals.latencyDesc":
        "Soft wait ~10s; sync task ready target ≤20s",
      "goals.evolve": "Independent evolution",
      "goals.evolveDesc":
        "Three processes publish and scale independently (ADR-006)",
      "diagram.title": "Logical view",
      "diagram.prose":
        "Layers match <code>specs/architecture.md</code> §2: Browser → WebApp BFF → Agent / RAG → externals &amp; data.",
      "diagram.aria": "Three-service logical architecture diagram",
      "diagram.webSub": "UI + BFF · session · sole writer to user DB",
      "diagram.agentSub": "Task API · harness · no App DB credentials",
      "diagram.note":
        "Solid: product path (BFF → Agent / RAG) · Dashed: outbound externals",
      "principles.title": "Boundary principles",
      "principles.thPrinciple": "Principle",
      "principles.thMeaning": "Meaning",
      "p1.title": "Browser only reaches WebApp",
      "p1.body":
        "No direct access to Agent, RAG, LLM, MCP, databases, or secrets.",
      "p2.title": "Three-service boundary is not a temporary merge",
      "p2.body":
        "Web owns session and business persistence; Agent owns the reasoning loop; RAG owns knowledge retrieval and indexing.",
      "p3.title": "WebApp BFF owns the product surface",
      "p3.body":
        "Auth, pagination, error codes, i18n <code>messageKey</code>; calls Agent / RAG with service credentials.",
      "p4.title": "Agent has no write access to the user business DB",
      "p4.body":
        "Returns structured results; Web writes <code>valuations</code> / shows candidates.",
      "p5.title": "MCP is a tool boundary only",
      "p5.body":
        "Web (catalog / text search) and Agent (C2) may call it; business rules stay in Collection / prompts.",
      "p6.title": "RAG owns the Corpus and index",
      "p6.body":
        "Corpus is ingested offline; Agent fetches top-k over HTTP only.",
      "svc.title": "Service responsibilities",
      "svc.webRole": "UI + BFF · sole product entry",
      "svc.web1":
        "<strong>Auth</strong>: register / login / reset (Resend)",
      "svc.web2": "<strong>Catalog / Search</strong>: TCGdex MCP",
      "svc.web3": "<strong>Image search</strong>: Agent - img to text",
      "svc.web4": "<strong>Binder</strong>: Owned / previous / want",
      "svc.web5": "<strong>AI valuation</strong>: call Agent",
      "svc.web6": "<strong>AI condition</strong>: call Agent",
      "svc.web7":
        "<strong>Agent / RAG Client</strong>: timeout, credentials, error mapping",
      "svc.agentRole": "LLM: qwen / 千问. Capabilities:",
      "svc.agent1": "<strong>C1</strong> read card",
      "svc.agent2": "<strong>C2</strong> catalog resolve (MCP)",
      "svc.agent3": "<strong>C3</strong> knowledge retrieve (RAG)",
      "svc.agent4": "<strong>C4</strong> condition (vision + OCR)",
      "svc.agent5": "<strong>C5</strong> value card by condition",
      "svc.agent6": "<strong>C6</strong> translate card content",
      "svc.agent7": "<strong>C7</strong> estimate missing listing price",
      "svc.ragSum":
        "retrieve / prefetch / build-index<br />Knowledge layer uses the <strong>Corpus</strong> framework (Git source of truth)",
      "svc.rag1": "<strong>Corpus</strong>: versioned Markdown",
      "svc.rag2":
        "<strong>Path</strong>: <code>knowledge/corpus/{topic}</code>",
      "svc.rag3": "condition / valuation / variant / auth",
      "svc.rag4": "<strong>Embedding</strong>: qwen / 千问",
      "svc.rag5": "<strong>Index</strong>: PostgreSQL + pgvector",
      "svc.rag6":
        "<strong>Callers</strong>: Agent sync; Web async prefetch",
      "foot.sources":
        "Sources: <code>specs/architecture.md</code> · <code>specs/adr/ADR-006-three-independent-services.md</code> · app / agent / rag design",
      "foot.route": "Product route: <code>/[locale]/readme</code> (zh-CN / en)",
    },
  };

  function apply(locale) {
    var pack = dict[locale] || dict["zh-CN"];
    document.documentElement.lang = locale === "en" ? "en" : "zh-CN";

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var key = el.getAttribute("data-i18n");
      if (pack[key] != null) el.textContent = pack[key];
    });
    document.querySelectorAll("[data-i18n-html]").forEach(function (el) {
      var key = el.getAttribute("data-i18n-html");
      if (pack[key] != null) el.innerHTML = pack[key];
    });
    document.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
      var key = el.getAttribute("data-i18n-aria");
      if (pack[key] != null) el.setAttribute("aria-label", pack[key]);
    });

    document.querySelectorAll(".locale-switch [data-locale]").forEach(function (btn) {
      btn.setAttribute(
        "aria-pressed",
        btn.getAttribute("data-locale") === locale ? "true" : "false",
      );
    });
  }

  document.querySelectorAll(".locale-switch [data-locale]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      apply(btn.getAttribute("data-locale"));
    });
  });

  apply("zh-CN");
})();
