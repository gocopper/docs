#!/bin/sh
# Lands the current jj workspace's change on the local main: rebase, check, move main.
# Exits 2 on a conflict and 3 when the checks fail. Pushes nothing.
# Then updates the docs preview's copy in the owner's repo.
set -eu
cd "$(dirname "$0")/.."

jj rebase -b @ -d main

# jj leaves an empty, undescribed working-copy commit on top after `jj commit`; land its parent.
tip=$(jj log --no-graph -r @ -T 'if(empty && !description, "@-", "@")')

if [ -n "$(jj log --no-graph -r "conflicts() & main..$tip" -T 'change_id ++ "\n"')" ]; then
	echo "merge: conflicts with main; resolve them and run this again" >&2
	exit 2
fi
if [ -n "$(jj log --no-graph -r "main..$tip & description(exact:'')" -T 'change_id ++ "\n"')" ]; then
	echo "merge: a commit has no description; add one with jj describe" >&2
	exit 1
fi

./scripts/check.sh || exit 3

jj bookmark move main --to "$tip"

# The owner's docs preview runs a copy of main's script from their repo's build/.
update_preview() (
	root=$PWD
	# In an added workspace, .jj/repo is a file that points at the owner's.
	if [ -f .jj/repo ]; then
		root=$(cd .jj && cd "$(cat repo)/../.." && pwd) || return
	fi
	tmp=$(mktemp -d) || return
	trap 'rm -rf "$tmp"' EXIT
	jj file show -r main root:scripts/preview.js >"$tmp/preview.js" &&
		node "$tmp/preview.js" commit "$root"
)
update_preview || echo "merge: landed, but the docs preview's copy of main was not updated" >&2
