# MyPoke.trade — WebApp 验收标准（AC）

**格式：** Gherkin（Given-When-Then）  
**依据：** [`requirement.md`](../requirement.md) · [`ui-guideline.md`](../ui-guideline.md) · [`ui-mockup/README.md`](../ui-mockup/README.md) · [`app-design.md`](./app-design.md)  
**对照：** [`story-mapping.md`](../story-mapping.md) WebApp 部分 · [`mvp-plan.md`](../mvp-plan.md)

测试约定：断言 **i18n key**、`role`、稳定 **`data-testid`**；不锁死单一语言文案（除非专门测试 locale catalog）。视觉 token 见 ui-guideline §2.3 / §4.3。

---

## 索引

| ID | 模块 | MVP | 原型参考 |
| --- | --- | --- | --- |
| APP-I18N-001 | 全局 i18n | M01 | `01`, `05` |
| APP-NAV-001 | 主导航 | M01 | `01`, `08` |
| APP-NAV-002 | 未登录浏览 | M01 | `02`, `05` |
| APP-NAV-003 | 卡册/想要登录回流 | M02 | `13` |
| APP-NAV-004 | 详情操作登录回流 | M02 | `05`, `13` |
| APP-ACCT-001 | 注册 | M02 | `14` |
| APP-ACCT-002 | 登录登出 | M02 | `01`, `13` |
| APP-ACCT-003 | 重置密码 | M10 | — |
| APP-CAT-001 | 官方全集 | M01 | `01`, `02` |
| APP-CAT-002 | 收藏角标 | M07 | `01`, `19` |
| APP-SRCH-001 | 文字搜索 | M01 | `03` |
| APP-SRCH-002 | 以图搜卡 | M08 | `03` |
| APP-SET-001 | 系列总览 | M10 | `04` |
| APP-PRNT-001 | 官方卡片 | M01 | `05` |
| APP-PRNT-002 | 官方卡片操作 | M02 | `05` |
| APP-PRNT-003 | 官方卡片翻译展示 | M05 | `05` |
| APP-OWN-001 | 加入已有 | M03 | `06`, `07` |
| APP-OWN-003 | 已有估价展示 | M06 | `06`, `15` |
| APP-OWN-004 | AI 建议品相 | M09 | `06?demo=upload` |
| APP-PREV-001 | 加入有过 | M07 | `05`, `16?mode=create`, `07?flow=previous` |
| APP-PREV-004 | 有过的卡片详情 | M07 | `16`, `10` |
| APP-PREV-002 | 有过的卡列表 | M07 | `09` |
| APP-PREV-003 | 有过副本操作 | M07 | `16` |
| APP-WANT-001 | 加入想要 | M04 | `05`, `07?flow=want` |
| APP-WANT-002 | 想要列表 | M04 | `11`, `12` |
| APP-WANT-003 | 不再想要 / 到手移除 | M07 | `11` |
| APP-BIND-001 | 已拥有列表 | M03 | `08` |
| APP-BIND-002 | 我的卡片 | M07 | `10` |
| APP-COND-001 | 品相五档 UI | M03 | `06`, `10` |
| APP-VAL-001 | 估值 UX | M06 | `15` |
| APP-PRICE-001 | AI 市价补全（缺挂牌） | M11 | 目录 / `05` |
| APP-DQ-001 | 数据质量展示 | M10 | `05`, `08` |
| APP-PERF-001 | 分段加载 | M10 | `01`, `08` |

---

## APP-I18N-001 — 全局 UI i18n

**As a** 收藏者  
**I want to** 在 `zh-CN`（默认）、`ja`、`en` 下看到完整本地化界面，并能在页头切换  
**So that** 我能用习惯的语言管理收藏  

### Feature: UI locale switching

```gherkin
Background:
  Given the product supports locales "zh-CN", "ja", and "en"
  And all user-visible chrome strings are provided via i18n keys

Scenario: Default locale is Simplified Chinese
  Given a visitor opens the app with no saved locale preference
  When the official catalog loads
  Then the UI chrome is shown in zh-CN
  And the locale control is at the far right of the header
  And "中", "日", and "EN" are all visible side by side
  And the "中" button is pressed

Scenario: Locale control is visually distinct from the avatar
  Given a signed-in collector is viewing a page with header tools
  When the header is shown
  Then an initial trainer badge without a photo uses a yellow circular background
  And a photo avatar does not show a yellow or orange fill behind the image
  And the locale control is a white frame with navy 2px border and pill radius
  And the locale control is not a second yellow circle matching the avatar

Scenario: Switch UI locale to Japanese
  Given the visitor is viewing the official catalog in zh-CN
  When the visitor selects locale "ja"
  Then navigation labels and primary chrome appear in Japanese
  And the "日" button is pressed
  And the locale preference is remembered for the session

Scenario: Switch UI locale to English
  Given the visitor is viewing the official catalog
  When the visitor selects locale "en"
  Then navigation labels and primary chrome appear in English
  And the "EN" button is pressed

Scenario: Missing translation key falls back safely
  Given a chrome string key has no entry in the active locale catalog
  When the screen that uses that key is rendered
  Then the UI does not crash
  And a defined fallback is used
  And the failure is observable to operators without exposing internals to the user
```

**Rules：** 语言三钮常显、无 dropdown；筛选芯片与按钮共用 control chrome；卡片正文翻译见 APP-PRNT-003。

---

## APP-NAV-001 — 主导航与落地页

