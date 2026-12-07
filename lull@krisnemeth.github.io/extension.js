// Lull for GNOME: animated wallpapers, from Lull for macOS.
// https://github.com/krisnemeth/lull

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {Indicator} from './indicator.js';
import {Wallpaper} from './wallpaper.js';

export default class LullExtension extends Extension {
    enable() {
        this._wallpaper = new Wallpaper(this.dir, this.getSettings());
        this._indicator = new Indicator(this, this._wallpaper);
        Main.panel.addToStatusArea(this.uuid, this._indicator);
    }

    disable() {
        this._indicator?.destroy();
        this._indicator = null;
        this._wallpaper?.destroy();
        this._wallpaper = null;
    }
}
