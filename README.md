# Introduction

Copper is a Go framework for building full-stack web apps on the **GRIP stack**:

* **G**olang for your server, services, and data layer
* **R**eact for your pages
* **I**nertia to connect the two — server-side routing, no API client, no client-side router
* **P**ostgres for your data

One `copper create` gives you all four, wired together and ready to build on. One `copper build` compiles the whole thing — React bundle, templates, SQL migrations — into a single binary.

Most importantly, Copper stays out of your way. It relies on the standard library as much as possible — handlers are plain `http.HandlerFunc`s, models are plain structs, and there's no ORM, no reflection magic, and no framework lock-in on your business logic.

### Why Copper?

* **The full stack, one framework.** Routing, dependency injection, config, logging, structured errors, SQL and migrations, Vite-powered React with HMR — without assembling a dozen libraries first.
* **No API layer to maintain.** With [Inertia](frontend/inertia.md), your Go routers render React pages directly and pass props like template data. You build a React app without writing an API client, a REST layer, or a client router.
* **Idiomatic Go.** You write regular handlers, structs, and interfaces. Copper wires them together with [google/wire](https://github.com/google/wire) — compile-time dependency injection, no runtime container.
* **One binary.** Frontend assets, templates, and migrations compile into a single executable. Deploying is copying one file.

### A taste of GRIP

A page in a Copper app is a Go handler and a React component. The handler loads data and renders the component with props:

{% code title="pkg/rockets/router.go" %}
```go
func (ro *Router) HandleFleetPage(w http.ResponseWriter, r *http.Request) {
	rockets, err := ro.queries.ListRockets(r.Context())
	if err != nil {
		ro.logger.Error("Failed to list rockets", err)
		w.WriteHeader(http.StatusInternalServerError)
		return
	}

	ro.inertia.Render(w, r, inertia.RenderParams{
		Component: "fleet",
		Props: map[string]any{
			"rockets": rockets,
		},
	})
}
```
{% endcode %}

{% code title="web/src/pages/fleet.tsx" %}
```tsx
type Rocket = { id: number; name: string; status: string };

export default function Fleet({ rockets }: { rockets: Rocket[] }) {
  return (
    <ul>
      {rockets.map((rocket) => (
        <li key={rocket.id}>
          {rocket.name} — {rocket.status}
        </li>
      ))}
    </ul>
  );
}
```
{% endcode %}

No fetch calls, no serialization layer, no route duplication — the server decides what to render and what data it gets.

GRIP is the default and the happy path, but every piece is swappable: build [JSON APIs](http/json.md) with no frontend, render classic [Go templates](http/html-views.md), or use SQLite or MySQL instead of Postgres.

### Next steps

Head to [Installation](getting-started/installation.md) to install the Copper CLI, then [create your first project](getting-started/create-project.md) — or jump straight into the [tutorial](getting-started/tutorial.md) to build a GRIP app end to end.
