#!/bin/sh
# Every check in one go — the release gate (tools/deploy.sh runs it first).
#   tools/test-all.sh            → exit 0 only when everything passes
# Prints one line per suite; the full output of a failing suite is shown.
cd "$(dirname "$0")/.."
fail=0
run() {
  name="$1"; shift
  out="$("$@" 2>&1)"; code=$?
  if [ $code -eq 0 ]; then
    printf '  ✓ %-28s %s\n' "$name" "$(printf '%s' "$out" | tail -1 | cut -c1-60)"
  else
    printf '  ✗ %s\n' "$name"; printf '%s\n' "$out" | tail -25 | sed 's/^/      /'; fail=1
  fi
}
echo "Content and marking"
run validate2            node tools/validate2.mjs
run marking              node tools/test-marking.mjs
run vocab                node tools/test-vocab.mjs
run maths                node tools/test-maths.mjs
run algebra              node tools/test-algebra.mjs
run geography            node tools/test-geog.mjs
run computing            node tools/test-computing.mjs
run science              node tools/test-science.mjs
run rs                   node tools/test-science.mjs --bank rs
run history              node tools/test-science.mjs --bank history
run english              node tools/test-science.mjs --bank english
run citizenship          node tools/test-science.mjs --bank citizenship
run booklet              node tools/test-booklet.mjs
echo "Accounts, points, messages"
run names                node tools/test-names.mjs
run points               node tools/test-points.mjs
run overrule             node tools/test-overrule.mjs
run child-lock           node tools/test-childlock.mjs
run years                node tools/test-years.mjs
run criteria             node tools/test-criteria.mjs
run tickets              php tools/test-tickets.php
echo "Learning model"
run learning-rules       node tools/test-learning.mjs
run learning-events      node tools/test-learning-events.mjs
run learning-rebuild     node tools/test-learning-rebuild.mjs
run objectives           node tools/check-objectives.mjs
run learning-server      php tools/test-learning.php
echo "Code"
for f in api/*.php; do php -l "$f" >/dev/null 2>&1 || { echo "  ✗ php syntax: $f"; fail=1; }; done
for f in $(find js -name '*.js'); do node --check "$f" 2>/dev/null || { echo "  ✗ js syntax: $f"; fail=1; }; done
echo "  ✓ php + js syntax"
[ $fail -eq 0 ] && echo "All checks passed." || echo "SOME CHECKS FAILED."
exit $fail
