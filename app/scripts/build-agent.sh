#!/bin/sh
# Builds the local agent sidecar (agentd, from raven-agents-pro) into app/src-tauri/binaries, where tauri looks
# for bundle.externalBin; tauri refuses to compile without it.
#
#   RAVEN_AGENTS_PRO_DIR  the raven-agents-pro checkout, a sibling of this repository by default
#   TRIPLE                the rust target triple to build for, the host by default
#
# Needs go and task (https://taskfile.dev). Without the raven-agents-pro checkout, an already built sidecar is
# kept, so the ui can still be worked on.
set -eu

root=$(cd "$(dirname "$0")/../.." && pwd)
pro_dir=${RAVEN_AGENTS_PRO_DIR:-$root/../raven-agents-pro}
binaries="$root/app/src-tauri/binaries"

if [ ! -f "$pro_dir/Taskfile.yml" ]; then
  if ls "$binaries"/raven-agent-* >/dev/null 2>&1; then
    echo "raven-agents-pro not found at $pro_dir: keeping the sidecar already built in $binaries" >&2
    exit 0
  fi
  echo "raven-agents-pro not found at $pro_dir: clone it there or set RAVEN_AGENTS_PRO_DIR" >&2
  exit 1
fi

task -d "$pro_dir" build:agentd BINARIES_DIR="$binaries" TRIPLE="${TRIPLE:-}"
