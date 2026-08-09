# Poke-RAG 知识源调研

调研日期：2026-08-09  
方法：公开资料检索 + 项目既有规格（`requirement.md` / `architecture.md`）对照  
产出规格：[`specs/rag/rag-design.md`](../../rag/rag-design.md) · [`requirement.md`](../../requirement.md)「Poke-RAG」

---

## 调研问题

1. Poke-RAG 应从哪里获得 Pokémon TCG **领域知识**（相对 TCGdex 结构化数据）？
2. 「全网知识 + 用户浏览卡片时后台异步获取」是否合理？
3. RAG 在本产品里 **做什么、不做什么**？

---

## RAG 工作机制（简述）

RAG（Retrieval-Augmented Generation）= **先查资料，再回答**：

1. **离线**：把策展后的文本切块 → 嵌入向量 → 写入索引（如 pgvector）
2. **在线**：用查询（卡名、品相、系列等）检索最相关的 **top-k 片段**
3. **生成**：Agent/LLM 在 **片段 + TCGdex 市价 + 用户品相** 基础上推理（如 C5 估价）

Poke-RAG **不是**第二个图鉴 API；它是给 C3 的 **参考书**，主要服务 **C5 估价** 与品相语境，不替代 C2。

---

## 产品设想评估

| 设想 | 结论 | 说明 |
| --- | --- | --- |
| 覆盖尽量广的 Pokémon 卡领域知识 | **合理** | 通过 **离线策展** 从多来源摘录入库，而非运行时爬全网 |
| 浏览印刷版时 **异步** 拉相关知识、不拖慢页面 | **合理** | = **在线 prefetch 检索结果** 写入短 TTL 缓存；ingest 仍在离线完成 |
| 用户看卡时 **实时爬全网** 建库 | **不合理** | 与架构 MVP 反模式冲突；慢、不可溯源、难验收、与 TCGdex 职责重叠 |
| RAG 存实时牌价 | **不合理** | USD 数值走 **TCGdex MCP（C2）**；RAG 只解释 **Market Price 语义** 等 |

**推荐模式（已写入 rag-design）：**

```text
外部资料 → 离线摘录/自写 → knowledge/corpus/ → 索引
用户打开官方卡片 → BFF 异步 prefetch top-k → 缓存
用户估价 → C3 读缓存或同步检索 → 超时则降级（仅 C2+LLM）
```

---

## 与系统模块分工

| 数据类型 | 负责模块 | 是否进 RAG |
| --- | --- | --- |
| 卡名、系列、编号、描述、官方图 | TCGdex MCP（C2） | 否 |
| USD / EUR 市价快照 | TCGdex MCP（C2） | 否 |
| NM/LP/MP/HP/DMG 标准、瑕疵、PSA 对照 | Poke-RAG（C3） | 是 |
| Market Price vs Listed Median 等 **价格语义** | Poke-RAG | 是（无数值表） |
| Holo / Reverse Holo / 1st Ed 消歧 | Poke-RAG | 是 |
| 防伪、假 slab 风险 | Poke-RAG | 是（语境） |
| 非官方估价免责 | Poke-RAG + Agent prompt | 是 |
| 用户上传照片 | C4 多模态 | 否 |

Agent 须区分：**MCP 市价** / **RAG 摘录** / **LLM 推断**。

---

## 知识源调研清单

以下为 2026-08-09 公开检索得到的 **候选来源**。入库须 **摘录或自写摘要**，带 `source_id`；完整清单与 ingest 流程见 [`rag-design.md`](../../rag/rag-design.md) §4–§5。

### 品相与 conditioning

