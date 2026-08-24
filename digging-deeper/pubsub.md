# Pub/Sub

The `cpubsub` package (from [gocopper/pkg](https://github.com/gocopper/pkg)) lets packages publish events without knowing who consumes them. It ships two backends: an in-process local backend, and Redis for when multiple processes need to hear about events.

```
go get github.com/gocopper/pkg/cpubsub
```

### The PubSub Interface

```go
type PubSub interface {
	Subscribe(ctx context.Context, topic string, handler Handler) error
	Publish(ctx context.Context, topic string, payload interface{}) error
}
```

Pick a backend in your app's wire module:

```go
cpubsub.WireModuleLocal // in-process, no dependencies

cpubsub.WireModuleRedis // requires you to provide a *redis.Client
```

### Publishing

Define topics as package constants so subscribers can import them:

```go
const TopicRocketLaunched = "rockets.launched"

err := s.pubsub.Publish(ctx, TopicRocketLaunched, LaunchedEvent{
	RocketID: rocket.ID,
})
```

If you're publishing as part of a database transaction, publish from an `OnCommit` callback so the event only goes out if the transaction commits — see [Transactions](../database/transactions.md).

### Subscribing

Subscribe in a constructor so the subscription is set up when the app starts:

```go
func NewTelemetry(p NewTelemetryParams) (*Telemetry, error) {
	t := &Telemetry{logger: p.Logger}

	err := p.PubSub.Subscribe(context.Background(), rockets.TopicRocketLaunched, t.handleRocketLaunched)
	if err != nil {
		return nil, cerrors.New(err, "failed to subscribe to rocket launches", nil)
	}

	return t, nil
}

func (t *Telemetry) handleRocketLaunched(ctx context.Context, payload interface{}) error {
	// ...
	return nil
}
```

Handlers run on managed background goroutines and keep running until the app shuts down.

### Payloads Across Backends

The local backend hands your handler the exact Go value you published. The Redis backend serializes payloads as JSON, so handlers receive the decoded form — `map[string]interface{}` for structs. If a handler needs the typed struct, re-marshal:

```go
func (t *Telemetry) handleRocketLaunched(ctx context.Context, payload interface{}) error {
	var event rockets.LaunchedEvent

	raw, err := json.Marshal(payload)
	if err != nil {
		return cerrors.New(err, "failed to marshal payload", nil)
	}

	if err := json.Unmarshal(raw, &event); err != nil {
		return cerrors.New(err, "failed to unmarshal launched event", nil)
	}

	// ...
	return nil
}
```

{% hint style="warning" %}
`cpubsub` is fire-and-forget: handler errors are logged but not retried, and there are no delivery guarantees or acknowledgments. The Redis backend broadcasts to every subscribed process. For work that must not be lost — or must run exactly once — persist a job row and let a worker claim it instead. See [Background Work](background-work.md).
{% endhint %}
