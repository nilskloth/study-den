#!/bin/sh
# Deploy the v2 app to Strato over SFTP.
#   tools/deploy.sh <remote-dir>              e.g. study-den  or  study-den-staging
#   tools/deploy.sh <remote-dir> --rollback   put the previous deploy back (from its git tag)
#   tools/deploy.sh study-den-staging         a test copy at 6oclock.net/study-den-staging/ — try a release there first
# Before uploading it runs tools/test-all.sh (SKIP_TESTS=1 to skip — only for a rollback);
# afterwards it tags the commit deploy/<remote-dir>/<time> and checks the live site.
# Credentials: LFTP_PASSWORD env var if set, else ~/.netrc — never stored in this script.
# Uploads only the deploy set; api/config.php is included when present locally.
set -e
cd "$(dirname "$0")/.."

DEST="${1:?usage: tools/deploy.sh <remote-dir> [--rollback]}"
HOST=5186167.ssh.w1.strato.hosting
USER=stu698771234
SITE="https://6oclock.net/$DEST"

ATTEMPT=".git/deploy-attempt-$DEST"   # the commit of the last upload that started (a failed one leaves it here)

if [ "$2" = "--rollback" ]; then
  # Tags are never deleted: the newest deploy/<dest>/* tag is what is live (a rollback adds one too).
  NEWEST="$(git tag -l "deploy/$DEST/*" | sort | tail -1)"
  [ -n "$NEWEST" ] || { echo "No deploy of $DEST tagged yet."; exit 1; }
  LIVE="$(git rev-list -n1 "$NEWEST")"
  if [ -f "$ATTEMPT" ] && [ "$(cat "$ATTEMPT")" != "$LIVE" ]; then
    TARGET="$NEWEST"                   # the last upload failed part-way: put the last good one back
  else
    TARGET=""
    for t in $(git tag -l "deploy/$DEST/*" | sort -r); do
      [ "$(git rev-list -n1 "$t")" != "$LIVE" ] && { TARGET="$t"; break; }
    done
    [ -n "$TARGET" ] || { echo "No earlier deploy of $DEST to go back to."; exit 1; }
  fi
  echo "Rolling $DEST back to $TARGET ($(git rev-list -n1 --abbrev-commit "$TARGET"))"
  WT="$(mktemp -d -t studyden-rollback)"
  git worktree add -q --detach "$WT" "$TARGET"
  [ -f api/config.php ] && cp api/config.php "$WT/api/config.php"
  ( cd "$WT" && SKIP_TESTS=1 NO_TAG=1 sh tools/deploy.sh "$DEST" ) || { git worktree remove --force "$WT"; exit 1; }
  git worktree remove --force "$WT"
  RB="deploy/$DEST/$(date +%Y%m%d-%H%M%S)-rollback"
  git tag "$RB" "$TARGET" && git push -q origin "$RB" 2>/dev/null || true
  git rev-list -n1 "$TARGET" > "$ATTEMPT"
  echo "Rolled back. Live is now $TARGET (tagged $RB)."
  exit 0
fi

if [ "$SKIP_TESTS" != "1" ]; then
  echo "Running every check first (tools/test-all.sh)…"
  tools/test-all.sh || { echo "Not deployed: a check failed."; exit 1; }
fi
[ -n "$(git status --porcelain -- js css api data index.html 2>/dev/null)" ] && echo "Note: uncommitted changes are being deployed — the deploy tag won't contain them."

# Versioned index.html: every module URL gets ?v=<commit>-<time> (see tools/build-index.mjs)
VERSION="$(git rev-parse --short HEAD 2>/dev/null || echo dev)-$(date +%s)"
INDEX_TMP="$(mktemp -t index).html"
# a folder with "staging" in its name is a test copy (banner, noindex, its own browser storage)
case "$DEST" in *staging*) MODE=staging ;; *) MODE= ;; esac
node tools/build-index.mjs "$VERSION" "$INDEX_TMP" $MODE

CONFIG_PUT=""
[ -f api/config.php ] && CONFIG_PUT="put api/config.php -o $DEST/api/config.php"

if [ -n "$LFTP_PASSWORD" ]; then
  CONNECT="--env-password -u $USER sftp://$HOST"
else
  CONNECT="sftp://$USER@$HOST"   # password looked up in ~/.netrc
fi

[ "$NO_TAG" != "1" ] && git rev-parse HEAD > "$ATTEMPT"
lftp $CONNECT <<EOF
set sftp:auto-confirm yes
set cmd:fail-exit yes
mkdir -p -f $DEST/css $DEST/data/content $DEST/api/state
put $INDEX_TMP -o $DEST/index.html
put .htaccess -o $DEST/.htaccess
mput -O $DEST/css css/theme.css css/app.css css/paper.css
mirror -R --delete --exclude-glob .DS_Store js/core   $DEST/js/core
mirror -R --delete --exclude-glob .DS_Store js/render $DEST/js/render
mirror -R --delete --exclude-glob .DS_Store js/views  $DEST/js/views
mirror -R --delete --exclude-glob .DS_Store js/gen    $DEST/js/gen
mirror -R --delete --exclude-glob .DS_Store data/content $DEST/data/content
mput -O $DEST/api api/proxy.php api/prompts.php api/ratelimit.php api/vocab.php api/activity.php api/kids.php api/names.php api/track.php api/tickets.php api/ticketdb.php api/learning.php api/learningdb.php api/teach.php api/teachdb.php api/.htaccess
put api/state/.htaccess -o $DEST/api/state/.htaccess
$CONFIG_PUT
EOF
rm -f "$INDEX_TMP"
echo "Deployed to $DEST/ (v=$VERSION)"

if [ "$NO_TAG" != "1" ]; then
  TAG="deploy/$DEST/$(date +%Y%m%d-%H%M%S)"
  git tag "$TAG" && echo "Tagged $TAG (roll back with: tools/deploy.sh $DEST --rollback)"
  git push -q origin "$TAG" 2>/dev/null || true
fi

# Live checks — nothing here needs a password or changes anything
echo "Checking the live site…"
bad=0
chk() { [ "$2" = "$3" ] && echo "  ✓ $1" || { echo "  ✗ $1 (got $2, wanted $3)"; bad=1; }; }
chk "page loads"                 "$(curl -s -o /dev/null -w '%{http_code}' "$SITE/")" 200
chk "it is this version"         "$(curl -s "$SITE/" | grep -c "$VERSION" | tr -d ' ' | sed 's/^[1-9][0-9]*$/yes/')" yes
chk "app code loads"             "$(curl -s -o /dev/null -w '%{http_code}' "$SITE/js/core/app.js")" 200
chk "server state is private"    "$(curl -s -o /dev/null -w '%{http_code}' "$SITE/api/state/")" 403
chk "messages database private"  "$(curl -s -o /dev/null -w '%{http_code}' "$SITE/api/ticketdb.php")" 403
chk "teachers database private"  "$(curl -s -o /dev/null -w '%{http_code}' "$SITE/api/teachdb.php")" 403
chk "the server answers"         "$(curl -s -X POST -H "Origin: https://6oclock.net" -H 'Content-Type: application/json' -d '{"op":"join-info"}' "$SITE/api/track.php" | grep -c '"ok":true' | tr -d ' ')" 1
[ $bad -eq 0 ] && echo "Live checks passed." || echo "A LIVE CHECK FAILED — look now, or roll back: tools/deploy.sh $DEST --rollback"