```gherkin
Scenario: Default landing is official catalog
  Given a visitor opens the site root
  When the app loads
  Then the official catalog grid is shown
  And the main navigation shows four items for catalog, binder, want list, and account
  And the catalog item is marked active

Scenario: Header brand is left and nav pills are page-centered
  Given the visitor is on the official catalog
  Then the Pokémon logo and MyPoke.Trade stack are left-aligned
  And the four main nav pills are horizontally centered in the header
  And hovering MyPoke.Trade does not change its background, color, or type style

Scenario: Product name opens architecture readme page
  Given the visitor is on any app chrome page
  When the visitor activates MyPoke.Trade in the header
  Then the architecture notes page at /readme opens in a new browsing context
  And the page title is the architecture notes heading (not an Architecture ADR eyebrow)
  And the page has no main nav and no user login chip
  And the locale switch offers only zh-CN and en
  And the Pokémon logo and MyPoke.Trade stack are left-aligned in the readme chrome
  And the site dedication footer shows "For my son, Aidan"

Scenario: Architecture readme shows three services and Corpus
  Given the visitor opens /readme in zh-CN or en
  Then the hero lists mypoke-web, poketrade-agent, and poke-rag as bullets
  And the service cards show capability bullets one per line
  And poke-rag mentions the Corpus framework and path knowledge/corpus/{topic}

Scenario: Architecture readme ja redirects to zh-CN
  Given the visitor requests /ja/readme
  Then they are redirected to the zh-CN architecture notes page

Scenario: Previously owned is a binder tab not a top-level menu
  Given a signed-in collector opens my binder
  Then tabs for owned and previously owned are visible
  And previously owned is not a separate top-level menu item

Scenario: Site dedication footer shows fixed English line
  Given any locale is active
  When the app chrome is visible
  Then the site footer shows "For my son, Aidan" via i18n key footer.dedication
  And the line is not translated per locale
```

**原型：** `01-catalog.html`, `08-binder.html`, `09-binder-previous.html`, `21-site-dedication-footer.html`, `22-readme.html`, `23-header-brand-nav.html`

---

## APP-NAV-002 — 未登录可浏览目录

```gherkin
Scenario: Guest browses catalog search set and official card
  Given the visitor is not signed in
  When the visitor opens the official catalog
  Then cards are shown in a responsive grid with USD prices and official art
  When the visitor searches by card name
  Then matching printings are listed
  When the visitor opens a set overview
  Then cards in that set are listed
  When the visitor opens an official card
  Then encyclopedia details and market summary are shown without requiring sign-in
```

**原型：** `02-catalog-guest.html`, `03-search.html`, `04-set.html`, `05-print-detail.html`

---

## APP-NAV-003 — 卡册/想要登录回流

```gherkin
Scenario: Binder requires login with return URL
  Given the visitor is not signed in
  And the visitor was viewing search results for query "Charizard"
  When the visitor opens my binder from the main navigation
  Then the visitor is redirected to sign in
  When the visitor completes sign-in successfully
  Then the visitor lands on my binder
  And the prior search query is restored when navigating back to search

Scenario: Want list requires login with return URL
  Given the visitor is not signed in
  When the visitor opens the want list from the main navigation
  Then the visitor is redirected to sign in
  When the visitor completes sign-in successfully
  Then the visitor lands on the want list
```

**原型：** `13-login.html`

---

## APP-NAV-004 — 详情操作登录回流

```gherkin
Scenario: Collect action from official card returns to same card after login
  Given the visitor is not signed in
  And the visitor has the official card for printing "base1-4" open
  When the visitor chooses to mark the card as owned
  Then the visitor is redirected to sign in
  When the visitor completes sign-in successfully
  Then the same official card for "base1-4" is shown again
```

**原型：** `05-print-detail.html`, `13-login.html`

---

## APP-ACCT-001 — 注册

```gherkin
Scenario: Successful registration
  Given the visitor is on the registration screen
  When the visitor submits valid name, email, password, and optional profile fields
  Then an account is created
  And the visitor is signed in or prompted to sign in per product flow

Scenario: Optional avatar is stored as processed bytes in App DB
  Given the visitor is on the registration screen
  When the visitor registers with a valid optional image upload
  Then the server resizes the image to the avatar pixel budget (192×192 cover)
  And encodes it as WebP before persistence
  And the avatar bytes are stored on the user row in App Postgres (not on local disk)
  And the account exposes a stable avatar URL that serves those bytes with content-type image/webp

Scenario: Registration rejects invalid or oversized avatar
  Given the visitor is on the registration screen
  When the visitor submits an unsupported image type or an upload over the raw size limit
  Then registration does not complete
  And a visible validation message is shown via i18n key

Scenario: Registration rejects invalid email
  Given the visitor is on the registration screen
  When the visitor submits an invalid email format
  Then registration does not complete
  And a visible validation message is shown via i18n key
```

**原型：** `14-register.html`  
**存储：** ADR-009（App DB `bytea` + WebP pipeline）

---

## APP-ACCT-002 — 登录与登出

```gherkin
Scenario: Guest header offers sign-in next to guest label
  Given the visitor is not signed in
  When the visitor views any authenticated-chrome page
  Then the header shows a guest label styled like other header body text
  And a sign-in control is available next to the guest label
  When the visitor activates sign-in
  Then the sign-in screen is shown

Scenario: Successful login shows header identity
  Given a registered collector exists
  When the collector signs in with valid credentials
  Then the header shows a greeting and trainer-badge avatar
  And a sign-out control is available
  And the guest label and guest sign-in control are not shown

Scenario: Sign out ends session
  Given a signed-in collector
  When the collector signs out
  Then the collector is no longer authenticated
  And protected collection routes require sign-in again
```

**原型：** `13-login.html`, `01-catalog.html`, `02-catalog-guest.html`

---

## APP-ACCT-003 — 重置密码

```gherkin
Scenario: Password reset email requested
  Given the visitor is on the password reset flow
  When the visitor submits a registered email address
  Then a confirmation that instructions were sent is shown via i18n key
  And the response does not reveal whether the email exists

Scenario: Signed-in account page offers change password
  Given a signed-in collector is on the account management page
  Then a change-password control is available (i18n account.changePassword)
  And no instructional paragraph about sign-out or email reset is shown on that page
  When the collector activates change password
  Then they reach the password reset request surface
  And their account email may be prefilled
```

