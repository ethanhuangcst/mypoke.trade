# ADR-016: Image-recognize loading uses dex-scan motion

## Status
Accepted

## Context
M08「正在识别卡片…」曾落成近似静态文案块；细不确定进度条不易察觉，产品要求重新设计，且须符合儿童友好的图鉴气质（ui-guideline 黄/蓝令牌），不能只用静态占位。

## Decision
Recognizing / soft-wait states use a **dex-scan** composition: upload thumbnail (card aspect) + yellow scan beam sweeping the face + thicker indeterminate yellow→blue foil progress track + i18n label (`search.imageLoading` / `search.imageStillWorking`). Honor `prefers-reduced-motion`. Catalog list and ready recognize slip unchanged. Spec/mock: `18?phase=loading`.

## Rationale
- Subject-native cue (图鉴扫描) is more legible than a lone thin bar under text
- Reuses the already-available local preview during upload
- Keeps Agent/BFF contracts untouched (presentation-only)

## Consequences
- `ImageSearchUpload` loading markup and `globals.css` own the motion; e2e asserts `image-search-scan` + `image-search-progress`
- Future loading states on search should reuse this pattern rather than invent a second spinner language

## Date
2026-08-09
