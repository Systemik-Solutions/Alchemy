#!/bin/zsh
# Serve only the built kiosk on this Mac. Finder starts this in Terminal.
set -e
cd "${0:A:h}/dist"
if [[ ! -f index.html ]]; then
  echo "The Alchemy build is missing. Run npm run build in the project folder first."
  exit 1
fi
if curl -fs --max-time 2 http://127.0.0.1:4174/ | cmp -s - index.html; then
  exec open http://127.0.0.1:4174/
fi

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
exec python3 - <<'PY'
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import subprocess

url = "http://127.0.0.1:4174/"
try:
    server = ThreadingHTTPServer(("127.0.0.1", 4174), SimpleHTTPRequestHandler)
except OSError as error:
    raise SystemExit(f"Could not start the Alchemy preview. {error}")

with server:
    print(f"Alchemy is available at {url}")
    print("Keep this window open while viewing. Press Control-C to stop.")
    subprocess.run(["/usr/bin/open", url])
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
PY
