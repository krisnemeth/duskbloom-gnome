// Duskbloom's menu in the top bar, the counterpart of the Mac app's menu-bar
// menu. It's rebuilt each time it opens, so it always shows the current
// settings, including palettes added in Settings.

import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import St from 'gi://St';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import {FRAME_RATES, PATTERN_MODES, PRESETS, SPEEDS, STYLES, parseCustom, resolvePreset} from './presets.js';

export const Indicator = GObject.registerClass(
class DuskbloomIndicator extends PanelMenu.Button {
    _init(extension, wallpaper, updater) {
        super._init(0.5, 'Duskbloom');
        this._extension = extension;
        this._settings = extension.getSettings();
        this._wallpaper = wallpaper;
        this._updater = updater;

        this.add_child(new St.Icon({
            gicon: Gio.icon_new_for_string(extension.dir.get_child('icons').get_child('duskbloom-symbolic.svg').get_path()),
            style_class: 'system-status-icon',
        }));

        this.menu.connect('open-state-changed', (_menu, open) => {
            if (open)
                this._build();
        });
        this._build();
    }

    _build() {
        const settings = this._settings;
        this.menu.removeAll();

        // A new version, when there is one, comes first, with a badge.
        this._updateItem = null;
        if (this._updater.label) {
            const item = new PopupMenu.PopupMenuItem('');
            item.label.x_expand = true;
            item.add_child(new St.Label({text: '1', style_class: 'duskbloom-badge', y_align: Clutter.ActorAlign.CENTER}));
            item.connect('activate', () => this._updater.action?.());
            this._updateItem = item;
            this.showUpdate();
            this.menu.addMenuItem(item);
            this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        }

        const custom = parseCustom(settings.get_string('custom-palettes'));
        const current = resolvePreset(settings.get_string('preset'), custom).id;

        this._choices('Style', STYLES.map(s => [s.title, s.id]), settings.get_string('style'),
            id => settings.set_string('style', id));

        const palette = new PopupMenu.PopupSubMenuMenuItem('Palette');
        for (const preset of [...PRESETS, ...custom])
            palette.menu.addMenuItem(this._paletteItem(preset, preset.id === current));
        palette.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        palette.menu.addAction(custom.length ? 'Edit Custom Palettes…' : 'Add a Custom Palette…',
            () => this._extension.openPreferences());
        this.menu.addMenuItem(palette);

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        const reason = this._wallpaper.pauseReason;
        if (reason) {
            const item = new PopupMenu.PopupMenuItem(reason, {reactive: false});
            item.label.add_style_class_name('duskbloom-dim');
            this.menu.addMenuItem(item);
        }
        const paused = settings.get_boolean('paused');
        this.menu.addAction(paused ? 'Resume Animation' : 'Pause Animation',
            () => settings.set_boolean('paused', !paused));

        this._choices('Speed', SPEEDS.map(s => [s.title, s.value]), settings.get_double('speed'),
            value => settings.set_double('speed', value));
        this._choices('Frame Rate', FRAME_RATES.map(f => [`${f} fps`, f]), settings.get_int('fps'),
            value => settings.set_int('fps', value));
        this._choices('Displays', PATTERN_MODES.map(m => [m.title, m.id]), settings.get_string('pattern-mode'),
            id => settings.set_string('pattern-mode', id));

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        const battery = new PopupMenu.PopupSwitchMenuItem('Pause on Battery Power',
            settings.get_boolean('pause-on-battery'));
        battery.connect('toggled', (_item, state) => settings.set_boolean('pause-on-battery', state));
        this.menu.addMenuItem(battery);
        this.menu.addAction('Settings…', () => this._extension.openPreferences());
    }

    /** Brings the update line up to date, so it follows a download while
     * the menu is open. */
    showUpdate() {
        const item = this._updateItem;
        if (!item)
            return;
        item.label.text = this._updater.label ?? '';
        item.setSensitive(this._updater.action !== null);
    }

    /** A submenu with one checkable row per option. */
    _choices(title, options, current, select) {
        const submenu = new PopupMenu.PopupSubMenuMenuItem(title);
        for (const [label, value] of options) {
            const item = new PopupMenu.PopupMenuItem(label);
            item.setOrnament(value === current ? PopupMenu.Ornament.CHECK : PopupMenu.Ornament.NONE);
            item.connect('activate', () => select(value));
            submenu.menu.addMenuItem(item);
        }
        this.menu.addMenuItem(submenu);
    }

    /** A palette row, with a swatch of its three colours. */
    _paletteItem(preset, selected) {
        const item = new PopupMenu.PopupMenuItem(preset.name);
        item.setOrnament(selected ? PopupMenu.Ornament.CHECK : PopupMenu.Ornament.NONE);
        item.label.x_expand = true;
        // Dark to light, as on the Mac. St doesn't clip children to a
        // rounded parent, so the end pieces round their own corners.
        const swatch = new St.BoxLayout({style_class: 'duskbloom-swatch'});
        const corners = ['4px 0 0 4px', '0', '0 4px 4px 0'];
        [...preset.colors].reverse().forEach((color, i) => swatch.add_child(new St.Widget({
            style: `background-color: ${color}; border-radius: ${corners[i]};`,
            x_expand: true,
        })));
        item.add_child(swatch);
        item.connect('activate', () => this._settings.set_string('preset', preset.id));
        return item;
    }

    destroy() {
        this._updateItem = null;
        this._updater = null;
        this._settings = null;
        super.destroy();
    }
});
