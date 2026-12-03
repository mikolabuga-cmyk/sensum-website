# Case studies: how to make one

Read this before you add or change a case. It is the brief for anyone, person or agent, who builds a case page. Visual rules live in [DESIGN-SYSTEM.md](../DESIGN-SYSTEM.md) (section “Case studies”); this file covers content, process and files.

Reference pages: `hr-platform.html` (plain template, video hero, crops), `telecom-workspace.html` (video hero, flowchart video), `lynx.html` (decision rows, before/after videos), `plinth.html` (the one case with a coded prototype).

## What a case is for

The reader is a founder or an agency deciding whether to hire Sensum. They skim. A case is a **decision brief**: the result first, then the one question that mattered, the decisions that answered it, and proof on screen. It is short, results-first and visual; real product in motion beats description.

## Hard rules

1. **Never invent a number, result, quote or fact.** Use only what the source material or the owner states. If a figure is missing, put a placeholder (`<span class="case-tbd">…</span>`), keep building, and ask. The build warns while any placeholder remains. Fewer true stats beat four padded ones: use 3 if there is no fourth.
2. **Anonymise fully.** No client or employer names, logos or recognisable products. Use a fictional brand (as in Plinth, Orvia, Acme Group). Remove anything that points to a country or company: currency (use USD or EUR), phone formats (use US `+1 (415) 555-01xx`, which is reserved for fiction), local addresses, place names in data, recognisable dates. Check alt text, file names and figures inside screenshots too.
3. **Attribution.** Work done while the founders were employed elsewhere carries this line in the closing note: “Delivered by Sensum’s founders while at a global engineering consultancy.” Add “Screens are redesigned and anonymised, and the figures in them are illustrative.” when screens contain sample data. Sources for real figures go in a footnote (`*Google Analytics, April–May 2025 vs 2026.`).
4. **One template, one stylesheet.** Everything visible comes from `case.css`. A case may add `case-<slug>.css`/`.js` only for live product UI (a coded prototype), and those files may never restyle the template. The build enforces this. A pattern that a second case needs moves into `case.css` and gets documented in DESIGN-SYSTEM.md.
5. **Plan first.** Before building, write the plan (structure, copy, stats, media list, open questions) and get the owner’s answers. Do not change things while the owner is reviewing a plan.

## Page structure

`cases/<slug>.html` starts with a metadata comment, then the content; `cases/_shell.html` adds header, footer and assets; the build writes `work/<slug>.html`. Copy the markup from a reference page rather than writing it from scratch. Order:

| # | Block | Markup | Notes |
|---|---|---|---|
| 0 | Metadata | `<!-- case: {"title","description","cta"} -->` | `cta` is the footer question, e.g. “Sitting on data your product doesn’t use yet?” |
| 1 | Hero | `.case-hero` → `h1`, `.case-intro` (`.case-dek` + `.case-facts--compact`), `.case-stats--hero` | H1: two short sentences, the second in `<em>`. Facts: Product, Users, Scope, Delivered/Handed over. Stats: 3 (`.case-stats--3`) or 4; `.case-stats--compare` for “before → after” values; footnote in `.case-hero-note` |
| 2 | Hero media | `.case-media--hero` with a `video.case-video` (or image) | The product in motion, 12–15 s loop |
| 3 | Key question | `.case-question` with `data-scroll-heading="heading"` | One sentence, the only animated text on the page |
| 4 | Where it started (optional) | `.case-section` + head; media or `.case-diagram` with `.case-annotated` / `.case-journey` | Only if the “before” is not shown elsewhere |
| 5 | What we decided | `.decision--media` (copy beside a crop) or `.decision-rows--3`; optional `.decision__compare` before/after after them | 3 decisions. Each: `h3`, `dl.decision__meta` (Why / We saw / Trade-off). Tested hypotheses get `.decision__status` (“Hypothesis rejected”) |
| 6 | What shipped / Next step (optional) | `.case-section` | Skip if it repeats the hero |
| 7 | Closing | `.case-closing` dark card: `.case-closing__text`, service orb, `.case-closing__note` | One statement with `<em>` ending; attribution and sources in the note |

Service orb in the closing card (`data-orb-shape`), matching the homepage “What we do” rows:

| Service | Shape |
|---|---|
| Turn your idea into a focused MVP | `sphere` |
| Define a clear direction before you commit (Product Clarity) | `cube` |
| Turn AI capability into an experience people can trust | `tetrahedron` |
| Bring clarity back to a product that feels off | `octahedron` |

## Copy

English, plain, short; follow the Voice section of DESIGN-SYSTEM.md. Lead with outcomes. One idea per sentence. No buzzwords, no exclamation marks. Stats read as `figure` + one line of what it measures. Decisions say what changed, why, and what it cost (trade-off). Alt text describes what the screen shows, with no real names.

## Media

- **Source of screens:** the project’s Figma file. Do not edit the original frames unless the owner asks; for video states, duplicate frames next to them and prefix the name with `video ·`. Export at 2x.
- **Product UI is media:** video (`.mp4`, H.264) or `.webp`, never re-built as page HTML (the coded prototype rule above is the only exception, and it needs the owner’s go-ahead).
- **Sizes:** hero and before/after 1600×1000 (16:10); crops at 2x of the Figma region; card cut-outs as transparent `.webp` with `.decision__visual--cutout`.
- **Hero video:** build a scene in HTML from the exported frames (a `window.render(t)` function that draws the state at time `t`, plus a cursor), then render it with [`tools/case-video/render.py`](../tools/case-video/render.py). It writes `<name>.mp4` and `<name>-poster.webp`. Show one real flow end to end; transitions between screens should not ghost (cover, swap, uncover); hover states lift the element rather than outline it.
- **Video tag:** `muted loop playsinline preload="auto"`, `poster`, `width`/`height`, `aria-label` describing the flow. `case.js` plays it only when on screen and shows controls under reduced motion.
- **Files:** `assets/cases/<slug>/`. Delete assets the page no longer uses.

## Build and check

From `website/`:

```sh
node tools/build-components.mjs     # writes work/<slug>.html; warns on placeholders; fails on template overrides
npm run components:check            # generated files are current
npm test                            # behavioural checks
python3 -m http.server 4173         # review at http://localhost:4173/work/<slug>.html
```

Before handing over, look at the page at 1440 px and 390 px wide: no clipped text, stats aligned with facts, media corners clean, closing card readable. Then check reduced motion (static video with controls).

## Git

Work on the `Cases` branch. Do not commit intermediate fixes: the owner reviews the uncommitted build, and only after they accept it do you make **one** commit, authored by the owner, and push. Never push without the owner’s OK.

## Checklist

- [ ] Plan agreed, open questions answered
- [ ] Every figure traceable to the source; placeholders only where the owner said so
- [ ] Nothing identifies the client, employer, country or currency (text, alt, file names, screenshots)
- [ ] Attribution and source notes in the closing card
- [ ] Structure and markup from the template; no new CSS outside `case.css` (or a justified prototype file)
- [ ] Media in `assets/cases/<slug>/`, unused files removed
- [ ] Build, check and tests pass; desktop and mobile reviewed
- [ ] One commit after acceptance
