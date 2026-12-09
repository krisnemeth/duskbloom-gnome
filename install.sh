#!/usr/bin/env bash
# Installs Duskbloom for GNOME for the current user. Run it on the Linux machine,
# from this folder: ./install.sh
set -euo pipefail

UUID="duskbloom@krisnemeth.github.io"
cd "$(dirname "$0")"

if ! command -v gnome-extensions >/dev/null; then
    echo "gnome-extensions wasn't found. Duskbloom needs GNOME 45 or later (Ubuntu 24.04+, Debian 13+)." >&2
    exit 1
fi

version=$(gnome-shell --version 2>/dev/null | grep -oE '[0-9]+' | head -1 || true)
if [[ -n "$version" && "$version" -lt 45 ]]; then
    echo "This is GNOME $version. Duskbloom needs GNOME 45 or later (Ubuntu 24.04+, Debian 13+)." >&2
    exit 1
fi

# Packs the extension (compiling its settings schema) and installs the pack.
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
gnome-extensions pack "$UUID" --force --out-dir="$out" \
    --extra-source=engine.js --extra-source=effects.js --extra-source=indicator.js \
    --extra-source=presets.js --extra-source=wallpaper.js --extra-source=updater.js \
    --extra-source=release.js --extra-source=shaders --extra-source=icons
gnome-extensions install --force "$out/$UUID.shell-extension.zip"

# Duskbloom was called Lull until 1.3.0: bring Lull's settings over, then remove it.
LULL="lull@krisnemeth.github.io"
if gnome-extensions info "$LULL" >/dev/null 2>&1; then
    if command -v dconf >/dev/null && [[ -z "$(dconf dump /org/gnome/shell/extensions/duskbloom/)" ]]; then
        dconf dump /org/gnome/shell/extensions/lull/ | dconf load /org/gnome/shell/extensions/duskbloom/
    fi
    gnome-extensions uninstall "$LULL" || true
    echo "Lull is now Duskbloom: Lull's settings came over and Lull was removed."
fi

if gnome-extensions enable "$UUID" 2>/dev/null; then
    echo "Duskbloom is installed and on. Look for its icon in the top bar."
else
    # GNOME only picks up a new extension when you sign in.
    echo "Duskbloom is installed. Log out and back in, then run:"
    echo "  gnome-extensions enable $UUID"
fi
