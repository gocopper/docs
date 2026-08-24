# Transactions

In Copper, transactions travel through `context.Context`. When a transaction is active, every `Get`, `Select`, and `Exec` that receives that context automatically runs inside it — your queries and services don't need a `tx` parameter, and code works identically inside and outside a transaction.

### Automatic Transactions per Request

Apps scaffolded with a database include `csql.TxMiddleware` as a global middleware. It wraps every **mutating** request (POST, PUT, PATCH, DELETE) in a transaction:

* On a 2xx or 3xx response, the transaction **commits**.
* On a 4xx or 5xx response, it **rolls back**.
* GET, HEAD, and OPTIONS requests are not wrapped — reads auto-commit against the pool.

So a handler that writes three rows and then fails is atomic by default — no transaction plumbing in your handlers at all.

{% hint style="info" %}
If the commit itself fails on a 2xx response, the middleware responds with a 500 instead — a client never sees a 2xx for data that wasn't committed.
{% endhint %}

### Explicit Transactions

Outside of HTTP handlers — background workers, jobs, CLI tasks — use `InTx`:

```go
err := s.querier.InTx(ctx, func(ctx context.Context) error {
	if err := s.queries.DeductFuel(ctx, rocketID, amount); err != nil {
		return err
	}

	return s.queries.RecordBurn(ctx, rocketID, amount)
})
```

Return `nil` to commit, or an error to roll everything back. Panics are caught by a deferred rollback, so a transaction is never left open.

`InReadOnlyTx` works the same way but always rolls back — useful for running multiple reads against one consistent snapshot.

### Running After the Commit

Some side effects must only happen if the transaction commits — publishing an event, sending an email, enqueuing a webhook. Register them with `OnCommit`:

```go
func (s *Svc) LaunchRocket(ctx context.Context, id string) error {
	launch, err := s.queries.InsertLaunch(ctx, id)
	if err != nil {
		return err
	}

	event := LaunchedEvent{LaunchID: launch.ID, RocketID: id}

	return s.querier.OnCommit(ctx, func(ctx context.Context) error {
		return s.pubsub.Publish(ctx, TopicRocketLaunched, event)
	})
}
```

If the transaction rolls back, the callback is discarded. Callbacks run in the background with a 30-second timeout, so snapshot the data you need (like `event` above) before registering the callback rather than re-reading it inside.

{% hint style="info" %}
If there's no transaction in the context, `OnCommit` runs the callback immediately in the background — so the same service code works with or without an ambient transaction.
{% endhint %}

### Escaping the Transaction

Occasionally a write must persist even if the surrounding transaction rolls back — audit logs, failure records, metrics. Use `csql.CtxWithoutTx` to run a query outside the ambient transaction:

```go
// Recorded even if the request's transaction rolls back
_ = s.queries.RecordLaunchAttempt(csql.CtxWithoutTx(ctx), rocketID)
```

All other context values (deadlines, tracing, auth) are preserved — only the transaction is removed.

### Dry Runs

Because the request transaction commits or rolls back based on your response, you get dry-run support almost for free: do the real work, then roll back before responding.

```go
func (ro *Router) HandleLaunchRocket(w http.ResponseWriter, r *http.Request) {
	var (
		ctx = r.Context()
		id  = chttp.URLParams(r)["id"]
	)

	launch, err := ro.rockets.Launch(ctx, id)
	if err != nil {
		ro.logger.Error("Failed to launch rocket", err)
		w.WriteHeader(http.StatusInternalServerError)
		return
	}

	if r.URL.Query().Get("dry_run") == "true" {
		_ = ro.querier.RollbackTx(ctx)
	}

	ro.rw.WriteJSON(w, chttp.WriteJSONParams{Data: launch})
}
```

The full code path runs — validations, queries, computed results — but nothing is persisted, and any `OnCommit` callbacks are discarded with the rollback.

### Next

Every table starts with a migration — see [Migrations](migrations.md).