---

## APP-CAT-001 — 官方全集与筛选芯片

**As a** 收藏者  
**I want to** 分段浏览全目录并按系列/稀有度/印刷语言筛选  
**So that** 我能高效查找印刷版  

### Feature: Catalog filter chips

```gherkin
Background:
  Given filter chips use i18n label format "{dimension} · {value}"
  And filter chips narrow the grid; they do not change sort order
  And print-language filter is independent of UI locale
  And default print-language filter is English printing ("en")

Scenario: Official catalog shows three filter chips
  Given a visitor opens the official catalog
  Then filter chips are visible for set, rarity, and print language
  And the set chip reads like "系列：全部" (or locale equivalent)
  And the rarity chip reads like "稀有度：全部"
  And the print chip reads like "印刷语言：英文版"

Scenario: Opening a chip shows options and updates the grid
  Given a grid with filter chips is visible
  When the collector activates the rarity chip
  Then an option list opens
  When the collector selects a rarity value
  Then the chip label updates to "{dimension} · {value}"
  And the grid shows only matching items

Scenario: Combined filters intersect
  Given print language is "英文版" and rarity is a specific tier
  When the grid refreshes
  Then only items matching both filters are shown

Scenario: Print language offers Traditional Chinese, Japanese, and All
  Given a visitor opens the print-language chip
  Then options include English, Traditional Chinese (zh-tw), Japanese (ja), and All
  When the visitor selects Traditional Chinese
  Then the chip label uses filter.printZhTw (e.g. "印刷语言：繁体中文版")
  And the grid loads from the TCGdex zh-tw pool
  When the visitor selects Japanese
  Then the chip label uses filter.printJa (e.g. "印刷语言：日语版")
  And the grid loads from the TCGdex ja pool

Scenario: No matches shows empty state
  Given filters exclude every item in the current list
  When the grid refreshes
  Then an empty state explains no printings match
  And suggests relaxing filters via i18n
```

```gherkin
Scenario: Catalog paginates results
  Given the official catalog has more cards than one page
  When the visitor loads the catalog
  Then the first page of cards is interactive quickly
  When the visitor requests more results
  Then additional cards append without reloading the entire catalog

Scenario: Catalog tile shows four labeled lines in a four-column grid
  Given a visitor opens the official catalog on a desktop viewport
  Then the card grid uses four columns
  And each card tile shows four text lines below the art:
    | line | i18n / data |
    | name | TCGdex print-pool name (en / zh-tw / ja) |
    | set | catalog.setLine with set name |
    | number | catalog.numberLine with localId or localId/total |
    | price | catalog.price or catalog.priceUnavailable |
  And rarity is not shown on the tile text

Scenario: Grid excludes printings without real art
  Given TCGdex returns briefs that omit image and whose CDN object 404s
    (e.g. Unseen Forces Unown Collection exu-! / exu-?)
  When the visitor opens the official catalog default English grid
  Then those printings do not appear as tiles
  And every visible tile has a resolvable official art URL
  And briefs that omit image but have a live CDN object may still appear
    (synthesized assets.tcgdex.net URL after existence check — ADR-015 / ADR-022)
```

**原型：** `01-catalog.html`, `02-catalog-guest.html`

---

## APP-CAT-002 — 收藏角标

~~Scenario: Signed-in collector sees relationship dots on catalog cards~~（已变更 — 2026-08-10：圆点改为瓦片底栏「色圆 + 短标签」三槽）

```gherkin
Scenario: Signed-in collector sees status tags under catalog tiles
  Given a signed-in collector owns at least one printing
  And has previously owned at least one printing
  And wants at least one other printing
  When the official catalog or search result grid is shown
  Then each tile shows a foot strip with three fixed slots: owned, previously owned, want
  And each slot shows a status icon disc plus a short i18n label (catalog.badgeOwned / badgePrevious / badgeWant)
  And lit slots use status colors (--owned / --history / --wish) with glyphs ✓ / ◌ / ★
  And unlit slots stay visible as empty discs with muted labels (layout does not jump)
  And indicators are boolean without a duplicate count (×N)

Scenario: Guest does not see personal status tags
  Given the visitor is not signed in
  When the official catalog is shown
  Then the status-tag foot strip is hidden on every tile
```

**原型：** `01-catalog.html`, `19-catalog-status-tags.html`  
**UI：** [`ui-guideline.md`](../ui-guideline.md) §4.2 · [`knowledge/ui/catalog-card-tile.md`](../knowledge/ui/catalog-card-tile.md)

---

## APP-SRCH-001 — 文字搜索

```gherkin
Scenario: Search by card name with shared filter chips
  Given the visitor is on the catalog or search entry
  When the visitor searches for a card name
  Then matching printings appear in a grid sorted by name A–Z
  And the same three filter chips as the catalog are available above results
  And applying filters reduces the visible count
  And each result tile uses the same four-line layout as the official catalog

Scenario: Localized species name resolves against English TCGdex pool
  Given the visitor is on the search entry with print language English
  When the visitor searches for "皮卡丘"
  Then matching English-pool printings for "Pikachu" appear
  And result tile names remain the TCGdex English print names

Scenario: Traditional Chinese print pool search by Chinese name
  Given the visitor sets print language to Traditional Chinese or All
  When the visitor searches for "皮卡丘"
  Then Traditional Chinese (zh-tw) printings with Chinese names and art appear
  And opening a result loads the zh-tw official card (stable ref zh-tw.{id})

Scenario: Japanese print pool search by Japanese or Chinese name
  Given the visitor sets print language to Japanese
  When the visitor searches for "ピカチュウ" or "皮卡丘"
  Then Japanese (ja) printings with Japanese names and art appear
  And opening a result loads the ja official card (stable ref ja.{id})

Scenario: Search available while signed out
  Given the visitor is not signed in
  When the visitor searches by set code or collector number
  Then results are shown without requiring sign-in

Scenario: Combined keywords with space or plus (AND)
  Given the visitor is on the search entry
  When the visitor searches for "ネイティオ 079" or "ネイティオ+079"
  Then results satisfy both the name token and the collector-number token
  And the search input placeholder explains that space or + combines conditions
```