| 来源 | URL | 可提取知识 | 证据类型 |
| --- | --- | --- | --- |
| TCGplayer Card Conditioning Standards（PDF） | https://mktg-assets.tcgplayer.com/web/seller/guides/Card-Conditioning-Standards.pdf | NM–Damaged、瑕疵类型、点数制；与产品五档 **直接对齐** | 市场平台官方卖家指南 |
| TCGplayer 品相标准发布说明 | https://www.prnewswire.com/news-releases/tcgplayer-unveils-industry-leading-card-conditioning-standard-301491073.html | 2022 标准背景、认证中心 | 新闻稿 |
| PSA Grading Standards | https://www.psacard.com/gradingstandards | Centering 比例、四角/边/表面、Gem Mint 10 | 评级机构官方 |
| PSA Grade Explanation | https://support.psacard.com/s/article/grade-explanation | **最低项定档**（非四维度平均） | 评级机构官方 |
| PSA Grader Notes | https://www.psacard.com/articles/articleview/11063/grader-notes-for-greater-clarity | 缺陷分类示例 | 评级机构官方 |
| Cardmarket Card Condition | https://help.cardmarket.com/CardCondition | Mint–Poor 7 档；与 US 尺度对照 | 欧洲市场 Help |
| Cardmarket Incorrect Card Grade | https://help.cardmarket.com/en/incorrect-card-grade | 差一档约 10% 补偿、主观性 | 欧洲市场 Help |
| Cardmarket Seller Guide | https://help.cardmarket.com/en/SellerGuide | 保守 grading、「有疑问就降档」 | 欧洲市场 Help |
| Eyevo 日文状态指南 | https://eyevotcg.com/jp/blog/pokemon-card-condition-guide/ | NM–Damaged、PSA 对照、日英市场桥接 | 第三方博客（需交叉验证） |
| カーナベル S/A/B/C | https://www.ka-nabell.com/ec/sell/pokemon/conditions | 日本店独尺度、伤型样例 | 日本店规则 |
| カードショップグラン 状态说明 | https://www.grand-my.jp/user_data/handling | S–D 档、多言語版初期伤 | 日本店规则 |
| 白石買取 伤型减额 | https://shiraishi-co.info/column/pokeka-scratch/ | 伤型与减额 **参考**（非 universal 公式） | 买取店专栏 |

**推断：** 产品品相码应对齐 **TCGplayer 五档**；PSA 10 点尺度用于解释 raw vs slab，**不能**与 NM/LP 1:1 混用；日本店尺度入库时需 **映射表**（topic: `condition.regional-ja`）。

**建议自写语料（无版权风险）：** 五档映射表、raw vs PSA 桥接、grading 主观性说明 → `knowledge/corpus/condition/`（见 rag-design `self-*` source_id）。

### 价格语义与估价语境

| 来源 | URL | 可提取知识 | 证据类型 |
| --- | --- | --- | --- |
| TCGplayer Market Price Help | https://help.tcgplayer.com/hc/en-us/articles/213588017-TCGplayer-Market-Price | **成交**加权、非挂牌价 | TCGplayer 官方 Help |
| TCGplayer 价格点说明 | https://help.tcgplayer.com/hc/en-us/articles/222376867-What-do-the-different-price-points-on-TCGplayer-com-mean | Market / Listed Median / Volatility 区别 | TCGplayer 官方 Help |
| InVelocity Market Price 解读 | https://invelocity.app/blog/tcgplayer-market-price-explained | 时间衰减、outlier 过滤（公式未公开） | 第三方解读 |
| pokemonpricing.com | https://pokemonpricing.com/what-tcgplayer-market-price-does-and-does-not-tell-you/ | 低成交量卡更新慢、Listed Median 陷阱 | 第三方解读 |

**推断：** TCGdex USD 锚点应对齐 **Market Price 语义**；RAG 应教会 Agent：**同卡不同品相独立市价**、**挂牌价≠成交价**；blog 上的「NM=85% 市价」类系数仅作 **参考语境**，不得硬编码为产品公式。

### 变体、稀有度与印刷

| 来源 | URL | 可提取知识 | 证据类型 |
| --- | --- | --- | --- |
| TCGplayer 稀有度 Help | https://help.tcgplayer.com/hc/en-us/articles/360025636074 | 符号、Holo、Reverse Holo、Secret Rare | TCGplayer 官方 Help |
| Pokémon.com SV 稀有度说明 | https://www.pokemon.com/uk/pokemon-news/pokemon-tcg-scarlet-and-violet-revamps-pokemon-tcg-card-aesthetic | Double Rare / IR / SIR / Hyper Rare | The Pokémon Company 新闻 |
| Pokémon Support 卡库用法 | https://support.pokemon.com/hc/en-us/articles/360001025274-How-do-I-use-the-Trading-Card-Game-database | 按稀有度检索 | 官方 Support |
| Bulbapedia Holofoil | https://bulbapedia.bulbagarden.net/wiki/Holofoil | Holo、Reverse Holo、1st Edition 历史 | 社区 wiki（CC BY-NC-SA） |
| Cardmarket Pokémon 上架指南 | https://help.cardmarket.com/en/finding-and-listing-pokemon-cards | **Reverse Holo 不是稀有度**、1st Ed 识别 | Cardmarket Help |
| Pokémon CardDex PDF（老系列） | https://assets.pokemon.com/assets/cms/pdf/tcg/carddex/ | 老版 H/R/U/C 字母 | 官方 PDF |
| BinderCollection 稀有度说明 | https://www.bindercollection.com/guides/rarities | Normal vs Reverse Holo 槽位 | 第三方指南 |

