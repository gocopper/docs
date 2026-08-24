# Metrics

Copper's `cmetrics` package provides Prometheus metrics with a declare-then-use model: register your counters and histograms up front, then emit them from anywhere. The `cprometheus` package (from [gocopper/pkg](https://github.com/gocopper/pkg)) exposes them over HTTP.

### Declaring Metrics

Provide a `*cmetrics.Registry` listing your app's metrics, and add `cmetrics.WireModule` to wire it up:

{% code title="pkg/app/metrics.go" %}
```go
func MetricsRegistry() *cmetrics.Registry {
	return cmetrics.NewRegistry(cmetrics.NewRegistryParams{
		Counters: []cmetrics.Counter{
			{Name: "rocket_launches_total", Labels: []string{"status"}},
		},
		Histograms: []cmetrics.Histogram{
			{Name: "launch_duration_seconds", Labels: []string{"rocket"}, Buckets: []float64{1, 5, 15, 60}},
		},
	})
}
```
{% endcode %}

Projects scaffolded with `copper create` already have this file and the wiring in place — just add your metrics to the registry.

### Emitting Metrics

Inject `cmetrics.Metrics` and emit by name:

```go
s.metrics.CounterInc("rocket_launches_total", map[string]string{"status": "success"})

s.metrics.HistogramObserve("launch_duration_seconds", map[string]string{"rocket": rocket.Name}, dur.Seconds())
```

{% hint style="info" %}
Emitting an unregistered metric name (or a mismatched label set) logs a warning and does nothing — it never panics or errors.
{% endhint %}

### HTTP Metrics for Free

Every registry automatically includes two built-in metrics, emitted by `chttp.RequestLoggerMiddleware` (wired in by default):

* `http_requests_total{status_code, path}`
* `http_request_duration_seconds{status_code, path}`

The `path` label is the route template (`/api/rockets/{id}`), not the raw URL, so cardinality stays sane.

### Exposing /metrics

Add `cprometheus.WireModule`, register `*cprometheus.Router` in your handler, and enable the endpoint in config:

```toml
[cprometheus]
http_enabled = true
http_path = "/internal/metrics" # default
```

The endpoint is disabled by default, so enable it only in the environments your Prometheus scrapes.
