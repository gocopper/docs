# Overview

Copper treats the frontend as part of your app, not an afterthought. React and Inertia are the R and I of the [GRIP stack](../README.md) — the dev server, asset pipeline, and production builds are all handled by the CLI, and your Go routers render React pages directly.

### Choosing a Stack

`copper create` supports two frontend stacks via the `-frontend` flag:

* **`inertia:react`** (default) — a React app powered by [Vite](vite.md) and [Inertia](inertia.md). Your Go routers render React pages directly: server-side routing, client-side interactivity, no separate API layer or client router to maintain.
* **`none`** — no `web/` directory. Ideal for JSON APIs, or for classic server-rendered [HTML views](../http/html-views.md) using Go templates.

```
copper create -frontend=inertia:react github.com/gocopper/rockets
```

### Development

One command runs everything:

```
copper run -watch
```

This starts your app on `http://localhost:5901` and the Vite dev server on port `3000`. Copper injects the Vite client into your pages, so hot module replacement works out of the box — edit a React component and the browser updates without a reload. Go changes trigger a rebuild and restart automatically.

The scaffolded `config/dev.toml` enables the dev-mode behavior:

{% code title="config/dev.toml" %}
```toml
[vitejs]
dev_mode = true

[chttp]
use_local_html = true
render_html_error = true
```
{% endcode %}

### Production Builds

```
cd web && npm run build && cd ..
copper build
```

`npm run build` (or `bun run build`) runs the Vite production build, outputting hashed assets into `web/build/static`. `copper build` then copies `web/public` in alongside them and generates `web/build/embed.go` so all assets compile into your binary. Deploying a Copper app — frontend included — is copying one file.

### The web Directory

```
web/
├── wire.go              # embeds src/ and registers render funcs
├── public/              # static files served as-is under /static
├── src/
│   ├── layouts/main.html    # HTML shell rendered by the server
│   ├── pages/               # your React page components
│   ├── main.tsx             # frontend entrypoint
│   └── styles.css
├── vite.config.ts
└── package.json
```

`web/wire.go` is the bridge between the frontend and Go — it embeds the templates and registers the [Vite render func](vite.md) that emits the right script tags:

{% code title="web/wire.go" %}
```go
//go:embed src
var HTMLDir embed.FS

func HTMLRenderFuncs(vite *vitejs.Assets) []chttp.HTMLRenderFunc {
	return []chttp.HTMLRenderFunc{
		vite.HTMLRenderFunc(),
	}
}
```
{% endcode %}

{% hint style="info" %}
Copper uses [bun](https://bun.sh) when it's installed, falling back to npm — both for installing dependencies at scaffold time and for running the dev server.
{% endhint %}
