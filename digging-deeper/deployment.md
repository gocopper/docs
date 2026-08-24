# Deployment

A Copper application deploys as a single binary, with templates, static assets, and migrations embedded at build time.

### Building

To compile your application for production, run the `build` command:

```
copper build
```

This regenerates wire code, embeds your frontend's built assets, and compiles every target under `cmd/` into `build/`:

```
build/app.out
build/migrate.out
```

If your application has a `web/` frontend, you should run its production build first, since `copper build` embeds the build output but does not run the frontend build itself:

```
cd web && bun run build
```

You may use the `--only` flag to build specific targets:

```
copper build --only=app,migrate
```

### Running in Production

Run migrations first, then start the app with your production config:

```
./build/migrate.out -config config/prod.toml
./build/app.out -config config/prod.toml
```

Copper shuts down gracefully on `SIGINT` and `SIGTERM`: in-flight requests finish, background goroutines are waited on, and cleanup hooks run, all within a 30-second limit. You should point your process manager's stop signal at `SIGTERM` and allow at least that long.

### Production Configuration

You should keep `config/prod.toml` free of secrets. Since config files are templates, you may pull secrets from the environment or a secrets manager at startup:

{% code title="config/prod.toml" %}
```toml
extends = ["base.toml"]

[csql]
dsn = "{{ .EnvVars.DATABASE_URL }}"

[rockets]
telemetry_api_key = "{{ exec "gcloud secrets versions access latest --secret=TELEMETRY_API_KEY" }}"

[clogger]
format = "json"
level_filter = ["info", "warn", "error"]
```
{% endcode %}

JSON logs with a level filter play well with log aggregators. To learn more, see [Configuration](../the-basics/configuration.md) and [Logging](../the-basics/logging.md).

### Docker

A minimal multi-stage build looks like this:

{% code title="Dockerfile" %}
```docker
FROM golang:1.22 AS build
RUN go install github.com/gocopper/cli/cmd/copper@latest
# Needed only if your app has a web/ frontend
RUN curl -fsSL https://bun.sh/install | bash && ln -s ~/.bun/bin/bun /usr/local/bin/bun
WORKDIR /src
COPY . .
# Needed only if your app has a web/ frontend
RUN cd web && bun install && bun run build
RUN copper build --only=app,migrate

FROM debian:stable-slim
RUN apt-get update && apt-get install -y ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /src/build/ ./build/
COPY --from=build /src/config/ ./config/
CMD ["./build/app.out", "-config", "config/prod.toml"]
```
{% endcode %}

{% hint style="info" %}
If you use the `sqlite3` storage, the binary depends on cgo, so you should build inside an image matching your runtime or switch the builder/runtime pair accordingly. Postgres and MySQL drivers are pure Go.
{% endhint %}

### One-Off Overrides

You may override any config value at the command line without editing files:

```
./build/app.out -config config/prod.toml -set "chttp.port=8080"
```
