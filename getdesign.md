# DESIGN.md — Monochrome / SpaceX-inspired design language

> Source: the SpaceX design-system write-up at https://getdesign.md/spacex — an
> independent, unofficial analysis of SpaceX's public web design. Values below
> are taken from it; the prose is paraphrased. This portfolio borrows the
> **visual language only** — no SpaceX names, logos, marks or imagery are used.

## 1. Reference spec (from getdesign.md/spacex)

### Colour
| Token | Hex | Use |
|---|---|---|
| primary / ink | `#000000` | Canvas (marketing), text on light |
| on-primary | `#ffffff` | Text on dark |
| on-primary-mute | `#f0f0fa` | Softer text on dark |
| canvas-night-soft | `#0a0a0a` | Raised dark surface |
| canvas-light | `#ffffff` | Light surface |
| canvas-cool | `#f0f0fa` | Light secondary surface, ghost hover |
| hairline-on-dark | `#3a3a3f` | Borders on dark |
| hairline-on-light | `#e0e0e8` | Borders on light |
| ink-mute | `#5a5a5f` | Muted text |

No accent colours. Black, white and imagery are the whole palette.

### Typography
Display: D-DIN Bold (fallback Arial Narrow). Body: D-DIN regular. All display
type is **uppercase**, tight leading, wide tracking. No sentence-case display.

| Token | Size | Weight | Line-height | Tracking |
|---|---|---|---|---|
| display-xxl | 80px | 700 | 0.95 | 1.6px |
| display-xl | 60px | 700 | 1.2 | 1.2px |
| display-lg | 48px | 700 | 1.25 | 0.96px |
| body-lg | 16px | 400 | 1.7 | 0.32px |
| body-md | 16px | 400 | 1.5 | 0.32px |
| button-cap | 13px | 700 | 0.94 | 1.17px (uppercase) |
| micro-cap | 12px | 400 | 2.0 | 0.96px (uppercase) |
| caption | 13px | 400 | 1.5 | 0 |

Display steps by breakpoint: 80 → 60 → 48 → 40px.

### Spacing, radius, elevation
- Spacing: 4, 8, 12, 16, 18, 24, 32, 48 (8px base).
- Radius: 4 (inputs), 8, 16, pill 32 (ghost CTAs), full (circular play).
- Elevation: flat only. **No drop shadows, blurs, glows or gradient overlays.**

### Components
- **Ghost CTA** — transparent, 1px solid border, uppercase button-cap, 18×24px
  padding, pill. One per band. Never filled on marketing surfaces.
- **Nav** — transparent overlay over hero, uppercase caps links, fixed; hamburger
  with dark overlay below 768px.
- **Inputs** — 1px hairline, 4px radius, ≥44px tall.
- **Bands** — full-viewport-width, near-full-height; type in a ~1200px column.

### Breakpoints
Wide ≥1500 · Desktop 1280–1499 · Laptop 961–1279 · Tablet 768–960 · Mobile 600–767 · Small <600.

### Do / Don't
- Do: uppercase display type with wide tracking; one ghost CTA per band; type
  directly on imagery; transparent nav.
- Don't: accent colours; shadows or gradients; sentence-case display; filled
  marketing buttons; serif/humanist fallbacks.

## 2. Portfolio translation

The tokens live in `src/app/globals.css`; chart tokens in `src/lib/chartTheme.ts`.

| Spec | Portfolio |
|---|---|
| D-DIN | **Roboto Flex** variable — display uses `font-stretch: 78–90%` (condensed) at 700–800 for a DIN-like feel |
| No mono | **JetBrains Mono** for `micro-cap` labels, metadata, metrics, chart ticks only (user requirement) |
| Dark-only marketing | **Light + dark** themes. Light inverts the palette using the spec's light surfaces (`#fff`, `#f0f0fa`, hairline `#e0e0e8`) |
| Photography / launch video | **Monochrome 3D starfield + wireframe orbit** behind the hero only (no photos available). Paused off-screen, disabled under reduced motion |
| Radius 4–16 | Sharp (0) everywhere; 4px inputs only in the spec, pill for CTAs |
| No colour for status | Status via **icon + label + border style** (`StatusMessage`, `Badge`) |
| Charts (n/a in spec) | Grayscale ramp `--chart-1..5` + dash patterns; hairline grids; mono ticks |

### Utilities
`display-xxl` `display-xl` `display-lg` `display-md` `display-sm` `body-lg`
`button-cap` `micro-cap` `caption` `metric` `container-x` `section-y` `hairline-grid`

### Shared components
- `ui/Section` — `Section`, `SectionHeader` (numbered `01 — LABEL` index), `RevealText`
- `ui/StatusMessage` — `StatusMessage`, `LiveDot`
- `ui/button` — `variant="cta"` / `"solid"` / `"hairline"`, `size="cta"`
- `ui/chart-kit` — `useSeriesToggle`, `useChartAnimation`, `Segmented`, `ChartEmpty`
- `lib/chartTheme` — `CHART`, `SERIES`, `SERIES_DASH`, `HEAT`, `heatColor`, `axisProps`, `gridProps`, `tooltipProps`, `barCursor`, `activeDot`

### Motion
Ease `cubic-bezier(.16,1,.3,1)`. Durations 150 / 300 / 700ms. Reveals: 24px rise
or headline mask-reveal, once. `MotionConfig reducedMotion="user"` globally.
