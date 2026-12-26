#!/bin/sh
# Starts the server in its container without root rights, so a flaw in the app does not hand over
# the whole container. Run by nixpacks.toml; locally, `npm run start` is enough.
#
# The container still starts as root: files on the data volume may belong to root (every version
# before this one ran as root), and must change hands before the server can write to them.
set -eu

[ "$(id -u)" = 0 ] || exec npm run start

user=10001 # Nobody's account, on the host either.
for dir in "${PARCELPLANNER_DATA_DIR:-/app/.data}" "${PARCELPLANNER_LINK_DIR:-}" \
  "${PARCELPLANNER_SUGGESTION_DIR:-}" "${PARCELPLANNER_GALLERY_DIR:-}"; do
  [ -n "$dir" ] || continue
  # -h: a link left on the volume must not give away the file it points to.
  # Not fatal: during a deploy the previous container still writes here, and a file it renames
  # meanwhile makes chown fail. A site that starts with one file to fix beats one that stays down.
  { mkdir -p "$dir" && chown -Rh "$user:$user" "$dir"; } \
    || echo "start-container: could not hand over everything in $dir" >&2
done

# root's home is closed to anyone else, and npm wants one to write its logs.
exec setpriv --reuid="$user" --regid="$user" --clear-groups --no-new-privs env HOME=/tmp npm run start
