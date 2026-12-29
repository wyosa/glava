# shellcheck shell=bash
# Sourced by the checks that look at the commits under test.

# Prints COMMIT_BASE when it names a commit of the repository: a run by hand and a new branch have none.
known_base() {
   local base="${COMMIT_BASE:-}"
   [[ -n "$base" && ! "$base" =~ ^0+$ ]] && git cat-file -e "${base}^{commit}" 2>/dev/null && echo "$base"
}
