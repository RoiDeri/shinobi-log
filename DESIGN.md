# Shinobi Log — Design System (source of truth)

A blend of three references from the `awesome-design-md` collection, chosen for a Naruto
**watch-tracker** (media progress app, light + dark, warm identity):

- **Linear** — structural backbone: dark-first, a surface **ladder** + **hairline** borders carry depth (not shadows), **one** chromatic accent used only functionally (brand, focus, primary action), tight negatively-tracked headings, restrained radii.
- **Todoist** — warmth: the light theme (warm off-white canvas), the **tactile accent "lip"** on the primary action, and **pastel tinted tiles** for the canon/filler/movie/mixed badges.
- **Spotify** — borrowed only for the **continue-watching / progress-ring** affordance (content-first, one functional accent, circular progress).

**The single accent is Naruto orange.** Gold / blue / green / purple are demoted from UI accents to
muted, semantic **category tints** that appear only on small badges and the filler progress segment.

> Rule for implementation: every color, size, radius, and shadow comes from a token below. No one-off
> hex or px in component CSS. These map to CSS custom properties in `assets/css/app.css`.

---

## 1. Color

Dark is the default theme; light is the `:root` (no `.dark`) theme, matching the app's current toggle
(`.dark` class on `<html>`). Both are first-class.

### Dark theme (default / `.dark`)
| Token (CSS var) | Value | Role |
|---|---|---|
| `--canvas` | `#15110d` | page background (warm charcoal, not pure black) |
| `--surface-1` | `#1d1812` | cards, panels, nav |
| `--surface-2` | `#261f18` | raised / hovered / featured surface |
| `--surface-3` | `#2f271f` | nested (dropdowns, sidebar fills) |
| `--hairline` | `#3a2f25` | 1px borders, dividers |
| `--hairline-strong` | `#4c3e31` | input borders, emphasized dividers |
| `--ink` | `#f5efe8` | primary text, headings |
| `--ink-muted` | `#cabeb0` | secondary text |
| `--ink-subtle` | `#948878` | meta / captions (AA on canvas) |
| `--ink-faint` | `#6f655a` | disabled / footnotes only |

### Light theme (default `:root`)
| Token | Value | Role |
|---|---|---|
| `--canvas` | `#fbf6f0` | warm off-white page |
| `--surface-1` | `#ffffff` | cards, panels, nav |
| `--surface-2` | `#f4ece2` | raised / hovered / featured |
| `--surface-3` | `#efe4d6` | nested |
| `--hairline` | `#e7dccb` | 1px borders |
| `--hairline-strong` | `#d8c9b3` | input borders |
| `--ink` | `#221a12` | primary text |
| `--ink-muted` | `#5a5047` | secondary text |
| `--ink-subtle` | `#6e6155` | meta / captions (AA on canvas) |
| `--ink-faint` | `#948a7e` | disabled / footnotes only |

### Accent (Naruto orange — both themes)
| Token | Value | Role |
|---|---|---|
| `--accent` | `#e86018` | brand mark, primary action fill, active states, progress fill |
| `--accent-hover` | `#ff7a33` | hover of accent surfaces |
| `--accent-lip` | `#a8460f` | the darker **ledge** under the primary button (pressable depth) |
| `--accent-ink` | `#b8480f` | accent used as **text/links on light** (orange body text fails AA, this passes) |
| `--accent-ink-dark` | `#ff8a4c` | accent as text/links on **dark** |
| `--on-accent` | `#ffffff` | label on an accent fill — **bold / ≥16px only** (large-text AA ≈ 3:1) |
| `--focus` | `color-mix(in oklab, var(--accent) 65%, transparent)` | focus ring |

### Category tints (badges + filler segment only — never general UI accents)
Each has a foreground (`-fg`) for the label/dot and a subtle (`-bg`) fill behind small badges.
| Category | `-fg` | `-bg` (light) | `-bg` (dark) |
|---|---|---|---|
| canon | `#2f7fa6` (calm blue) | `#e5f0f6` | `#14242c` |
| filler | `#7c8694` (slate — **not purple**) | `#eef0f3` | `#20242a` |
| mixed | `#b5820e` (amber) | `#f8efd6` | `#2a2411` |
| movie | `#cf5a4f` (muted rose) | `#f8e6e3` | `#2c1715` |

### Semantic
| Token | Value | Role |
|---|---|---|
| `--success` | `#2f9e5b` | complete states |
| `--danger` | `#cf4b3f` | reset / destructive |

**Removed from the old system:** the decorative orange→gold gradient, the purple text ink
(`#1c1430`), purple-tinted shadows, and standalone `--gold/--blue/--green/--purple` UI accents.

---

## 2. Typography

