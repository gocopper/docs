# Error Handling

Copper provides `cerrors` — a small package that adds two things to Go's plain errors: a message chain and **structured tags**. Wrap errors on the way up, and by the time one reaches your logs it tells the whole story.

### Wrapping Errors

Wrap with `cerrors.New(cause, message, tags)`:

```go
launch, err := s.queries.GetLaunch(ctx, id)
if err != nil {
	return nil, cerrors.New(err, "failed to get launch", map[string]interface{}{
		"launchId": id,
	})
}
```

Tags carry the context that a message alone can't — IDs, states, attempt counts. Pass values directly; don't format them into the message.

To create a new error rather than wrap one, pass a `nil` cause:

```go
if rocket.Fuel < required {
	return cerrors.New(nil, "insufficient fuel for launch", map[string]interface{}{
		"have": rocket.Fuel,
		"need": required,
	})
}
```

Rendered, a wrapped error reads as a chain:

```
failed to launch rocket where rocketId=falcon-9 because
> failed to get launch where launchId=lc-42 because
> sql: no rows in result set
```

### Sentinel Errors

Keep sentinel errors as plain `errors.New` values so callers can match them with `errors.Is`:

```go
var (
	ErrLaunchNotFound  = errors.New("launch not found")
	ErrAlreadyLaunched = errors.New("rocket has already launched")
)
```

Return them directly (or wrapped — `cerrors.Error` implements `Unwrap`, so `errors.Is` and `errors.As` see through the chain either way).

### Handling Errors in Routers

At the HTTP boundary, switch on sentinels to map errors to status codes, and treat everything else as a 500:

```go
launch, err := ro.rockets.Launch(ctx, id)
switch {
case errors.Is(err, ErrLaunchNotFound):
	ro.rw.WriteJSON(w, chttp.WriteJSONParams{
		StatusCode: http.StatusNotFound,
		Data:       map[string]string{"error": "launch not found"},
	})
	return
case err != nil:
	ro.logger.Error("Failed to launch rocket", err)
	w.WriteHeader(http.StatusInternalServerError)
	return
}
```

Note the shape: expected failures get a helpful response body; unexpected ones get logged with the full chain and return a bare 500.

### Errors in Logs

You never need to log tags separately — when an error is passed to the logger, tags from the entire error chain are merged into the log's structured output automatically. See [Logging](logging.md).

{% hint style="info" %}
`cerrors.Error` is a value type, not a pointer. If you ever need `errors.As`, match against `cerrors.Error`, not `*cerrors.Error`.
{% endhint %}
