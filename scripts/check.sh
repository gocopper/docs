#!/bin/sh
# The build's checks: every link works, and docs.json lists exactly the pages on disk.
# Run it from the repo root or a workspace's root. It can't tell whether what a page says is true.
set -eu
cd "$(dirname "$0")/.."

# mint writes to HOME, which a sandbox may not allow, so it gets a throwaway one.
# Volta, when it is what runs mint, finds its tools through VOLTA_HOME.
if [ -d "${VOLTA_HOME:-$HOME/.volta}" ]; then
	export VOLTA_HOME="${VOLTA_HOME:-$HOME/.volta}"
fi
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# broken-links passes when docs.json names a missing page, so compare the two here.
node -e '
const fs = require("fs");
const listed = [];
const walk = (n) => {
	if (typeof n === "string") listed.push(n);
	else if (n.pages) n.pages.forEach(walk);
};
JSON.parse(fs.readFileSync("docs.json", "utf8")).navigation.groups.forEach(walk);
const files = fs.readdirSync(".", { recursive: true })
	.filter((f) => f.endsWith(".mdx") && !/^(\.|node_modules)/.test(f))
	.map((f) => f.slice(0, -4));
const bad = [
	...listed.filter((p) => !files.includes(p)).map((p) => `docs.json lists ${p}, but ${p}.mdx is missing`),
	...files.filter((f) => !listed.includes(f)).map((f) => `${f}.mdx is not in docs.json`),
];
bad.forEach((b) => console.error(`check: ${b}`));
process.exit(bad.length ? 1 : 0);
'

HOME="$tmp" mint broken-links
