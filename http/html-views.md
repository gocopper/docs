# HTML Views

Copper renders server-side HTML with Go templates — layouts, pages, and partials, all embedded into your binary.

{% hint style="info" %}
New projects default to a React frontend with Inertia — see [Frontend](../frontend/overview.md). This page covers classic server-rendered Go templates, a great fit for simpler apps and HTMX-style interactivity.
{% endhint %}

### Template Directory

Templates live under `web/src` in three conventional directories:

```
web/src/
├── layouts/
│   └── main.html        # page shell: <html>, <head>, nav
├── pages/
│   ├── index.html
│   └── rocket.html
└── partials/
    └── rocket-card.html # reusable fragments
```

A layout defines the shell and renders the page inside it:

{% code title="web/src/layouts/main.html" %}
```html
<!DOCTYPE html>
<html>
<head>
    <title>Mission Control</title>
</head>
<body>
    {{ template "content" . }}
</body>
</html>
```
{% endcode %}

{% code title="web/src/pages/rocket.html" %}
```html
{{ define "content" }}
<h1>{{ .Rocket.Name }}</h1>
<p>Status: {{ .Rocket.Status }}</p>
{{ end }}
```
{% endcode %}

### Rendering Pages

`chttp.HTMLReaderWriter` writes HTML responses. Inject it into your router and call `WriteHTML`:

```go
type NewRouterParams struct {
	Rockets *Svc
	HTML    *chttp.HTMLReaderWriter
	Logger  clogger.Logger
}
```

```go
func (ro *Router) HandleRocketPage(w http.ResponseWriter, r *http.Request) {
	rocket, err := ro.rockets.Get(r.Context(), chttp.URLParams(r)["id"])
	if err != nil {
		ro.html.WriteHTMLError(w, r, err)
		return
	}

	ro.html.WriteHTML(w, r, chttp.WriteHTMLParams{
		PageTemplate: "rocket.html",
		Data:         map[string]any{"Rocket": rocket},
	})
}
```

`LayoutTemplate` defaults to `main.html` and `StatusCode` to `200` — set either explicitly when you need to. On errors, `WriteHTML` picks a default page for you: `internal-error.html` for 500s and `not-found.html` for 404s.

### Template Functions

Every template has the full [Sprig](https://masterminds.github.io/sprig/) function library available — `upper`, `date`, `mustToRawJson`, and friends.

You can add your own functions with `chttp.HTMLRenderFunc`. Render funcs receive the current request, so they can expose per-request state like the signed-in user:

{% code title="web/wire.go" %}
```go
func HTMLRenderFuncs() []chttp.HTMLRenderFunc {
	return []chttp.HTMLRenderFunc{
		{
			Name: "currentUser",
			Func: func(r *http.Request) (interface{}, error) {
				return func() *sessions.User {
					return sessions.UserFromCtx(r.Context())
				}, nil
			},
		},
	}
}
```
{% endcode %}

```html
<p>Welcome back, {{ (currentUser).Name }}</p>
```

### Partials

Partials in `web/src/partials` are reusable fragments. Render one inside any template with the built-in `partial` function:

```html
{{ range .Rockets }}
    {{ partial "rocket-card" . }}
{{ end }}
```

Or write one directly as a response — perfect for [HTMX](https://htmx.org)-style updates that swap a fragment into the page:

```go
func (ro *Router) HandleRocketStatus(w http.ResponseWriter, r *http.Request) {
	rocket, err := ro.rockets.Get(r.Context(), chttp.URLParams(r)["id"])
	if err != nil {
		ro.html.WriteHTMLError(w, r, err)
		return
	}

	ro.html.WritePartial(w, r, chttp.WritePartialParams{
		Name: "rocket-card",
		Data: rocket,
	})
}
```

### Static Assets

Files in `web/public` are served under `/static/` — `web/public/logo.svg` is available at `/static/logo.svg`. In production they're embedded in the binary; in dev mode they're read from disk.

### Local Development

Two config flags make template development pleasant. Both are enabled in `config/dev.toml` on new projects:

```toml
[chttp]
use_local_html = true     # read templates & static files live from ./web — no rebuild
render_html_error = true  # show the actual error in the browser instead of a blank 500
```

### Single-Page Apps

If your frontend handles its own routing, let every unmatched GET render `index.html`:

```toml
[chttp]
enable_single_page_routing = true
```

### API-Only Apps

No HTML at all? Use `chttp.WireModuleEmptyHTML` in place of HTML/static dir bindings — it satisfies wire with empty stand-ins. Projects created with `-frontend=none` come this way.
