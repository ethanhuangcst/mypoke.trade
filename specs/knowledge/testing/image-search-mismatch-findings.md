---
title: Image search mismatch field findings
type: research-note
status: active
as_of: 2026-08-09
tags:
  - testing
  - vision
  - m08
  - tcgdex
related_spec: specs/app/app-ac.md
related:
  - ./test-cards-pack.md
  - ../ops/agent-image-search.md
  - ../../adr/ADR-012-image-search-print-pool.md
  - ../../adr/ADR-013-image-recognize-auto-search-clear.md
---

# Image search mismatch field findings

Living log of **upload → wrong/empty result** cases from product testing. Append new cases; do not delete prior rows. Fixes may follow separately.

## Summary (rolling)

Image search fails or picks a lookalike when:

1. **名+号不唯一** — same `name` + `localId` exist in multiple sets; UI ranking / filters pick the wrong printing.
2. **缺图被丢弃** — TCGdex brief omits `image` → App `hasCatalogArt` drops the true hit; a sibling with art wins (**错配**), or the **only** hit is dropped (**空结果**)。CDN 常仍有 `…/high.webp`。
3. **系列码 OCR 混淆** — e.g. `M1S` ↔ `SV1S` / `SV1V`；角标分母 **/063** + 监管 **I** 强烈指向 M 系列，不是 SV1S（official 78）。
4. **稀有度硬筛 vs 库缺字段** — VL invents `Rare`; TCGdex has `null` / `"None"` → `rarity=Rare` AND → empty; detail shows `-` / `None`.
5. **同招式再录 / 同种不同画** — same species + identical attack text, different set/art/illustrator; number or set must disambiguate.

Search already **softens set/rarity** when a text query would otherwise be empty (see `searchCards`). That does not fix wrong *non-empty* lookalikes.

---

## Case log

### C1 — ボチ：上传 M 系印刷，结果落到 SV1V

| | 上传（真卡） | 错误结果 | 应命中 |
| --- | --- | --- | --- |
| 名 | ボチ | ボチ | ボチ |
| 招式 | ふむ / とっしん | よみさんぽ / するどいキバ | ふむ / とっしん |
| 画师 | Narumi Sato | Shin Nagasawa | Narumi Sato |
| 监管 | I | G | I |
| ID | — | `ja.SV1V-047` | **`ja.M1S-047`** |

**机制：**

- `ボチ` + `047` → TCGdex 同时返回 `SV1V-047`（有 `image`）与 `M1S-047`（API **无** `image`，CDN 却有图）。
- App `hasCatalogArt` 丢掉无 `image` 的 brief → 网格只剩 SV1V。
- VL 常把 **M1S** 读成 **SV1S**（`SV1S-047` 实际是サダイジャ，名不匹配会空；软放开 set 后又落到名+号竞争）。

**结论：** 缺图过滤 + 名号碰撞 + 系列误读 → 错印刷。

---

### C2 — ネイティオ SV4a：识别 Rare，详情「-」，搜不到

| 层 | 值 |
| --- | --- |
| 真卡 | `ja.SV4a-079` ネイティオ（DOM · ちょうねんりき 80 · sv4a 079/190） |
| VL `rarityHint` | `Rare`（角标多为 U/无字母，不应默认英文 Rare） |
| 筛选 | `rarity=Rare` |
| TCGdex | `SV4a-079.rarity` **缺失**（`undefined`）；同套大量普卡无 rarity，仅 Double rare 等有值 |
| UI | 无 rarity → **「-」/「—」** |
| API | `name=ネイティオ&localId=079&rarity=Rare` → **[]** |

**结论：** VL 乱填稀有度 + 库字段空 + 硬筛 AND → 空结果；「-」是数据缺失，不是搜到了另一张 Rare。

---

### C3 — ネイティ：上传 SV8a，结果落到同种同招式另一印刷（2026-08-09）

| | 上传（图1） | 最可能的错误结果（图2，同种类似） | 应命中 |
| --- | --- | --- | --- |
| 名 | ネイティ | ネイティ | ネイティ |
| 招式 | さんれんづき 10×（掷币×3） | **同一招式文案** | さんれんづき |
| 画师 | ryoma uratsuka | Teeziro（SV4a） | ryoma uratsuka |
| 系列/号 | **sv8a 060/187** | **sv4a 078/190** | **`ja.SV8a-060`** |
| rarity（库） | `"None"` | `null` → UI「-」 | `"None"` |

**证据（TCGdex ja）：**