**说明：**

- **印刷语言**决定 TCGdex 卡池：`en`（默认）· `fr` · `it` · `de` · `es` · `pt` · `zh-tw` · `ja` · `all`（全部卡池合并）。见 [`knowledge/ui/print-language-pools.md`](../knowledge/ui/print-language-pools.md) 与 [`adr/ADR-020-expand-print-language-pools.md`](../adr/ADR-020-expand-print-language-pools.md)。
- 查英文池时：中文/日文物种名经别名表映射为英文（`src/lib/pokemon/resolve-search-name.ts`）。
- 查繁中池时：中文名直查 `/zh-tw`；英文/日文物种名映射为繁中后再查。
- 查日语池时：假名直查 `/ja`；英文/中文物种名映射为日文后再查。
- **组合查询：** 以空格或 `+` 分隔多条件（AND）。卡号形态 token → `localId`；其余 → `name`（可多词拼接）。实现：`src/lib/tcgdex/parse-search-query.ts` + `searchCards`。
- **不**用 `/zh-cn` 当产品卡池；**不**用换 `{lang}` 代替 UI i18n。
- 非英文印刷稳定引用：`zh-tw.{tcgdexId}` · `ja.{tcgdexId}`。
- Placeholder i18n：`search.placeholder` 须含组合规则说明，且**示例卡名随 locale 变化**（zh-CN / ja / en 各用本语言例子）。

**原型：** `03-search.html`

---

## APP-SRCH-002 — 以图搜卡

~~旧：上传后直接展示 Agent 候选印刷版网格消歧。~~（已变更 · 2026-08-09）

**现行：** 上传 → **AI 识别条**（卡名仅印刷原文；标签「印刷语言」；技能/招式可译文）→ **回填「卡名 卡号」并自动文字搜**；系列 / 稀有度 / 印刷语言筛选跟识别；识别条保留；圆形 × **关闭并清空**搜索条件与结果。

```gherkin
Scenario: Recognizing state shows dex scan progress (not static text only)
  Given the visitor uploaded a card photo via「图片找卡」
  When recognition is in progress
  Then the loading panel shows the upload preview with a scanning motion cue
  And an indeterminate progress indicator is visible (data-testid image-search-progress)
  And the status copy uses i18n search.imageLoading
  And after about 10s a soft-wait message appears (search.imageStillWorking)
  And the panel is not a static text-only box without motion (except prefers-reduced-motion)

Scenario: Image recognition fills search and shows dex scan slip
  Given the visitor uploaded a card photo via「图片找卡」
  When Agent image_search returns clues (and optional candidates)
  Then a centered AI recognize panel shows the upload thumbnail and card facts
  And the print-language field label is i18n「印刷语言」(not「印刷」)
  And the card name field shows the print-language original only (no translation)
  And the search box is filled with recognized name and collector number joined by space
  And set / rarity / print-language filters follow the recognized clues when mappable
  And a text search runs automatically without requiring another click on「搜索」
  And the recognize panel remains visible above results

Scenario: Search keeps hits when TCGdex omits image field but CDN has art
  Given clues identify a printing whose TCGdex brief has no image URL
  And the TCGdex CDN still serves that printing's art
  When text search runs (including after image recognize)
  Then the hit remains in the result grid
  And the tile may use a synthesized assets.tcgdex.net image URL

Scenario: Search drops hits when neither API nor CDN has art
  Given a printing has no TCGdex image field and the CDN object 404s
  When text search or catalog list runs
  Then that printing does not appear in the result grid
  And the grid does not show broken-image placeholders for it

Scenario: Set and rarity clues are normalized before filtering
  Given VL returns setHint SV1S with collector total 063 (or regulation I Mega-era card)
  Then the set filter is corrected toward M1S when applicable
  And Japanese rarity letters C/U/R map to Common/Uncommon/Rare
  And unknown / None / missing rarity does not force rarity=Rare

Scenario: Close recognize panel clears search state
  Given the AI recognize panel is visible with an active text search
  When the visitor clicks the panel close control (circle ×)
  Then the recognize panel is dismissed
  And the search box is cleared
  And filters reset to defaults
  And search results are cleared

Scenario: Re-upload clears prior search while recognizing
  Given a prior image search has filled the query, filters, and result grid
  When the visitor uploads another photo via「图片找卡」
  Then the UI shows the recognizing / loading state
  And the search box is cleared
  And filters reset to defaults
  And prior search results are cleared
  And only after the new recognition succeeds are query/filters/results applied again

Scenario: Thumbnail opens lightbox
  Given the recognize panel shows an upload thumbnail
  When the visitor activates the thumbnail
  Then a lightbox shows the larger photo
  And Escape or close dismisses the lightbox without dismissing the recognize panel

Scenario: Image search failure allows text search fallback
  Given the uploaded photo cannot be read or the Agent is unavailable
  When processing completes
  Then an error or empty state explains the failure via i18n
    (prefer error.agent.image_search_failed / error.agent.unavailable — not error.invalid_request)
  And the visitor can retry or use text search without leaving the app
```

**依赖：** Agent `image_search`（见 [`agent/agent-ac.md`](../agent/agent-ac.md)）

**原型：** [`ui-mockup/18-image-search-recognize.html`](../ui-mockup/18-image-search-recognize.html) · 识别中：`?phase=loading`

---

## APP-SET-001 — 系列总览

```gherkin
Scenario: Set page shows two filter chips
  Given the visitor opened set "Base Set"
  Then only rarity and print-language filter chips are shown
  And cards in that set are listed in a paginated grid

Scenario: Set card opens official card
  Given the visitor is viewing a set grid
  When the visitor selects a card tile
  Then the official card for that printing opens
```