Three loaded families, each with a **job** (fixes today's dead `sans-serif` tokens):

| Token (CSS var) | Family | Used for |
|---|---|---|
| `--font-display` | **Manrope** 800 (heavy), sans-serif | brand wordmark + hero/headings — heavy weight + tight tracking for impact (serif dropped after review) |
| `--font-ui` | **Manrope**, system-ui, sans-serif | everything else — headings, body, labels, buttons |
| `--font-mono` | **JetBrains Mono**, ui-monospace, monospace | **numbers**: episode numbers, counts, stat values, percentages, dates |

### Scale (Manrope unless noted; use `rem`, 1rem = 16px)
| Token | Size | Weight | Line | Tracking | Use |
|---|---|---|---|---|---|
| `display` | Cinzel `clamp(2.2rem,6vw,3.25rem)` | 800 | 1.05 | `.01em` | hero H1 |
| `h2` | `2rem` | 700 | 1.15 | `-.02em` | section titles |
| `h3` | `1.375rem` | 700 | 1.2 | `-.01em` | card / series titles |
| `title` | `1.125rem` | 600 | 1.3 | `0` | arc names, panel titles |
| `body` | `0.9375rem` (15px) | 400 | 1.55 | `0` | default copy |
| `body-strong` | `0.9375rem` | 600 | 1.55 | `0` | emphasized body |
| `caption` | `0.75rem` (12px) | 500 | 1.4 | `.01em` | meta, sub-labels |
| `eyebrow` | `0.75rem` | 700 | 1.3 | `.12em` UPPERCASE | section eyebrows, stat labels |
| `button` | `0.875rem` (14px) | 600 | 1 | `.01em` | button labels |
| `num` | mono, contextual | 500 | 1 | `0` | counts / percentages / dates |

**Principles:** one sans voice (Manrope) for all UI; Cinzel is scarce (wordmark + hero only); mono marks
anything that is *data* (an episode number reads as data, not prose); negative tracking only on large
Manrope headings; eyebrow is the one positively-tracked, uppercased token.

---

## 3. Spacing — 4px base
`--space-1` 4 · `--space-2` 8 · `--space-3` 12 · `--space-4` 16 · `--space-5` 24 · `--space-6` 32 ·
`--space-8` 48 · `--space-12` 96. Pages fill the window up to `--page` (2200px), with `--gutter` at the sides. Card interior padding `--space-5` (24).

## 4. Radius — restrained (kills the oversized-card look)
`--r-xs` 6 · `--r-sm` 8 · `--r-md` 10 · `--r-lg` 14 · `--pill` 9999.
Cards/panels use `--r-lg` (14) **max**. Buttons/inputs `--r-md` (10). Chips/badges `--r-sm`/pill.
**No radius above 14px on cards.** (The old 18px home radius is retired.)

## 5. Elevation — depth from color + hairlines, not shadows
| Level | Treatment | Use |
|---|---|---|
| flat | no border, no shadow | body text, bare rows |
| 1 | `--surface-1` + 1px `--hairline` | default cards, nav, arc blocks |
| 2 | `--surface-2` + 1px `--hairline-strong` | hovered / featured / continue card |
| lip | 2px bottom inset of `--accent-lip` under the primary button | the one primary action per view |
| focus | `0 0 0 2px var(--focus)` ring (offset 1px) | **every** focusable element |
| float | `0 16px 40px rgba(0,0,0,.45)` (dark) / `0 16px 40px rgba(60,30,10,.16)` (light) | overlays / modals **only** |

No drop shadows on cards. No glows. No atmospheric radial gradients.

## 6. Components (token recipes)
- **Nav** — sticky, `--canvas`, 1px `--hairline` bottom. Current page: `--accent-soft` fill + `--accent-ink`. At ≤640 the page links become a bottom tab bar with icons.
- **Button / primary** — fill `--accent`, bold `--on-accent` label, radius `--r-md`, **lip** (`--accent-lip`). One per view.
- **Button / secondary** — `--surface-2`, 1px `--hairline-strong`, text `--ink`, radius `--r-md`.
- **Filter button** — transparent; active is `--accent-soft` + `--accent-ink`.
- **Panel** — level 1. Lists (arcs, episodes, stats) are one panel split by hairlines, not a stack of cards.
- **Category** (`.w-type`) — plain text with a coloured dot, so the label always has full contrast.
- **Episode row** — check, mono number, title, category, rating, Watch button. Watched titles drop to `--ink-subtle`.
- **Bar** (`.bar`) — track `--surface-3`, fill `--accent`, filler segment `--cat-filler-fg`.
- **Spiral** (Home only) — progress through the current series, filling from the centre. The one decorative element.
- **Watch page** — black stage that keeps the video's shape, details below, episode list beside it (below at ≤1024).
- **Input** — `--surface-1`, 1px `--hairline-strong`, radius `--r-md`, focus ring.
- **Account and Friends** — full pages, never overlays. Your progress is accent orange; a friend's is the canon blue.
- **Avatars** — original animal ninja only. No characters or artwork from the show.
- Labels are sentence case; no uppercase, letter-spaced eyebrows.

## 7. Accessibility (binding)
- Body/meta text meets **WCAG AA** (≥4.5:1); large/bold ≥3:1. `--ink-subtle` is the lightest allowed for text.
- Orange as **text** only via `--accent-ink` (light) / `--accent-ink-dark` (dark); never raw `--accent` for small text.
- **Every** interactive element shows the `focus` ring on `:focus-visible`.
- Clickable rows/headers/spoilers become real buttons or get `role`/`tabindex` + keyboard handlers + `aria`.
- Hit targets ≥ 40px on touch.

## 8. Do / Don't
**Do** — dark-first with a real light theme; one orange accent used functionally; depth via surface ladder + hairlines; mono for numbers; Cinzel scarce; radii ≤14 on cards.
**Don't** — gradients or glows; purple text/shadows; a second bright UI accent; card drop shadows; radii >14 on cards; color as the only state signal (pair with icon/weight/position).

## 9. Responsive
Breakpoints: mobile ≤480, mobile-lg ≤768, tablet ≤1024, desktop ≥1180. Card grids 3-up → 2-up (≤1024)
→ 1-up (≤768). Nav condenses ≤768. `display` uses `clamp()` so the hero scales without media queries.
