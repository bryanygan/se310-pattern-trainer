# SE310 Pattern Trainer

Generates large StarUML-style UML class diagrams with hidden design patterns (and look-alike traps) for
practising the SE310 final: tag every pattern and role, check your score, then study the answer key and
cheat sheet. The build is one self-contained `dist/index.html` that also works offline by double-click.

A second page, the **study guide** (`guide.html`, linked as **Study guide** in the toolbar / ☰ Menu), walks
through all 13 exam patterns on one hand-drawn smart-home diagram: pick a pattern to outline its classes and
see the written answer, plus a scan checklist, cheat sheet, per-pattern cards and an exam-day tracker. It builds
to its own self-contained `dist/guide.html` (see `vite.guide.config.ts`).

A third page, the **walkthrough** (`walkthrough.html`, linked from the toolbar and the study guide), solves that same
blueprint step by step: how to read a class box and each kind of line, then four passes (free points from notation,
an interface census, cluster by cluster, a final check). Each step spells out what you notice, what it tells you,
which look-alikes it rules out and what to watch for, while a pinned copy of the diagram zooms to and highlights the
classes being discussed and a scoreboard fills in as patterns are found. It builds to `dist/walkthrough.html`
(see `vite.walkthrough.config.ts`).

## Controls

- **Pan:** two-finger scroll on a trackpad, the mouse wheel (Shift+wheel for sideways), dragging, or the arrow keys.
- **Zoom:** pinch on a trackpad, Ctrl/⌘+scroll, the − / + buttons or keys. **F** fits the whole diagram.
- **Tag:** click a class, then pick pattern, instance (#1, #2…) and role.
- **Spotting guide:** an in-app field guide (opens over the trainer, unlike the separate study guide page) to
  spotting the patterns for the final: reading the UML notation, a step-by-step scan
  method, signature and note giveaways, a decision ladder, look-alike pairs, an entry per pattern (tells, rules,
  roles, variants), the traps and background noise, role-tagging tips, a self-test and an exam-day checklist.
  “Drill it” buttons generate a practice diagram focused on what you just read. Link straight to it with
  `#guide` (or a section, e.g. `#guide-traps`).
- **Phones and tablets:** drag with one finger to pan, pinch to zoom, tap a class to tag it. The floating
  − / + / Fit buttons sit in the corner of the diagram, the less-used actions (New diagram, Setup, Spotting guide, Cheat sheet,
  Study guide, Save SVG, theme, seed) are under **☰ Menu**, and **Hide panel** folds the answer panel away to give the
  diagram the full screen.
- **Check progress:** marks each tag ✓/✗ and says whether each group you tagged is a real pattern, without
  revealing what you missed. Nothing is locked or saved, so you can keep going.
- **Check answers:** final score, then the full answer key in Study mode.
- **Roles / Patterns only:** the Patterns only tab is a simpler quiz on the same diagram. Click any one class
  and name its pattern. A right guess outlines the whole pattern with a single label, and a wrong guess costs
  a point. No roles are asked for.

## Develop

```sh
npm ci
npm run dev        # local dev server
npm test           # unit + generation/layout sweeps (~2 min)
npm run build      # type-check + single-file build to dist/
npm run preview    # serve dist/ locally
```

Requires Node 22.12+ (pinned in `.node-version`).

## Deploy to Cloudflare Pages

The site is fully static: `dist/index.html` plus `dist/_headers` (security headers and a
content-security policy, copied from `public/_headers`). No Functions, redirects or environment variables
are needed, and query-string links such as `/?seed=abc&size=exam` work as-is.

### Option A — connect the Git repository (builds on every push)

1. Push this folder to GitHub or GitLab (it is the repository root).
2. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**, pick the repo.
3. Build settings:

   | Setting | Value |
   |---|---|
   | Framework preset | None |
   | Build command | `npm run build` |
   | Build output directory | `dist` |
   | Root directory | *(leave empty)* |

   Cloudflare reads the Node version from `.node-version`, so no `NODE_VERSION` variable is needed.
4. **Save and Deploy**. You get a `*.pages.dev` URL; add a custom domain under the project's
   **Custom domains** tab if you want one.

### Option B — upload from your machine (no Git needed)

```sh
npx wrangler login          # once; opens the browser to authorise
npm run deploy              # builds, then: wrangler pages deploy (uses wrangler.toml)
```

The first deploy creates the `se310-pattern-trainer` project (name set in `wrangler.toml`).

## Other builds

- `npm run build:artifact` — writes `dist/artifact.html` for publishing as a claude.ai Artifact.
- `npm run snapshots` — renders reference screenshots with the system Edge/Chrome into `snapshots/out/`.