**原型：** `04-set.html`

---

## APP-PRNT-001 — 查看官方卡片

```gherkin
Scenario: Official card shows encyclopedia and market summary
  Given a printing exists in the catalog
  When the visitor opens the official card
  Then official art, description area, series, number, print language, and USD market summary are shown
  And price source or last-updated time is visible
  And the surface can be closed via a top-right modal-close × (aria-label card.close) or Escape
  And the close control is not a text pill button

Scenario: Closing official card returns to the prior browse list
  Given the visitor opened an official card from catalog or search with filters
  When the visitor activates close or presses Escape (lightbox closed)
  Then they return to that catalog/search URL including prior query filters
  And history.back is not used (so own-edit is never restored under the card)

Scenario: Closing official card after binder no-longer-owned returns to binder
  Given the collector opened my card from my binder
  And completed no-longer-owned into previously owned
  And chose success "返回卡片详情" to the official card
  When the collector closes the official card
  Then they return to my binder (owned tab)
  And they do not land on the default official catalog

Scenario: Traditional Chinese printing opens via stable ref
  Given a search or catalog result with id "zh-tw.SVC-001"
  When the visitor opens that official card
  Then the BFF loads TCGdex /zh-tw/cards/SVC-001
  And the visible print language is Traditional Chinese (card.printZhTw)
  And the name and art match the zh-tw printing

Scenario: Japanese printing opens via stable ref
  Given a search or catalog result with id "ja.SV2D-017"
  When the visitor opens that official card
  Then the BFF loads TCGdex /ja/cards/SV2D-017
  And the visible print language is Japanese (card.printJa)
  And the name and art match the ja printing

Scenario: Official card always uses official art
  Given a signed-in collector has a custom photo on an owned copy
  When the collector opens the official card for that printing
  Then the image shown is the official TCGdex art, not the owned copy photo

Scenario: Clicking the card image opens a large preview
  Given the visitor has an official card open with art available
  When the visitor activates the card image
  Then a large image overlay is shown
  And a close control is visible in the top-right (i18n card.close)
  When the visitor activates the close control or presses Escape or activates the backdrop
  Then the large image closes
  And the official card detail remains open
```

**原型：** `05-print-detail.html`, `17-image-lightbox.html`

**Rules：** 同一大图预览行为适用于我的卡片 / 有过的卡片 / 加入已有与已有编辑（APP-BIND-002、APP-PREV-004、APP-OWN-001）；已有编辑须对**官方图鉴**与**用户上传自定义图**均可触发；M01 先交付官方卡片入口。

---

## APP-PRNT-002 — 官方卡片操作入口

```gherkin
Scenario: Signed-in collector sees three collection actions
  Given a signed-in collector has the official card open
  Then actions to mark owned, previously owned, and wanted are available with equal prominence
  And the official card surface does not offer "add another copy" on this screen

Scenario: Guest is prompted to sign in for collection actions
  Given the visitor is not signed in
  When the visitor chooses a collection action on the official card
  Then the sign-in flow starts with return to this official card
```

**原型：** `05-print-detail.html` bottom three buttons

---

## APP-PRNT-003 — 官方卡片 AI 翻译展示

**As a** 使用中文或日文界面的收藏者  
**I want to** 看到基于 TCGdex 英文的自动译文，卡名同时保留印刷原名，失败时仍能读印刷原文  
**So that** 我能用母语理解图鉴、对照印刷名，且不被假官方本地化误导  

~~旧规则（已变更 2026-08-09）：翻译成功后详情标题只显示译后卡名（如「溜溜糖球」）；描述等同理替换为译文。~~  
**变更原因：** 收藏者需要同时看到印刷语言原名与 UI locale 译文，便于对实物；拼名仅在 UI 层完成，避免污染 Agent/BFF 契约。

### Feature: Official card content translation (UI)

```gherkin
Background:
  Given printing "base1-4" exists in TCGdex English with name "Charizard"

Scenario: Species display name is not swapped by translate
  Given an English print named "Surskit"
  And the UI locale is "zh-CN"
  When translate completes for a card detail surface
  Then the translated species token is the official Simplified Chinese name for Surskit
  And the name is not another species such as Mantyke
  And the visible title is "Surskit/溜溜糖球"

Scenario: Chinese UI shows print name slash translated name
  Given the UI locale is "zh-CN"
  And an English print named "Surskit"
  When the collector opens a card detail from any of:
    | entry |
    | official catalog |
    | owned copy |
    | previously owned copy |
    | want list |
  And translate completes
  Then the visible card title is "Surskit/溜溜糖球"
  And description and other translated fields are in Simplified Chinese
  And POST /api/agent/translate fields.name remains the pure translation "溜溜糖球"
  And the detail does not show an AI-translation badge
  And the detail does not offer a control to view English source only

Scenario: Japanese UI shows print name slash Japanese translation
  Given the UI locale is "ja"
  And an English print named "Surskit"
  When translate completes on a card detail surface
  Then the visible card title is "Surskit/アメタマ"
  And description updates to Japanese

Scenario: English UI shows print source only
  Given the UI locale is "en"
  When the collector opens the official card for "base1-4"
  Then the visible name and description match the English print source
  And the title does not contain a slash-composed bilingual name

Scenario: Translation failure keeps print name readable
  Given the UI locale is "zh-CN"
  And translation is unavailable
  When the collector opens the official card for an English print named "Surskit"
  Then the visible title is "Surskit" without a translated suffix
  And English description remains visible
  And user-visible messages do not use the word "Timeout"

Scenario: Non-English print skips Agent translate for title
  Given the UI locale is "zh-CN"
  And the open card is a zh-tw or ja print
  When the collector opens the card detail
  Then Agent translate is not called for that print
  And the visible title is the print-pool name only

Scenario: Changing UI locale refreshes card wording
  Given the official card is open with title "Surskit/溜溜糖球"
  When the collector switches UI locale to "ja"
  Then the card title updates to "Surskit/アメタマ"
  And the description updates to Japanese
```

