---
source_id: tcgplayer-market-price-help
source_url: "https://help.tcgplayer.com/hc/en-us/articles/213588017-TCGplayer-Market-Price"
source_type: marketplace
locale: en
topics: [pricing.semantics, pricing.liquidity]
print_langs: [any]
corpus_version: 2
license_note: "Audited short summary of TCGplayer Market Price help"
---

# TCGplayer Market Price (summary)

Market Price is a sales-derived indicator (historically sales-weighted), **not** the lowest ask and **not** a live quote API for MyPoke.trade AI estimates.

When TCGdex exposes a USD market/mid figure, treat it as a marketplace anchor with `price_source=tcgdex`. When absent, AI listing estimates must stay labeled `price_source=ai` and must not claim to be TCGplayer Market Price.