- `ネイティ` + `060` → **仅** `SV8a-060`（若号读对，不应落到 SV4a）。
- `SV4a-078` 与 `SV8a-060`：同名、同招式效果，**画/系列/号/画师不同** — 典型「看起来像但不完全一样」。
- `ネイティ` + `rarity=Rare` → 空；目标卡 rarity 为字符串 **`None`**（不是 Common/Uncommon）。

**机制（优先假设，待 UI 线索确认）：**

1. VL **漏号或错号**（只填 `ネイティ`，或写成 `078`）→ 名搜出现多张；用户看到的「找到」是 SV4a 再录版；或  
2. VL **系列读成 SV4a** 且号弱 → 筛在闪紫池同种卡；或  
3. Rare 硬筛清空后软放开，若查询已退化成**仅卡名**，列表被同招式再录占位。

**与 C1 的差别：** 本案两卡 **localId 不同**（060 vs 078）；不是缺图丢弃，而是 **同种+同招式再录** 在号/系列不稳时的错配。

**结论：** 仅靠卡名（+猜的稀有度）不足以区分再录；必须稳住 **卡号 + 系列码**（并可辅以画师/招式已足够时仍要以号为准）。

---

### C4 — キルリア：上传 M1S，结果为空（2026-08-09）

| | 上传（图1） | VL/筛常见误读 | 应命中 |
| --- | --- | --- | --- |
| 名 | キルリア | （可对） | キルリア |
| 招式 | コールサイン / サイコショット 30 | — | 同左 |
| 画师 | satoma | — | satoma |
| 监管 | **I** | — | I |
| 角标 | **041/063** · **C** · 系列码易被看成 sv1S / m1S | set=`SV1S` 或 rarity=`Rare` | **`ja.M1S-041`** |
| 对照 | — | `SV1S-041` = **ルカリオ**（非キルリア） | M1S off=63 |

**TCGdex：**

- `キルリア` + `041` → **仅** `M1S-041`（`rarity=Common`，API **`image` 缺失**）。
- CDN `https://assets.tcgdex.net/ja/M/M1S/041/high.webp` → **200**。
- `+ set=SV1S` → **[]**；`+ rarity=Rare` → **[]**；`+ rarity=Common` → `M1S-041`。

**机制（空结果叠加）：**

1. VL 把 **M1S** 读成 **SV1S** → 硬筛系列 → 空（软放开 set 后仍回到名+041）。  
2. 或 VL 填 **Rare**（实物为 **C**）→ 硬筛稀有度 → 空（软放开后同上）。  
3. 名+041 唯一命中 `M1S-041` 后，App **`hasCatalogArt` 丢弃无 `image` brief** → 网格 **仍为空**。

**与 C1：** 同属 M1S 缺图；C1 有带图的同号兄弟（SV1V）故错配，C4 **没有带图兄弟** → 直接「找不到」。

**结论：** M 系列缺 `image` 时，缺图过滤会把**唯一正确命中**滤成空态；系列/稀有度误读会先制造空，软放开仍过不了缺图关。

---

## Cross-cutting recommendations

| # | Recommendation | Addresses | Status (2026-08-09) |
| --- | --- | --- | --- |
| R1 | 搜索/列表：brief 缺 `image` 时按 CDN 约定补 URL；**仅当 CDN 2xx（或 API 已有 image）才进网格** | C1, C4；防 `exu` 裂图 | **Done** — ADR-015 + [ADR-022](../../adr/ADR-022-catalog-grid-requires-real-art.md) |
| R2 | VL + `normalizeRarityHint`：C/U/R；读不清 → null/`all`；禁止默认 Rare | C2, C3, C4 | **Done** |
| R3 | 筛空时放宽 set/rarity（`searchCards`）；`None`/未知不硬筛 | C2, C3 | **Done** (soften + mapping) |
| R4 | 多命中时用 setHint / illustrator / attack 重排 | C1, C3 | Deferred |
| R5 | `normalizeSetHint`：分母 063 + 误读 SV1S → M1S | C1, C3, C4 | **Done** |
| R6 | `image_search` few-shot 视觉示例（ADR-023）：注入 `(photo → clues)` 校准 print-language/localId 读取与输出契约 | C1, C3, C4 | Done（机制就绪）— `train:exemplars` A/B on 14 gate；`selected-exemplars.image_search` 仅在超过 baseline 时写入；首跑 14 gate 已 100% baseline → 未写入 |

---

## How to append

Add `### C{n} — …` with: upload facts, wrong result, expected TCGdex id, mechanism, one-line conclusion. Bump `as_of`. Link from [`ops/agent-image-search.md`](../ops/agent-image-search.md).