**Agent 契约：** [`agent/agent-ac.md`](../agent/agent-ac.md) · AGT-TR-001 · task `translate`（API 仍返回纯译文；复合卡名由 Web UI 拼装）

**原型：** `05-print-detail.html`, `print-translate-demo.js`

---

## APP-OWN-001 — 加入已有

```gherkin
Scenario: Save owned copy with condition
  Given a signed-in collector opened owned flow from the official card
  When the collector selects a condition grade and saves
  Then a new owned copy is created in my binder
  And a success celebration is shown
  And the success screen offers return to the card detail and viewing the binder

Scenario: Dismiss owned edit returns to browse list
  Given the collector is on the owned edit surface (success overlay closed)
  When the collector activates close or Cancel or presses Escape
  Then they return to the prior catalog/search URL including filters
  And they do not land back on owned edit via history

Scenario: Owned edit uses stacked panel layout
  Given the collector is in the owned edit surface
  Then the layout shows image and facts above a divider and condition rows below
  And the primary save action is clearly labeled via i18n key

Scenario: Official thumbnail opens lightbox
  Given the collector is on the owned edit surface showing official art
  When the collector activates the left card thumbnail
  Then the shared large image overlay opens with the official art
  And a close control is visible in the top-right (i18n card.close)
  When the collector activates close or presses Escape or activates the backdrop
  Then the lightbox closes
  And the owned edit surface remains open

Scenario: Custom upload thumbnail opens lightbox
  Given the collector uploaded a custom card photo on the owned edit surface
  When the collector activates the left card thumbnail
  Then the shared large image overlay opens with the custom photo (not official art)
  And Escape closes the lightbox without dismissing the owned edit surface

Scenario: No image thumbnail is not interactive
  Given the owned edit surface has neither official art nor a custom photo
  Then the left photo area is not a lightbox trigger

Scenario: Market price row uses AI listing fill when TCGdex listing is absent
  Given the printing has no usable TCGdex USD listing
  When the collector is on the owned create or edit surface
  Then the facts "market" row may first show the unavailable placeholder
  And after estimate_listing succeeds it shows a USD amount with an AI source marker via i18n
  And that market figure is not used as the owned-copy condition valuation
```

**原型：** `06-own-condition.html`, `07-success.html`, `17-image-lightbox.html`

---

## APP-OWN-003 — 已有流程估价展示

```gherkin
Scenario: Dual prices on own / my card
  Given the collector is on join-owned or my card
  Then the facts column beside the thumbnail shows new-card price and condition AI value on the same row as their labels
  And fact labels (set, number, new-card price, condition value, …) share one left-aligned label column
  And both price amounts use the same size and weight with a vertically centered AI mark when AI-sourced
  And new-card price may use TCGdex or AI listing fill (compact AI mark)
  And the UI does not show the long "non-official reference" disclaimer inline
  And successful condition valuation updates the condition amount (status strip is not used for success)

Scenario: Valuation appears after condition is set
  Given the collector confirmed a condition on an owned copy
  When valuation completes successfully
  Then the condition AI value row shows a USD amount
  And optional summary may appear as a title/tooltip, not as a second disclaimer line
  And the summary text is in the active UI locale (not stuck in English when locale is zh-CN or ja)

Scenario: Valuation in progress shows progress and disables save
  Given the collector selected a condition and valuation is running
  Then a transient status strip with progress is shown (loading only)
  And the primary "save to binder" control is disabled (grayed out)
  And Cancel remains available

Scenario: Valuation failure allows save without value
  Given valuation fails or times out
  When the collector saves the owned copy
  Then the copy is stored without a valuation
  And the UI shows a transient failure strip with retry guidance without blocking save
  And the primary save control is enabled again
  And the failure message must not claim a client "invalid request" when the finish payload failed validation

Scenario: Edit owned copy re-valuates when condition changes
  Given the collector opened my card (edit owned copy)
  When the collector selects a different condition grade
  Then Agent valuate runs automatically for the new grade
  And a successful result replaces any prior in-memory valuation before save

Scenario: Reopening my card restores persisted valuation
  Given the collector saved an owned copy with a successful condition valuation
  When they open my card again for that copy
  Then the condition AI value row shows the persisted USD amount without requiring a new Agent run
  And changing condition still triggers a fresh valuate
```

**依赖：** Agent `valuate` · **原型：** `06-own-condition.html` · `10-copy-detail.html` · `15-valuation-fail.html`

---

## APP-OWN-004 — AI 建议品相

```gherkin
Scenario: Upload shows AI condition suggestion notice
  Given the collector uploaded a custom card photo successfully
  Then a visible notice explains AI suggested a condition grade
  And the condition selector may be prefilled
  And the collector can change the grade before save

Scenario: Suggestion failure still allows manual selection
  Given AI condition suggestion fails
  When the upload succeeded
  Then the collector can still pick any of the five condition grades manually
```

**原型：** `06-own-condition.html?demo=upload`

---

## APP-PREV-001 — 标记有过

```gherkin
Scenario: Save previously owned with reason
  Given a signed-in collector starts previously owned from the official card
  When the collector selects sold or lost on the horizontal reason row and saves
  Then a previously owned copy exists for that printing
  And success shows message for previously owned list

Scenario: Create surface shows reason chips and note on one row
  Given a signed-in collector opens previously owned create
  Then sold / lost / other chips and the note field share one horizontal row
  And the note field is visible and disabled until other is selected

Scenario: Dismiss previous create from no-longer-owned returns to binder
  Given the collector opened previously owned create via my card "不再拥有"
  When the collector activates Cancel or Escape (success overlay closed)
  Then they return to my binder
  And they do not land on the default official catalog
  And primary action returns to the card detail

Scenario: Duplicate previously owned is rejected
  Given the collector already has a previously owned copy for this printing
  When the collector attempts to add another from the official card
  Then a clear i18n message explains only one previously owned record is allowed
```

