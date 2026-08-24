# Middleware

Middleware wraps your handlers to run code before or after them — authentication, logging, transactions. In Copper, a middleware is anything that implements a single-method interface:

```go
type Middleware interface {
	Handle(next http.Handler) http.Handler
}
```

### Writing Middleware

A middleware is usually a struct so its dependencies can be injected by wire. Here's one that protects internal routes with a bearer token:

{% code title="pkg/rockets/middleware.go" %}
```go
type NewAuthMiddlewareParams struct {
	Config Config
}

func NewAuthMiddleware(p NewAuthMiddlewareParams) *AuthMiddleware {
	return &AuthMiddleware{config: p.Config}
}

type AuthMiddleware struct {
	config Config
}

func (mw *AuthMiddleware) Handle(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		token := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")

		if token != mw.config.APIToken {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}

		next.ServeHTTP(w, r)
	})
}
```
{% endcode %}

For one-off middleware without dependencies, wrap a plain func with `chttp.HandleMiddleware`:

```go
var noCacheMW = chttp.HandleMiddleware(func(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		next.ServeHTTP(w, r)
	})
})
```

### Registering Middleware

Attach middleware to a single route with the `Middlewares` field:

```go
{
	Path:        "/internal/rockets/refuel",
	Methods:     []string{http.MethodPost},
	Handler:     ro.HandleRefuelRockets,
	Middlewares: []chttp.Middleware{ro.authMW},
}
```

Or run it on every request by adding it to `GlobalMiddlewares` in `pkg/app/handler.go`:

{% code title="pkg/app/handler.go" %}
```go
GlobalMiddlewares: []chttp.Middleware{
	chttp.SetRequestIDInCtxMiddleware(),
	p.DatabaseTxMW,
	p.RequestLoggerMW,
},
```
{% endcode %}

Middleware runs in the order it's listed — the first entry sees the request first. Global middleware always runs before route middleware.

### Built-in Middleware

Copper ships the middleware most apps need, already wired into new projects:

* **`chttp.SetRequestIDInCtxMiddleware()`** puts a unique request ID in the context. Read it anywhere with `chttp.GetRequestID(ctx)`.
* **`chttp.RequestLoggerMiddleware`** logs every request's method, path, status code, and duration — and records the built-in `http_requests_total` and `http_request_duration_seconds` Prometheus metrics. See [Metrics](../digging-deeper/metrics.md).
* **`csql.TxMiddleware`** wraps mutating requests in a database transaction that commits or rolls back based on the response status. See [Transactions](../database/transactions.md).

{% hint style="info" %}
Panic recovery is built into the handler itself, not a middleware you register. A panicking handler is logged with its stack trace and the client gets a `500` — you never need to add this yourself.
{% endhint %}
