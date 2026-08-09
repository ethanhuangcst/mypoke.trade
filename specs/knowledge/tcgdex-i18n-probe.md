# TCGdex 卡片多语言探针

探针日期：2026-08-09  
端点：`GET {TCGDEX_BASE_URL}/{lang}/cards/{id}`（示例 `https://api.tcgdex.net/v2`）

## 结论

**存在多语言版本**，通过 URL 路径前缀 `{lang}` 切换，而非同一响应内嵌多套文案。

| 维度 | 行为 |
| --- | --- |
| 卡片 ID | **同市场印刷**跨部分语言可能同 ID；**不同语言卡池**常有独立系列/ID（尤其 `ja`、`zh-tw` vs `en`） |
| 名称 / 描述 | 随 `{lang}` 本地化（`name`、`description` / `effect`） |
| 系列名 / 稀有度 | 随语言本地化（如 EN `Base Set` → FR `Set de Base`） |
| 图片 URL | 含语言段（如 `…/en/base/base1/4` vs `…/zh-tw/SV/SVC/001`） |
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
| `zh-cn` / `zh-tw` / `ko` | 404 | — | 该 **Base Set EN id** 在中文库不存在 |

## 日文 / 繁中独立卡池示例

- `GET /ja/cards/M5-001` → 200，`name`: トロピウス；`GET /en/cards/M5-001` → 404
- `GET /zh-tw/cards?name=皮卡丘` → 多条繁中印刷（如 `SVC-001` 皮卡丘ex）；`GET /en/cards/SVC-001` → 404
- `GET /zh-cn/cards?name=皮卡丘` → 覆盖极薄（探针时仅数条），且 ID 与 `en`/`zh-tw` 不对齐

说明：不能假设任意 `cardId` 在所有 `{lang}` 下均可解析。

## 产品含义（MyPoke.trade）— 已定策略（2026-08-09 更新）

探针证明 **`ja` / `zh-tw` 等卡池与 `en` ID 常不对齐**。因此产品**不**用「换 TCGdex `{lang}`」来做 **UI 本地化**。  
**繁中印刷**与**日语印刷**是真实市场卡池，须经 **印刷语言筛选**（`zh-tw` / `ja`）显式选择，而不是藏在 UI locale 里。

1. **UI locale（`zh-CN` / `ja` / `en`）** → 产品 i18n；英文印刷的图鉴正文可由 **poketrade-agent `translate`** 译为 UI locale（`AGT-TR-001`）。
2. **印刷语言筛选** → 选择 TCGdex 卡池：`en`（默认）· `zh-tw` · `ja` · `all`。决策见 [`ADR-007`](../adr/ADR-007-print-language-pools.md)；细则 [`ui/print-language-pools.md`](./ui/print-language-pools.md)。
3. **英文印刷：** 列表/详情请求 `/en/cards/…`；卡图为 en 资产。
4. **繁中印刷：** 列表/详情请求 `/zh-tw/cards/…`；稳定引用 `zh-tw.{id}`。
5. **日语印刷：** 列表/详情请求 `/ja/cards/…`；稳定引用 `ja.{id}`（与 `en` ID 常不对齐，属预期）。
6. **不做产品卡池：** `/zh-cn`（覆盖不足且不对齐）。
7. **文字搜索：**
   - `printLang=en`：中文/日文物种名 → 英文别名后再查（`resolve-search-name.ts`）
   - `printLang=zh-tw`：中文名直查；英文/日文 → 繁中别名
   - `printLang=ja`：假名直查；英文/中文 → 日文别名
   - `printLang=all`：八池（en/fr/it/de/es/pt/zh-tw/ja）分别解析后合并（ADR-020）
8. 官方卡片信息行「语言」= **印刷语言**（EN / 繁中 / 日），不是 UI locale。
9. 副本绑定需能区分印刷池（稳定 card ref）；自定义图与品相不受 UI locale 影响。

## 参考

- [TCGdex Card 对象](https://tcgdex.dev/reference/card)
- [Filtering](https://tcgdex.dev/rest/filtering-sorting-pagination)
- 项目内：`scripts/verify-apis.ts`；别名再生 `scripts/generate-species-name-aliases.mjs`
