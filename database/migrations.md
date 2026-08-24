# Migrations

Migrations are plain SQL files in the `migrations/` directory, run with [sql-migrate](https://github.com/rubenv/sql-migrate). Since they are embedded into your binary, a deployed application carries its own schema history.

### Writing Migrations

Migration files are named sequentially with a short description, such as `0001_initial.sql` and `0002_create_rockets.sql`. Each file has an up and a down section:

{% code title="migrations/0002_create_rockets.sql" %}
```sql
-- +migrate Up
CREATE TABLE rockets (
    id         TEXT PRIMARY KEY,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    name       TEXT NOT NULL,
    fuel       BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX idx_rockets_name ON rockets (name);

-- +migrate Down
DROP TABLE IF EXISTS rockets;
```
{% endcode %}

The files are embedded via `migrations/wire.go`, which `copper create` generates:

{% code title="migrations/wire.go" %}
```go
//go:embed *.sql
var Migrations embed.FS
```
{% endcode %}

### Running Migrations

During development, you rarely need to think about migrations since `copper run` applies any pending ones before starting your application. If you would like to skip this, pass `-migrate=false`.

You may also run migrations on their own:

```
copper migrate
```

To roll back, pass the direction:

```
copper migrate -direction=down
```

{% hint style="warning" %}
`down` reverts only the most recent migration. You may run it again to step back further.
{% endhint %}

### Migrations in Production

`copper build` compiles a standalone migrator alongside your app:

```
copper build
./build/migrate.out    # apply pending migrations
./build/app.out        # start the app
```

Run the migrator as a deploy step before starting (or restarting) the app. Since migrations are embedded, `migrate.out` needs nothing but your config.

### Configuration

Two keys under `[csql.migrations]` control behavior, mostly set for you by the CLI:

```toml
[csql.migrations]
source = "embed"   # "embed" (compiled-in) or "dir" (./migrations on disk)
direction = "up"   # "up" or "down"
```

`copper run` uses `source = "dir"` under the hood so that schema changes apply without rebuilding, while `migrate.out` defaults to the embedded files. You may also set either key at the command line with `-set`, for example `./build/migrate.out -set 'csql.migrations.direction="down"'`. The value is parsed as TOML, so the inner quotes matter.
