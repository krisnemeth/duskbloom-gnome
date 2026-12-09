# Duskbloom for GNOME

Duskbloom's animated wallpapers on Linux, as a GNOME Shell extension. Duskbloom was called Lull until 1.3.0. It has the same seven styles as [Duskbloom for macOS](https://github.com/krisnemeth/duskbloom) (Grainient, Clean, Aurora, Soft Aurora, Orb, Blinds and B-Wall), the same palettes, and your own colours. Each one is drawn live on the graphics card behind your desktop, in the Activities overview and in its workspace thumbnails.

**Runs on:** GNOME 45 to 50. That covers Ubuntu 24.04 LTS and later, Debian 13 and later, Fedora 39 and later, and other distributions with a recent GNOME. Wayland and X11 both work.

## Install

On the Linux machine:

```sh
git clone https://github.com/krisnemeth/duskbloom-gnome.git
cd duskbloom-gnome
./install.sh
```

GNOME only picks up a new extension at sign-in, so on a first install, log out and back in, then run:

```sh
gnome-extensions enable duskbloom@krisnemeth.github.io
```

Duskbloom's icon appears in the top bar. To remove Duskbloom, run `gnome-extensions uninstall duskbloom@krisnemeth.github.io`.

**Updating:** when there's a new release, it's at the top of Duskbloom's menu. Choose it to download and install it, then **Log Out to Update**: GNOME runs the new version when you sign back in. (Versions before 1.1.0 can't update themselves: run `git clone` and `./install.sh` as above once.)

**From Lull:** Lull 1.1.0 and later update to Duskbloom from the menu like any other release, then **Log Out to Update**. When you sign back in, Lull hands over to Duskbloom, with your settings, and removes itself. Installing Duskbloom with `./install.sh` does the same.

## Using it

The top-bar menu has:

- **Style** and **Palette**. Any palette works with any style.
- **Pause Animation** and **Speed** (Slow, Normal, Fast).
- **Frame Rate**: 15, 30 or 60 fps.
- **Displays**: a different pattern on each display, the same on each, or one pattern across all of them.
- **Pause on Battery Power** and **Settings…**

**Settings…** also has **Custom Palettes**. Each is three colours: the light end, a mid-tone and the dark end.

Duskbloom stops drawing a display while a window covers all of it. It stops completely while paused, or on battery power if you've asked it to.

## Differences from the Mac app

- **Not yet in this version:** text on the wallpaper, "Save Still as PNG", and a matching lock screen. GNOME's lock screen shows your normal wallpaper.
- **Its own shaders:** the seven styles have the same names and ideas as on the Mac, but they're drawn by shaders written for this version, so the patterns look different.

## Development

The extension is the `duskbloom@krisnemeth.github.io` folder:

| File | What it does |
|---|---|
| `extension.js` | Turns Duskbloom on and off |
| `wallpaper.js` | Puts Duskbloom behind the desktop and decides when it draws |
| `effects.js` | The shader effect for each style |
| `engine.js` | The clock, palette blends and per-monitor shader values |
| `presets.js` | Styles, palettes and colour maths |
| `indicator.js` | The top-bar menu |
| `updater.js` | Finds, downloads and installs new releases |
| `release.js` | Reads GitHub's release details and compares versions |
| `prefs.js` | The Settings window |
| `../bridge/extension.js` | Moves Lull, as Duskbloom was called, to Duskbloom (`make zip` packs it) |
| `shaders/` | The GLSL for each style |

`engine.js` and `presets.js` don't depend on GNOME, so you can work on them anywhere:

- **`make test`** runs the engine tests and checks every module's syntax and the settings schema.
- **`make preview`** serves `tools/preview.html`, which draws every style in the browser. It uses the extension's own shaders and engine, in WebGL 1, the strictest GLSL GNOME may run them as.
- **`make zip`** builds the package for `gnome-extensions install` and extensions.gnome.org.

**To try changes on Linux,** run `./install.sh`. Then, on Wayland, start a nested GNOME session in a window:

- GNOME 49 and later: `dbus-run-session gnome-shell --devkit`
- GNOME 45 to 48: `dbus-run-session -- gnome-shell --nested --wayland`

To read the extension's errors, run `journalctl -f -o cat /usr/bin/gnome-shell`.

## Credits

The style names and ideas follow Duskbloom for macOS, which was inspired by [React Bits](https://reactbits.dev/backgrounds) by David Haz. The shaders here are written from scratch. The hash function comes from "Hash without Sine" by Dave Hoskins, which is MIT-licensed.

## Licence

Duskbloom for GNOME is free software under the [GNU General Public License, version 2 or later](LICENSE).
