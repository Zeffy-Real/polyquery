#!/bin/bash
CHROME="$LOCALAPPDATA/Google/Chrome/Application/chrome.exe"
OUT="D:/ClaudeProjects/mid-level-claude-projects/polyquery/screenshots"
BASE="http://localhost:3000"

rm -f "$OUT"/*.png "$OUT"/*.html

CHROME_FLAGS="--headless --disable-gpu --no-sandbox --window-size=1440,900 --virtual-time-budget=5000"

echo "=== Developer Pages ==="
"$CHROME" $CHROME_FLAGS --screenshot="$OUT/01-developer-home.png"        "$BASE/developer"
echo "  [OK] 01-developer-home.png"

"$CHROME" $CHROME_FLAGS --screenshot="$OUT/02-developer-docs.png"       "$BASE/developer/docs"
echo "  [OK] 02-developer-docs.png"

"$CHROME" $CHROME_FLAGS --screenshot="$OUT/03-developer-playground.png" "$BASE/developer/playground"
echo "  [OK] 03-developer-playground.png"

"$CHROME" $CHROME_FLAGS --screenshot="$OUT/04-developer-keys.png"       "$BASE/developer/keys"
echo "  [OK] 04-developer-keys.png"

"$CHROME" $CHROME_FLAGS --screenshot="$OUT/05-developer-stats.png"      "$BASE/developer/stats"
echo "  [OK] 05-developer-stats.png"

echo "=== Admin Pages ==="
# Admin login - no auth needed
"$CHROME" $CHROME_FLAGS --screenshot="$OUT/06-admin-login.png"          "$BASE/admin/login"
echo "  [OK] 06-admin-login.png"

# Admin dashboard & workspaces - use auth-setup helper
"$CHROME" $CHROME_FLAGS --screenshot="$OUT/07-admin-dashboard.png"      "$BASE/auth-setup.html?redirect=/admin/dashboard"
echo "  [OK] 07-admin-dashboard.png"

"$CHROME" $CHROME_FLAGS --screenshot="$OUT/08-admin-workspaces.png"     "$BASE/auth-setup.html?redirect=/admin/workspaces"
echo "  [OK] 08-admin-workspaces.png"

echo ""
echo "=== Results ==="
ls -la "$OUT"/*.png 2>/dev/null | while read line; do
  size=$(echo "$line" | awk '{print $5}')
  name=$(echo "$line" | awk '{print $NF}')
  echo "  $name ($size bytes)"
done