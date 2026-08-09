# TCGdex 卡片多语言探针

探针日期：2026-08-09  
端点：`GET {TCGDEX_BASE_URL}/{lang}/cards/{id}`（示例 `https://api.tcgdex.net/v2`）

## 结论

**存在多语言版本**，通过 URL 路径前缀 `{lang}` 切换，而非同一响应内嵌多套文案。

| 维度 | 行为 |
| --- | --- |
| 卡片 ID | 同一印刷版跨语言 **ID 相同**（如 `base1-4`） |
| 名称 / 描述 | 随 `{lang}` 本地化（`name`、`description` / `effect`） |
| 系列名 / 稀有度 | 随语言本地化（如 EN `Base Set` → FR `Set de Base`） |
| 图片 URL | 含语言段（如 `…/en/base/base1/4` vs `…/fr/base/base1/4`） |
| 覆盖范围 | **按语言 + 卡池**；并非每种语言都有全库 |

## 探针样本：`base1-4`（喷火龙 / Charizard）

| lang | HTTP | name | description（摘要） |
| --- | --- | --- | --- |
| `en` | 200 | Charizard | Spits fire that is hot enough to melt boulders… |
| `fr` | 200 | Dracaufeu | Il peut fondre la roche de son souffle brûlant… |
| `de` | 200 | Glurak | （该样本无 `description` 字段） |
| `it` | 200 | Charizard | Sputa fiamme così intense da sciogliere le rocce… |
| `ja` | 404 | — | 该 ID 在日文库不存在 |
| `es` | 404 | — | |
| `zh-cn` / `zh-tw` / `ko` | 404 | — | |

## 日文库独立卡池示例

- `GET /ja/cards/M5-001` → 200，`name`: トロピウス，含日文 `description`
- `GET /en/cards/M5-001` → 404

说明：部分语言（尤其 `ja`）有**独立系列/卡池**，不能假设任意 `cardId` 在所有 `{lang}` 下均可解析。

## 产品含义（MyPoke.trade）— 已定策略（2026-08-09 更新）

探针证明 **`ja` 等卡池与 `en` ID 不对齐**（如 `base1-4` 在 `ja` 为 404）。因此产品**不**用 TCGdex `{lang}` 切换来做 UI 本地化。

1. **图鉴正文与默认卡图：始终请求 TCGdex `en`**（`/en/cards/{id}`）。
2. **UI locale（`zh-CN` / `ja` / `en`）** 由产品 i18n + **poketrade-agent 翻译**完成；见需求「界面语言 vs 卡片内容语言」与 `AGT-TR-001`。
3. 官方卡片信息行「语言」表示**印刷版语言**（如 EN），不是 UI locale。
4. 目录筛选芯片文案为 **`印刷语言 · {值}`**（如 `印刷语言 · 英文版`）；与页头界面语言切换分离。
5. 副本绑定 `tcgdex_card_id`；自定义图与品相不受 UI locale 影响。

## 参考

- [TCGdex Card 对象](https://tcgdex.dev/reference/card)
- 项目内探针脚本可复用：`scripts/verify-apis.ts`（连通性）；本结论来自 `base1-4` 多 lang 实测。
