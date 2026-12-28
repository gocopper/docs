# CLAUDE.md — Writing the Copper Docs

This repo is the Mintlify documentation for Copper, a batteries-included Go web toolkit. These instructions tell you how to write docs that are accurate, consistent, and in the house voice.

```lifecycle
vcs: jj
main: main
check: ./scripts/check.sh
merge: ./scripts/merge.sh
```

The block has no `github:` line on purpose: Mintlify publishes every push to GitHub's `main` at docs.gocopper.dev, so finished work lands on the local `main` and is pushed only when a release says so.

## Layout and Commands

- `index.mdx` is the intro page; every other page is in a folder named after its group in `docs.json`.
- `docs.json` holds the navigation, colors and logo. `logo.svg` is also the favicon.
- `./scripts/check.sh` checks the links and that `docs.json` matches the pages on disk. It needs `mint` (`npm i -g mint`) and takes a few seconds.
- `mint dev --no-open --port <free port>` previews the site.
- `scripts/preview.js` serves the local `main`, pushed or not, to this Mac only (it needs `jj`, `node` and `mint`). The owner runs the copy of it that `merge.sh` leaves in their repo's `build/`; the first lines of the file say how.
- `./scripts/merge.sh` rebases onto the local `main`, runs the check, moves `main` and updates the preview's copy. It pushes nothing.

## Source of Truth

