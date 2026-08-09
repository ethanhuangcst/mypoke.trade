# ADR-010: Bilingual card title composed in UI

## Status
Accepted

## Context
On English prints with UI locale `zh-CN` / `ja`, collectors need both the print-language name and the translated name on detail titles (e.g. `Surskit/溜溜糖球`). Two places could own the slash-composed string: Agent/BFF `fields.name`, or the Web UI after a pure translate response.

## Decision
Compose `{printName}/{translatedName}` only in the Web UI (`formatCardDisplayName` / `useCardTranslation`). Agent `translate` and `POST /api/agent/translate` continue to return a **pure** translated `fields.name`. Apply the same title rule on official, owned, previous, and want→detail surfaces. Catalog list tiles stay print-name only.

## Rationale
- Keeps the Agent contract and BFF cache keyed on language fields, not display formatting
- Avoids double-prefix bugs if a client already has the print name
- Species grounding (PokeAPI) stays a pure-locale string and remains testable without UI rules
- Rejected alternative: BFF returns the composite string — couples presentation to the API and complicates reuse of `fields.name` in non-title contexts

## Consequences
- Every new detail surface that shows a translated card title must use the shared UI helper/hook
- Smoke/integration tests assert API names have no `/`; E2E asserts the composed title in the DOM
- Non-English prints still skip translate; titles remain print-pool only

## Date
2026-08-09
