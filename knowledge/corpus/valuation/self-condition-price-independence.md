---
source_id: self-condition-price-independence
source_url:
source_type: self
locale: en
topics: [pricing.semantics]
print_langs: [any]
corpus_version: 2
license_note: "Self-authored valuation rule"
---

# Condition prices are independent

The same printing at NM vs MP can have very different market values. Do not reuse one grade's price for another without an explicit condition adjustment grounded in marketplace norms.

`estimate_listing` (catalog printing price) must **not** invent a collector condition_code. `valuate` (owned copy) must honor the user's condition_code and never overwrite it.