**原型：** `16-previous-detail.html?mode=create`, `07-success.html?flow=previous`

---

## APP-PREV-004 — 有过的卡片详情

```gherkin
Scenario: Previously owned detail matches owned edit shell without valuation
  Given the collector opens a previously owned copy
  Then the surface uses the same stacked edit layout as my card
  And a single horizontal reason row shows sold / lost / other chips and a note field
  And the note field stays visible; it is disabled unless reason is other
  And condition grades and AI valuation are not shown

Scenario: View footer uses short action labels
  Given the collector views a previously owned copy
  Then the footer shows save, re-own, want again, remove, and cancel in one cloud dock row
  And labels use i18n short copy

Scenario: Create footer is cancel then save
  Given the collector is on previously owned create
  Then the footer shows cancel and save in the cloud dock

Scenario: Other reason requires a note
  Given the collector is on the previously owned create or edit surface
  When the collector selects reason other without a note and tries to save
  Then save does not succeed
  And a visible validation message is shown via i18n key

Scenario: Same page for create view and list view
  Given entry from official card "有过" or from the previously owned list
  Then the same previously owned detail surface is used

Scenario: Clicking the photo opens large preview
  Given previously owned detail shows a photo
  When the collector activates the photo
  Then the shared large image overlay opens with top-right close
```

**原型：** `16-previous-detail.html`, `17-image-lightbox.html`, `20-edit-footer-actions.html`

---

## APP-PREV-002 — 有过的卡列表

```gherkin
Scenario: Previously owned tab shows grid and official price total
  Given the collector has previously owned copies
  When the previously owned tab is opened
  Then copies appear in a card grid like owned tab
  And a total of official USD prices is shown at the top
  And the total is not labeled as AI valuation
  And three filter chips match the catalog pattern

Scenario: List tile opens detail without inline remove
  Given the previously owned grid is visible
  When the collector opens a tile
  Then the previously owned detail surface opens
  And there are no inline action buttons on grid tiles
```

**原型：** `09-binder-previous.html`

---

## APP-PREV-003 — 有过副本操作

```gherkin
Scenario: Re-own from previously owned
  Given the collector views a previously owned copy
  When the collector chooses re-own
  Then the owned flow starts for a new owned copy
  And the previously owned record is handled per product rules

Scenario: Remove from binder
  Given the collector views a previously owned copy
  When the collector confirms remove from my binder
  Then the previously owned copy is deleted
```

**原型：** `16-previous-detail.html` bottom actions

---

## APP-WANT-001 — 加入想要

```gherkin
Scenario: Add to want list with success feedback
  Given a signed-in collector has the official card open
  When the collector adds the printing to the want list
  Then success feedback shows added to want list message
  And primary action returns to card detail
  And secondary action opens the want list

Scenario: Duplicate want is rejected
  Given the printing is already on the want list
  When the collector tries to add again
  Then an i18n message explains it already exists
```

**原型：** `07-success.html?flow=want`

---

## APP-WANT-002 — 想要列表

```gherkin
Scenario: Want list shows official art and price total
  Given the collector has wanted printings
  When the want list opens
  Then tiles use official art and USD list prices
  And a wish-list total of official USD prices is shown
  And three filter chips are available

Scenario: Empty want list
  Given the collector has no wanted printings
  When the want list opens
  Then an empty state with a primary action toward the catalog is shown
```

**原型：** `11-want.html`, `12-want-empty.html`

---

## APP-WANT-003 — 不再想要 / 到手移除

```gherkin
Scenario: Remove from want list
  Given a printing is on the want list
  When the collector chooses no longer wanted
  Then the want copy is removed

Scenario: Owned flow removes want copy when card is acquired
  Given a printing is on the want list
  When the collector completes owned flow for that printing
  Then the want copy for that printing is removed automatically
```

**原型：** `11-want.html`

---

## APP-BIND-001 — 已拥有列表

```gherkin
Scenario: Owned tab shows copies and total value
  Given the collector has owned copies
  When the owned tab opens
  Then copies appear in a paginated grid with condition and valuation or placeholders
  And a total value bar sums available valuations in USD
  And copies missing valuation are excluded from the total but still listed
  And three filter chips are available

Scenario: M1 may use official price total placeholder
  Given AI valuation is not yet available for all copies
  When the owned tab opens in an early milestone
  Then the total may use official price sum or show unavailable valuation honestly
  And the UI must not label official totals as AI valuation
```

**原型：** `08-binder.html`

---

## APP-BIND-002 — 我的卡片

```gherkin
Scenario: Edit owned copy condition and photo
  Given the collector opens my card for an owned copy
  When the collector changes condition or custom photo and saves
  Then changes persist to that copy only

Scenario: Changing condition on my card triggers valuation
  Given the collector is on my card for an owned copy
  When the collector selects a condition grade
  Then Agent valuate runs for that grade (same as join-owned flow)
  And save may persist the new valuation when the run succeeds

Scenario: My card hydrates persisted valuation into condition AI value
  Given the owned copy already has a stored valuation
  When the collector opens my card
  Then the condition AI value fact shows that amount immediately
  And Agent valuate is not called solely because the panel opened

Scenario: My card footer uses short action labels
  Given the collector is on my card
  Then the footer shows save, no longer owned, remove, and cancel in one cloud dock row
  And labels use i18n short copy (not long binder phrases)

Scenario: No longer owned navigates to previously owned detail
  Given the collector is on my card
  When the collector chooses no longer owned
  Then the previously owned detail surface opens to capture reason

Scenario: Dismiss my card returns to binder
  Given the collector opened my card from my binder
  When the collector activates cancel or presses Escape
  Then they return to my binder owned tab

Scenario: Remove from my binder
  Given the collector is on my card
  When the collector confirms remove from my binder
  Then the owned copy is deleted

Scenario: Clicking the copy photo opens large preview
  Given my card shows a photo
  When the collector activates the photo
  Then the shared large image overlay opens with top-right close
```

