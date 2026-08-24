# Queries

Copper's `csql` package gives you a thin, productive layer over `database/sql` — parameterized queries scanned into plain structs, with no ORM in between.

### The Queries Struct

Each package that talks to the database keeps its queries in a `Queries` struct. Scaffold one with:

```
copper scaffold:queries rockets
```

This creates `pkg/rockets/queries.go` and adds it to the package's wire module:

{% code title="pkg/rockets/queries.go" %}
```go
func NewQueries(querier csql.Querier) *Queries {
	return &Queries{querier: querier}
}

type Queries struct {
	querier csql.Querier
}
```
{% endcode %}

### Models

Models are plain structs. Map columns with `db:` tags:

{% code title="pkg/rockets/models.go" %}
```go
type Rocket struct {
	ID        string    `db:"id,readonly"`
	CreatedAt time.Time `db:"created_at,readonly"`
	Name      string    `db:"name"`
	Fuel      int64     `db:"fuel"`
	Note      *string   `db:"note"` // nullable column
}
```
{% endcode %}

The `,readonly` modifier marks columns that are written once and never updated — see [Query Helpers](query-helpers.md) for how it pays off.

### Reading Rows

Use `Get` to scan a single row and `Select` to scan many:

```go
func (q *Queries) GetRocket(ctx context.Context, id string) (*Rocket, error) {
	var rocket Rocket

	err := q.querier.Get(ctx, &rocket,
		"SELECT * FROM rockets WHERE id = ?", id)
	if err != nil {
		return nil, err
	}

	return &rocket, nil
}

func (q *Queries) ListRockets(ctx context.Context) ([]Rocket, error) {
	var rockets []Rocket

	err := q.querier.Select(ctx, &rockets,
		"SELECT * FROM rockets ORDER BY created_at DESC")
	if err != nil {
		return nil, err
	}

	return rockets, nil
}
```

{% hint style="info" %}
**Always use `?` placeholders** — regardless of your database. Copper rebinds them to the dialect's native style (`$1` for Postgres) before executing.
{% endhint %}

### Writing Rows

`Exec` runs INSERT, UPDATE, and DELETE statements:

```go
func (q *Queries) RefuelRocket(ctx context.Context, id string, fuel int64) error {
	result, err := q.querier.Exec(ctx,
		"UPDATE rockets SET fuel = ? WHERE id = ?", fuel, id)
	if err != nil {
		return err
	}

	n, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if n == 0 {
		return ErrRocketNotFound
	}

	return nil
}
```

### Handling Missing Rows

`Get` returns `sql.ErrNoRows` when nothing matches. A common pattern is to alias it as a package sentinel so callers don't import `database/sql`:

{% code title="pkg/rockets/models.go" %}
```go
var ErrRocketNotFound = sql.ErrNoRows
```
{% endcode %}

```go
rocket, err := ro.queries.GetRocket(ctx, id)
if errors.Is(err, rockets.ErrRocketNotFound) {
	// respond with 404
}
```

### IN Queries

To pass a slice into an `IN (?)` clause, use `WithIn()`:

```go
var rockets []Rocket

err := q.querier.WithIn().Select(ctx, &rockets,
	"SELECT * FROM rockets WHERE id IN (?)", []string{"falcon", "artemis"})
```

The single `?` expands into one placeholder per element.

### Connection & Drivers

Copper opens the connection from your config and closes it on shutdown:

{% code title="config/dev.toml" %}
```toml
[csql]
dialect = "pgx"
dsn = "postgresql://postgres:dev@127.0.0.1/postgres?sslmode=disable"
```
{% endcode %}

The database driver is blank-imported by your app, not by Copper — `copper create` sets this up in `cmd/app/wire.go`:

```go
import (
	_ "github.com/jackc/pgx/v5/stdlib"
)
```

The pool defaults to 25 open connections, 25 idle, and a 5-minute connection lifetime. Tune them with `max_open_connections`, `max_idle_connections`, and `conn_max_lifetime_mins` under `[csql]` — see the [Configuration Reference](../reference/configuration.md).

### Next

Mutating handlers run inside an automatic database transaction — read [Transactions](transactions.md) to see how that works, and [Query Helpers](query-helpers.md) to stop hand-writing column lists.
