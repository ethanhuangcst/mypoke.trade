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

- Mockup: `specs/ui-mockup/assets/image-lightbox.css` + `image-lightbox.js`; demo `17-image-lightbox.html`
- App: shared `ImageLightbox` client component; wire on `OfficialCard` (M01); reuse on binder/previous detail when those screens ship

## References

- [`ui-guideline.md`](../../ui-guideline.md) §4.4
- [`requirement.md`](../../requirement.md) 官方卡片 · 卡片大图预览
- APP-PRNT-001 scenario in [`app-ac.md`](../../app/app-ac.md)
