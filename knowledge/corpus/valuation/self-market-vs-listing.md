---
source_id: self-market-vs-listing
source_url:
source_type: self
locale: en
topics: [pricing.semantics, pricing.liquidity]
print_langs: [any]
corpus_version: 1
license_note: "Self-authored pricing semantics summary"
---

# Market price vs listing price

TCGdex USD anchors typically reflect marketplace **market / sale-derived** prices, not the lowest active listing.

- Market price can lag when volume is low.
- Listed medians and ask prices may sit above recent sales.
- Low-liquidity printings: prefer conservative reference estimates and state uncertainty in the summary.
- Condition adjustments should start from the MCP USD anchor for the printing, then apply grade-aware discounts; do not invent a second marketplace quote.
