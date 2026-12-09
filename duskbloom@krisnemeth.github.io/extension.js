// Duskbloom for GNOME: animated wallpapers, from Duskbloom for macOS.
// https://github.com/krisnemeth/duskbloom-gnome

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {Indicator} from './indicator.js';
import {Updater} from './updater.js';
import {Wallpaper} from './wallpaper.js';

export default class DuskbloomExtension extends Extension {
    enable() {
        this._wallpaper = new Wallpaper(this.dir, this.getSettings());
        this._updater = new Updater(this, () => this._indicator?.showUpdate());
        this._indicator = new Indicator(this, this._wallpaper, this._updater);
        Main.panel.addToStatusArea(this.uuid, this._indicator);
    }

    disable() {
        this._updater?.destroy();
        this._updater = null;
        this._indicator?.destroy();
        this._indicator = null;
        this._wallpaper?.destroy();
        this._wallpaper = null;
    }
}
