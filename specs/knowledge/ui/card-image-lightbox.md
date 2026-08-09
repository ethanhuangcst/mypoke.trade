# Card detail image lightbox

## Decision

On every card detail surface (official print, owned copy, previously owned, own/previous edit — want list opens official print), **activating the left card image** opens a large preview overlay. Close control is **top-right**; Escape closes the lightbox before dismissing the underlying detail.

## Behavior

| Action | Result |
| --- | --- |
| Click / Enter / Space on detail photo | Open lightbox with that image `src` |
| Top-right close (`card.close`) | Close lightbox |
| Click dimmed backdrop | Close lightbox |
| Escape while lightbox open | Close lightbox only |
| Escape while lightbox closed | Existing detail dismiss (back / close) |
| No image URL | Trigger disabled / not interactive |

## i18n

| Key | EN reference | Notes |
| --- | --- | --- |
| `card.viewLargeImage` | `View larger image` | Trigger `aria-label` |
| `card.lightboxLabel` | `Card image` | Dialog `aria-label` |
| `card.close` | `Close` | Top-right close control |

## Implementation

- Mockup: `specs/ui-mockup/assets/image-lightbox.css` + `image-lightbox.js`; demo `17-image-lightbox.html` · owned edit `06-own-condition.html`
- App: shared `ImageLightbox` client component
  - `OfficialCard` (M01) — official art
  - `OwnEdit` (APP-OWN-001 / APP-BIND-002) — official art **or** `customImageUrl` when uploaded; Escape closes lightbox before dismissing own edit
  - Image-search recognize thumb (`ImageSearchUpload`) — upload preview
- Previously owned detail (APP-PREV-004) reuses the same component when that surface ships / is wired

## References

- [`ui-guideline.md`](../../ui-guideline.md) §4.4
- [`requirement.md`](../../requirement.md) 官方卡片 · 卡片大图预览
- APP-PRNT-001 · APP-OWN-001 · APP-BIND-002 scenarios in [`app-ac.md`](../../app/app-ac.md)
