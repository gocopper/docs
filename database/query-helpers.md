# Query Helpers

Hand-writing column lists gets old fast — and they drift out of sync with your models. The `csql/qb` package derives SQL fragments from your models' `db:` tags, so a query stays correct when the struct changes.

Given this model:

```go
type Rocket struct {
	ID        string    `db:"id,readonly"`
	CreatedAt time.Time `db:"created_at,readonly"`
	Name      string    `db:"name"`
	Fuel      int64     `db:"fuel"`
}
```

### Inserts

`qb.Columns` renders the column list, `qb.ValuePlaceholders` the matching `?`s, and `qb.Values` the arguments:

```go
func (q *Queries) InsertRocket(ctx context.Context, rocket Rocket) error {
	query := fmt.Sprintf("INSERT INTO rockets (%s) VALUES (%s)",
		qb.Columns(rocket), qb.ValuePlaceholders(rocket))

	_, err := q.querier.Exec(ctx, query, qb.Values(rocket)...)
	return err
}
```

This renders `INSERT INTO rockets (id, created_at, name, fuel) VALUES (?, ?, ?, ?)`.

### Selects

`qb.Columns` works on a zero value too — handy for SELECTs:

```go
func (q *Queries) GetRocket(ctx context.Context, id string) (*Rocket, error) {
	var rocket Rocket

	query := fmt.Sprintf("SELECT %s FROM rockets WHERE id = ?", qb.Columns(Rocket{}))

	err := q.querier.Get(ctx, &rocket, query, id)
	if err != nil {
		return nil, err
	}

	return &rocket, nil
}
```

Pass an alias for joined queries: `qb.Columns(Rocket{}, "r")` renders `r.id, r.created_at, r.name, r.fuel`.

### Updates and `readonly`

`qb.SetColumns` and `qb.SetValues` render `SET` clauses — and this is where the `,readonly` tag modifier earns its keep. Columns marked `readonly` (like `id` and `created_at`) are **included in inserts but excluded from updates**:

```go
func (q *Queries) UpdateRocket(ctx context.Context, rocket Rocket) error {
	query := fmt.Sprintf("UPDATE rockets SET %s WHERE id = ?", qb.SetColumns(rocket))

	_, err := q.querier.Exec(ctx, query, append(qb.SetValues(rocket), rocket.ID)...)
	return err
}
```

This renders `UPDATE rockets SET name = ?, fuel = ? WHERE id = ?` — the readonly columns never appear.

### Upserts

`qb.ValuesAndSetValues` returns the insert values followed by the update values, which lines up exactly with an upsert:

```go
query := fmt.Sprintf(
	"INSERT INTO rockets (%s) VALUES (%s) ON CONFLICT (id) DO UPDATE SET %s",
	qb.Columns(rocket), qb.ValuePlaceholders(rocket), qb.SetColumns(rocket))

_, err := q.querier.Exec(ctx, query, qb.ValuesAndSetValues(rocket)...)
```

### Tag Rules

* Fields without a `db:` tag, tagged `db:"-"`, or unexported are skipped.
* Embedded structs are flattened — their tagged fields are included recursively.
* `db:"col,readonly"` includes the column in `Columns`/`Values`/`ValuePlaceholders` but excludes it from `SetColumns`/`SetValues`.