Never write an API claim from memory. Verify every type, signature, struct field, config key, default, CLI flag, and behavioral claim against the sibling source repos before writing (the paths are relative to this repo's own folder, so from a separate workspace use the full path of the folder that holds all the repos):

- `../copper` — the core toolkit: `chttp`, `csql` (+ `csql/qb`), `cconfig`, `clogger`, `cerrors`, `clifecycle`, `cmetrics`, plus `app.go`/`wire.go`/`flags.go`
- `../cli` — the `copper` CLI: commands in `cmd/copper/`, scaffold templates in `cmd/copper/{app,web,storage}/**/tmpl/`
- `../pkg` — add-ons: `cmailer`, `cpubsub`, `cprometheus`, `inertia`, `vitejs`, `crandom`, `cvars` (and `cauth` — see exclusions)

For "what does a generated project look like" claims, read the CLI templates rather than guessing. For production idioms, `~/Developer/usewalletkit/glide` is the reference app — study its patterns, but never copy its code or domain into examples.

## Positioning

- **Copper is a toolkit, never a framework.** The developer owns `main.go`, calls `Run()`/`Start()` themselves, and scaffolded code lands in their repo to edit; nothing is hidden inside the package. "Framework" is only correct when referring to frontend frameworks (React, etc.).
- **Copper is the toolkit; GRIP is the stack** (Golang, React, Inertia, Postgres). Copper is always the actor in a sentence: Copper scaffolds, builds, wires. GRIP never does anything; it is only ever "the GRIP stack", never a bare product name. GRIP is defined once in `index.mdx`; other pages link to it.
- GRIP is the default and the optimized path, but always presented as swappable (JSON APIs, Go templates, SQLite/MySQL).

## Deliberate Exclusions

- **`cauth` is not documented.** It's experimental and its API has drifted; it was deliberately removed from the guides, config reference, and package index. Do not re-add it without being asked.
- **`cmailer.SendParams.ReplyTo` is never shown** — the SES backend ignores it.

## Voice and Tone (Laravel-calibrated)

Model the prose on the Laravel docs. Concretely:

- Complete, flowing sentences connected with "since", "so that", "however", "in addition", "of course", "for example".
- Soft modals for optional paths: "you may", "you might wish to", "if you would like to", "you are free to", "consider". Use "should" for recommendations and "must" only for hard requirements.
- Collaborative voice in walkthroughs: "Let's add a `rockets` table...", "Now that you have created your application...".
- Reassure where Copper does work for the reader: "the 400 response will automatically be written for you", "Copper will automatically sort your routes".
- Introduce every code block with a full sentence ending in a colon. A short follow-up sentence after significant code is welcome.
- Headings: the page title is the frontmatter `title:`. Section headings are `###` gerund or noun phrases ("Defining Routes", "Reading Path Parameters"), never imperatives. Reference pages use noun/command headings.
- Be concise. Short intro (1–3 sentences), then sections with code. Do not over-explain, pad, or repeat what the code shows.

**Never use these (AI tells):** em-dash punch clauses (em-dashes only as list-item glosses in reference pages), sentence fragments as slogans ("One struct, both jobs."), triadic negations ("no X, no Y, no Z"), bold-slogan bullet leads ("**Batteries included.** ..."), rhetorical questions ("Curious how?"), exclamation marks, "That's all it takes" / "your app is live" flourishes.

## Mintlify Conventions

- Pages are `.mdx` with a frontmatter `title:`; there is no H1 in the body (Mintlify renders the title). Navigation lives in `docs.json`.
- Titled, file-anchored code puts the filename after the language on the fence: ` ```go pkg/rockets/router.go `. Untitled fragments use plain fences; language-less blocks use `text`.
- `<Note>` / `<Warning>` callouts sparingly — at most one or two per page, for genuine gotchas.
- Internal links are root-absolute without extension (`/database/queries`); the intro page is `/`. MDX treats bare `<X>` and `{...}` in prose as JSX, so such text must stay inside code spans or fences.
- After any restructure, run `./scripts/check.sh`.

## Code Examples

- **Theme:** rockets/space (`rockets`, `Launch`, `Fleet`, `mission-control`). Consistent across all pages.
- **House style** (mirrors production Copper apps):
  - Router receiver is `ro`; handlers are exported `Handle<Verb><Noun>` methods.
  - Constructors take a `New<X>Params` struct; wire fills it with `wire.Struct(new(New<X>Params), "*")`.
  - Handlers open with a grouped `var ( ctx = r.Context(); id = chttp.URLParams(r)["id"] )` block when they need several locals.
  - Errors: `cerrors.New(err, "failed to ...", map[string]any{...})` for wrapping; package sentinels stay `errors.New` so `errors.Is` works; handlers map sentinels to status codes with a `switch`.
  - Logging: injected `clogger.Logger`, `WithTags(...)`, error passed as the trailing argument, never formatted into the message.
  - SQL: always `?` placeholders (csql rebinds per dialect); models are plain structs with `db:` tags; `id`/`created_at` tagged `,readonly`. Never `SELECT *` — render column lists with `qb.Columns` from `csql/qb` in every SELECT example. Targeted single-column writes (`UPDATE ... SET fuel = ?`) stay explicit, since `qb.SetColumns` writes every column.
  - Always write `any`, never `interface{}` — including when quoting copper APIs whose source predates the alias; the types are identical and `any` is the house style.
- Omit import blocks in fragments; include them only in full-file examples. Never use `import (..)` elisions.
- Every snippet must compile in context. If you can, verify by scaffolding a real project with the CLI and building.

## Facts That Trip Writers Up

Hard-won corrections; do not reintroduce these errors:

- `copper scaffold:router` injects **only `Logger`** into `NewRouterParams`. Docs must show adding `RW *chttp.JSONReaderWriter`, queries, or the Inertia renderer manually.
- **`copper build` does not run the frontend build.** It embeds whatever is already in `web/build`; run `cd web && bun run build` (or npm) first.
- HTML responses use `chttp.HTMLReaderWriter` (scaffolded field name `html`), not `JSONReaderWriter`.
- With `base_path` set, route declarations **include** the prefix; Copper strips it at registration and skips routes without it.
- `copper run -watch` watches Go files under `pkg/`, `cmd/<target>` and `cmd/migrate`, plus `web/wire.go`; migrations run only after its first successful build.
- `cconfig`: the extending file wins on key collisions, and **earlier** entries in `extends` beat later ones. `-set` values are parsed as TOML, so strings need quoting: `-set 'csql.dialect="pgx"'`. Config files are Go templates: `{{ .EnvVars.X }}` and `{{ exec "cmd" }}`.
- `clogger`: `level_filter` is an **allow-list**, not a threshold; `redact_fields` works in JSON format only.
- `csql.TxMiddleware` skips GET/HEAD/OPTIONS; commits on 2xx/3xx, rolls back on ≥400; a failed commit on a 2xx becomes a 500. `copper migrate -direction=down` reverts exactly one migration.
- `inertia`: `ReadForm` is asymmetric (decode failure writes the response itself; validation failure flashes and expects the caller to redirect). `ShareProps`/`FlashProps` replace rather than merge on successive calls. Flash props surface on the client under the `flash` prop key.
- Ports: generated apps listen on **5901** (the `chttp` default is 7501); the Vite dev server runs on **3000**.

## Page Anatomy

1. Frontmatter `title:`, with no H1 in the body.
2. One- to three-sentence intro stating what the package/feature is for.
3. `###` sections, code-first, ordered from everyday usage to advanced.
4. Cross-links to related pages inline where natural; guide pages may end with a "Next" section of two or three links.
5. Config keys mentioned in guides also belong in `reference/configuration.md` — keep the two in sync.

## Checks Before Finishing

- `./scripts/check.sh` passes; callout tags are balanced.
- Frontmatter titles match `docs.json` intent; new pages are added to `docs.json` navigation.
- Every API name, flag, config key, and default was verified against source this session, not recalled.
