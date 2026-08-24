# Routing

In Copper, each package that serves HTTP defines a **router** — a struct with a `Routes()` method that declares its routes. All routers are collected into a single handler when the app starts.

```go
type Router interface {
	Routes() []chttp.Route
}
```

### Defining Routes

Scaffold a router into any package with the CLI:

```
copper scaffold:router rockets
```

This creates `pkg/rockets/router.go`, registers the router in `pkg/app/handler.go`, and adds it to the package's wire module. A router looks like this:

{% code title="pkg/rockets/router.go" %}
```go
type NewRouterParams struct {
	Logger clogger.Logger
}

func NewRouter(p NewRouterParams) *Router {
	return &Router{logger: p.Logger}
}

type Router struct {
	logger clogger.Logger
}

func (ro *Router) Routes() []chttp.Route {
	return []chttp.Route{
		{
			Path:    "/api/rockets",
			Methods: []string{http.MethodGet},
			Handler: ro.HandleListRockets,
		},
		{
			Path:    "/api/rockets/{id}",
			Methods: []string{http.MethodGet},
			Handler: ro.HandleGetRocket,
		},
	}
}
```
{% endcode %}

Handlers are plain `http.HandlerFunc`s. Add whatever your handlers need — services, `*chttp.JSONReaderWriter`, config — as fields on `NewRouterParams`, and wire injects them.

### Path Parameters

Declare parameters in the path with `{name}` and read them with `chttp.URLParams`:

```go
func (ro *Router) HandleGetRocket(w http.ResponseWriter, r *http.Request) {
	var (
		ctx = r.Context()
		id  = chttp.URLParams(r)["id"]
	)

	// ...
}
```

Paths support regex constraints too — `{id:[0-9]+}` only matches numeric IDs. Routing is backed by [gorilla/mux](https://github.com/gorilla/mux), so its pattern syntax applies.

### Query Parameters

Read query parameters straight from the request:

```go
status := r.URL.Query().Get("status")
```

### Route Matching

You never need to worry about declaration order. Copper sorts routes automatically: deeper paths match first, and literal segments beat parameters at the same depth. So `/rockets/featured` always wins over `/rockets/{id}`, and a catch-all like `/{path:.*}` matches last.

### Registering Routers

`copper scaffold:router` does this for you, but it's useful to know where routers live. The app's HTTP handler is assembled in `pkg/app/handler.go`:

{% code title="pkg/app/handler.go" %}
```go
func NewHTTPHandler(p NewHTTPHandlerParams) http.Handler {
	return chttp.NewHandler(chttp.NewHandlerParams{
		Routers: []chttp.Router{
			p.Rockets,
		},
		GlobalMiddlewares: []chttp.Middleware{
			chttp.SetRequestIDInCtxMiddleware(),
			p.RequestLoggerMW,
		},
		Logger: p.Logger,
	})
}
```
{% endcode %}

### Serving Under a Base Path

To mount your entire app under a prefix, set `base_path` in config:

```toml
[chttp]
base_path = "/admin"
```

Declare your route paths with the prefix included — Copper strips it at registration time.

{% hint style="info" %}
When `base_path` is set, routes that don't start with the prefix are skipped. Set `RegisterWithBasePath: true` on a route to have the prefix joined onto its path instead — Copper's static file routes use this.
{% endhint %}