**原型：** `10-copy-detail.html`, `17-image-lightbox.html`, `20-edit-footer-actions.html`

---

## APP-COND-001 — 品相五档 UI

```gherkin
Scenario: Five condition grades with stable codes
  Given the collector is in owned edit
  Then exactly five selectable grades NM LP MP HP DMG are offered via i18n labels
  And the stored value uses stable codes independent of locale display

Scenario: Selected grade is visually distinct
  Given the collector selects a grade
  Then the selected row is highlighted per ui-guideline
```

**原型：** `06-own-condition.html`, `10-copy-detail.html`

---

## APP-VAL-001 — 估值 UX

```gherkin
Scenario: In-progress valuation shows indeterminate progress bar
  Given valuation is in progress after condition selection
  Then an indeterminate progress bar is visible in the valuation status area
  And status copy uses i18n (e.g. own.valuation.working)
  And the message does not use the word "Timeout"
  And the primary save control stays disabled until valuation settles (success or failure)

Scenario: Soft wait message during slow valuation
  Given valuation is in progress beyond the soft threshold
  Then a non-blocking i18n message indicates more time is needed
  And the progress indicator remains visible
  And the message does not use the word "Timeout"

Scenario: Explicit retry once after failure
  Given valuation failed with a retryable error
  When the collector chooses retry
  Then valuation runs once more explicitly
  And during that retry the progress bar is shown and save is disabled again
  And the collector can still save without valuation afterward
```

**原型：** `06-own-condition.html` · `15-valuation-fail.html`

---

## APP-PRICE-001 — AI 市价补全（缺 TCGdex 挂牌，M11）

```gherkin
Scenario: Catalog shows AI estimate when TCGdex listing is absent
  Given a printing has no usable TCGdex TCGPlayer USD listing
  When the catalog or official card loads
  Then the price slot may first show the unavailable placeholder
  And after Agent estimate_listing succeeds the price shows USD amount
  And a compact navy "AI" mark (same as own-edit) indicates AI-provided price
  And the mark is vertically centered with the amount
  And the UI does not use the long inline "AI估值" / "AI estimate" phrase for this cue

Scenario: Do not replace a real TCGdex listing with AI
  Given a printing has a TCGdex USD listing
  When the grid or official card renders price
  Then the displayed amount is the marketplace listing
  And no AI-provided marker is shown for that price

Scenario: AI listing estimate failure keeps placeholder
  Given estimate_listing fails or times out
  Then the price remains an explicit unavailable placeholder via i18n
  And the UI may offer an explicit retry without blocking browse
```

**依赖：** AGT-LIST-001 · AGT-LIST-002  
**排期：** M11  
**原型：** `01-catalog.html`, `05-print-detail.html`

---

## APP-DQ-001 — 数据质量展示

```gherkin
Scenario: Price and catalog timestamps visible
  Given market or catalog data is shown
  Then last-updated or source information is visible
  And missing prices show an explicit placeholder via i18n

Scenario: AI valuation disclaimer
  Given an AI valuation or AI listing estimate is shown
  Then non-official disclaimer copy is available via i18n (visible cue and/or title/aria on the AI mark)
  And the UI does not claim Pokémon Company or marketplace official valuation
  And own-edit price facts do not repeat long disclaimer body copy inline

Scenario: Price source distinguishes marketplace vs AI listing estimate
  Given a price is shown from TCGdex listing or from AI estimate_listing
  Then the UI exposes source semantics (tcgdex vs ai) via i18n-visible cue or equivalent
  And AI listing estimates are never labeled as TCGplayer market price
```

---

## APP-PERF-001 — 分段加载与先展示收藏

```gherkin
Scenario: Large lists load in segments
  Given a list has more items than the first page
  When the visitor opens the list
  Then the first segment renders without waiting for the full dataset

Scenario: Stored collection visible during price refresh
  Given the collector has saved copies
  When upstream price data is refreshing
  Then owned and want lists still show stored copies immediately
```

---

## 修订记录

| 日期 | 说明 |
| --- | --- |
| 2026-08-10 | 🔄 需求变更 — OWN/BIND：加入已有与我的卡片市价行复用 AI listing 补全；编辑改品相自动 `valuate`；失败文案不得误报「请求无效」 |
| 2026-08-10 | APP-PRICE-001 / 官方详情：AI 市价用 navy「AI」徽标；官方详情关闭改为 modal-close 小叉 |
| 2026-08-10 | APP-NAV-001：产品名新标签开 `/readme`；README 三服务+Corpus、仅 zh-CN/en、`/ja/readme`→zh-CN、**含献词**；顶栏品牌居左/导航居中；原型 `23`/`22` |
| 2026-08-10 | APP-NAV-001：站点献词页脚固定英文 For my son, Aidan；原型 `21` |
| 2026-08-10 | APP-BIND-002 / APP-PREV-004：编辑底栏短标签 + 浅云脚条；原型 `20` |
| 2026-08-09 | APP-SRCH-002：识别中改为图鉴扫描（缩略图 + 黄光带 + 不定进度轨），禁静态文案 |
| 2026-08-09 | 🔄 需求变更 — APP-PRNT-003：详情卡名 `{印刷原名}/{译文}`（UI 拼名）；四入口；API 仍纯译文；ADR-010；产品确认可用 |
| 2026-08-09 | 关闭回流：binder/want 可 stash；不再拥有→返回卡片详情→关闭 → 我的卡册 |
| 2026-08-09 | APP-PREV-001/004：原因行同排；说明始终可见、非 other 禁用；other 必填说明 |
| 2026-08-09 | 初版：整合原 `specs/acceptance/` WebApp AC；补全 story-mapping WebApp 故事 |
