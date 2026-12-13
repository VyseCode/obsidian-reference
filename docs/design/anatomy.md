# Mindvault — Anatomy Map (from Obsidian desktop observation)

Reference: Obsidian desktop app (dark theme). Fictional brand "Mindvault";
no copied logos/assets. Layout recreated from measured proportions.

## Regions (desktop ≥1024px)

| Region | Width | Scroll owner | Notes |
|--------|-------|--------------|-------|
| Ribbon rail (far left) | 44px | none | vertical icon stack: files, search, graph, calendar, canvas, templates, settings at bottom; vault avatar top |
| File explorer sidebar | 260px | itself | header "FILES" + new-note/new-folder icons; tree rows 28px; folder chevrons |
| Editor center | flex-1 | itself | tab bar 40px; title input 28px semibold; body max-width ~720px centered; status bar 28px |
| Right panel | 300px | itself | tabs: Backlinks / Tags / Outline / Health; collapsible |
| Graph pane | replaces editor | itself | full-bleed SVG canvas, controls top-right |
| Canvas pane | replaces editor | itself | dotted grid board, nodes as cards |

Fixed vs scrollable: rails fixed; explorer, editor, right panel scroll independently.
Collapse: left sidebar and right panel toggle via ribbon/status-bar buttons (animated width 160ms).

## Dimensions & density

- Base spacing 4px scale: 4/8/12/16/20/24/32.
- Explorer row height 28px, font 13px; ribbon icons 20px in 44px rail, 32px hit boxes.
- Tab height 40px; editor title 26px/600; body text 16px/1.65.
- Density: compact (desktop-app feel), separation by lightness steps + 1px borders, not shadows.

## Typography

- UI sans: system stack (`-apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial`).
- Editor serif option tokenized but default sans to match reference default.
- Mono: `ui-monospace, "SF Mono", Menlo, Consolas, monospace` for code.
- Scale: 12 micro-labels (uppercase, letterspaced), 13 rows, 14 UI, 16 body, 20 h2, 26 title.

## Color (dark-native, purple accent)

- App bg `#1e1e1e`-family steps: rail darkest, sidebar slightly lighter, editor lightest of the three.
- Accent: violet `#a882ff`-family (Obsidian-like purple) for active states, links, wikilinks.
- Wikilink resolved = accent; unresolved = red `#e5534b`; tag = accent pill.
- Borders: white-alpha 6–8%. Text: primary `#e8e8e8`, secondary `#b3b3b3`, muted `#8a8a8a`.
- All values live ONLY as CSS vars in `globals.css` (`--bg-*`, `--text-*`, `--accent`, …),
  exposed to Tailwind via `@theme inline`. No raw hex in components.

## Iconography

Inline SVG, 24px grid, 1.8px stroke, rounded caps, `currentColor`. Sizes: 16 inline, 20 rail/rows, 24 headers.
Generic equivalents drawn fresh (folder, file-text, search, graph nodes, calendar, layout-grid, settings gear, chevrons, plus, trash, link, tag, flame).

## Radius / shadow

- Inputs/buttons 6px; cards/panels 8px; pills full. Shadows only on menus/modals (soft, dark).

## Signature micro-interactions

- Ribbon active icon gets accent-tinted rounded square + left indicator bar.
- Explorer row hover = one lightness step; active note = accent-tinted bg.
- Wikilinks underline on hover; unresolved red dashed underline.
- Panel collapse 160ms ease-out width; menus fade+scale 120ms.
- Graph nodes ease to physics-lite layout; hover node highlights neighbors.
- `prefers-reduced-motion`: transitions collapse to instant.

## Responsive

- ≥1024: full three-column.
- 768–1023: ribbon icon-only (already), sidebar overlays as drawer, right panel hidden behind toggle.
- <768: single pane; explorer becomes drawer via ribbon; touch targets ≥40px; editor full width.