**推断：** 常见 listing 错误（Reverse Holo 当稀有度）会导致 **错误印刷版/错误市价**；语料应强调 **finish vs rarity**。

### 真伪与交易风险

| 来源 | URL | 可提取知识 | 证据类型 |
| --- | --- | --- | --- |
| Pokémon Support 防伪 | https://support.pokemon.com/hc/en-us/articles/360002068953 | 透光测试、价格过低警示 | 官方 Support |
| Beckett 假卡识别 | https://www.beckett.com/news/how-to-spot-a-fake-pokemon-card/ | 背图、黑芯层、63×88mm | 媒体/收藏指南 |
| PSA Cert 验证 | https://www.psacard.com/cert | 真号假壳、须图像比对 | 评级机构官方 |

**推断：** 高价值 raw 卡估价语境可附带 **防伪 checklist**；slab 场景强调 cert 号可被复用到假壳上。

---

## 明确不作为 RAG 来源

| 条目 | 原因 |
| --- | --- |
| TCGdex / Pokémon API 全量卡表 | 结构化 C2，重复且难维护 |
| TCGplayer / Cardmarket **实时 API 牌价** | 数值 C2，须 `fetched_at` |
| eBay / 社交媒体 / Discord 实时流 | 噪声、版权、不可溯源 |
| 用户请求触发的搜索引擎 / 全网爬虫 | 架构明确反模式 |
| 整篇镜像第三方长文 | 许可与索引体积；只摘录 |

---

## 许可与策展注意

| 来源类型 | 注意 |
| --- | --- |
| TCGplayer / Cardmarket Help | 摘录；市价数字仍来自 MCP |
| PSA / Pokémon Support | 短引 + 链接；不声称官方合作 |
| Bulbapedia | CC BY-NC-SA；控制摘录长度；`license_note` 必填 |
| 买取店 / Blog | 标 `source_type: blog`；减额表为 **参考非规则** |
| 团队自写 `self-*` | 映射表、免责优先自写，降低版权风险 |

---

## 对规格的影响（2026-08-09）

以下结论已沉淀到产品文档：

| 结论 | 文档 |
| --- | --- |
| 离线 ingest + 在线 prefetch/retrieve | [`rag-design.md`](../../rag/rag-design.md) §5 |
| 知识源清单与 `source_id` | [`rag-design.md`](../../rag/rag-design.md) §4 |
| 业务边界、降级、异步 prefetch | [`requirement.md`](../../requirement.md)「Poke-RAG」 |
| 非实时爬全网 | [`architecture.md`](../../architecture.md) MVP 反模式 |
| RAG 片段翻译 | [`agent-ac.md`](../../agent/agent-ac.md) · AGT-TR-001 |

**尚未落地：** `knowledge/corpus/` 实体语料文件；`RAG-*` 独立 Gherkin AC。

---

## 后续维护

- **复查触发：** TCGplayer Conditioning PDF / Market Price Help / PSA Grading Standards 页面变更
- **不宜一次性 manual 重复：** 同一 URL 是否更新 → 离线 diff → PR 更新 corpus → 重跑 `build-index`
- **监控候选：** Help Center 页面 hash 变化生成「语料待更新」工单（实现期）

## 参考

- [`rag-design.md`](../../rag/rag-design.md) — 实现真相（ingest、schema、API 契约）
- [`tcgdex-i18n-probe.md`](../tcgdex-i18n-probe.md) — 为何不拿 TCGdex `{lang}` 池当 RAG/展示源
- [`agent/capabilities.md`](../agent/capabilities.md) — C3 在 C1–C6 中的位置
