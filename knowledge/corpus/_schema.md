# Corpus frontmatter schema

YAML frontmatter fields used by `scripts/rag/build-index.ts`:

| Field | Required | Notes |
| --- | --- | --- |
| `source_id` | yes | Stable citation id |
| `source_url` | no | Attribution URL |
| `source_type` | yes | `self` \| `official` \| `marketplace` \| `wiki` \| `blog` |
| `locale` | yes | Source language of the excerpt |
| `topics` | yes | Array; see `specs/rag/rag-design.md` §3 |
| `print_langs` | no | `en` / `zh-tw` / `ja` / `any` |
| `corpus_version` | yes | Integer; bump when content meaning changes |
| `license_note` | yes | Short rights note |
