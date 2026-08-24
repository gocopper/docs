# Create a Project

Create a new Copper project with `copper create`, passing your Go module path:

```
copper create github.com/gocopper/spacetracker
```

This scaffolds a complete **GRIP** app into `./spacetracker` — **G**olang server, **R**eact frontend, connected by **I**nertia, backed by **P**ostgres with migrations. GRIP is Copper's default and the stack it's optimized for; every piece can be swapped with the flags below.

Start it in watch mode:

```
cd spacetracker && copper run -watch
```

Your app is now running at [http://localhost:5901](http://localhost:5901). Copper rebuilds and restarts it every time you save a Go file under `pkg/`. The Vite dev server runs alongside on port 3000, so frontend changes hot-reload too.

### Choosing a Frontend

The `-frontend` flag controls the frontend stack:

```
copper create -frontend=none github.com/gocopper/spacetracker
```

| Value | What you get |
| ----- | ------------ |
| `inertia:react` (default) | React + TypeScript + Vite, server-driven via [Inertia.js](../frontend/inertia.md) — build a React app without writing an API client or client-side router |
| `none` | No frontend — ideal for JSON APIs and services |

Copper uses [bun](https://bun.sh) to install and run the frontend if you have it, and falls back to npm otherwise.

### Choosing Storage

The `-storage` flag controls the database:

```
copper create -storage=sqlite3 github.com/gocopper/spacetracker
```

| Value | What you get |
| ----- | ------------ |
| `postgres` (default) | Postgres via the `pgx` driver |
| `sqlite3` | SQLite — zero setup, great for getting started |
| `mysql` | MySQL |
| `none` | No database layer |

Every storage option (except `none`) includes a `migrations/` directory and a `migrate` binary; `copper run` applies pending migrations on startup.

### Next Steps

Follow the [tutorial](tutorial.md) to build your first feature, or take a tour of the [directory structure](directory-structure.md).
