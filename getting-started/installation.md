# Installation

Copper ships with a CLI that scaffolds projects, generates code, runs database migrations, and rebuilds your app as you work.

### Install the Copper CLI

You'll need Go 1.24 or newer. Install the CLI with `go install`:

```
go install github.com/gocopper/cli/cmd/copper@latest
```

Verify the installation:

```
copper -h
```

### Troubleshooting

If your shell can't find `copper`, your Go bin directory isn't on your `PATH`. Add it to your shell profile (`~/.zshrc` or `~/.bashrc`):

```bash
export PATH="$PATH:$(go env GOPATH)/bin"
```

Then restart your shell and try `copper -h` again.

### Database

New projects use Postgres — the P in the GRIP stack — so have a server running locally before you create one. Docker makes that a one-liner, matching the scaffolded dev config out of the box:

```bash
docker run -d --name copper-db -p 5432:5432 -e POSTGRES_PASSWORD=dev postgres:16
```

Prefer zero setup? Pass `-storage sqlite3` to `copper create` — or `-storage none` if you don't need a database at all.
