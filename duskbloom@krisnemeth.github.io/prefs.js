// Duskbloom's Settings window: the wallpaper, the animation, and your own
// palettes (the Mac app's Custom Colours window).

import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gtk from 'gi://Gtk';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {
    FRAME_RATES, PATTERN_MODES, PRESETS, SPEEDS, STYLES,
    parseCustom, resolvePreset, rgbToHex,
} from './presets.js';

const MAX_CUSTOM = 20;

export default class DuskbloomPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        window.set_default_size(560, 720);
        window._settings = settings; // keeps it alive as long as the window

        const page = new Adw.PreferencesPage({title: 'Duskbloom', icon_name: 'preferences-desktop-wallpaper-symbolic'});
        window.add(page);

        // Wallpaper
        const look = new Adw.PreferencesGroup({title: 'Wallpaper'});
        page.add(look);
        look.add(choiceRow('Style', STYLES.map(s => [s.title, s.id]),
            () => settings.get_string('style'), id => settings.set_string('style', id), settings, 'style'));

        const paletteRow = new Adw.ComboRow({title: 'Palette'});
        let paletteIds = [];
        let updatingPalettes = false;
        const fillPalettes = () => {
            updatingPalettes = true;
            const all = [...PRESETS, ...parseCustom(settings.get_string('custom-palettes'))];
            paletteIds = all.map(p => p.id);
            paletteRow.model = Gtk.StringList.new(all.map(p => p.name));
            const current = resolvePreset(settings.get_string('preset'), all).id;
            paletteRow.selected = Math.max(0, paletteIds.indexOf(current));
            updatingPalettes = false;
        };
        fillPalettes();
        paletteRow.connect('notify::selected', () => {
            if (!updatingPalettes && paletteIds[paletteRow.selected])
                settings.set_string('preset', paletteIds[paletteRow.selected]);
        });
        settings.connect('changed::preset', fillPalettes);
        look.add(paletteRow);

        look.add(choiceRow('Displays', PATTERN_MODES.map(m => [m.title, m.id]),
            () => settings.get_string('pattern-mode'), id => settings.set_string('pattern-mode', id),
            settings, 'pattern-mode'));

        // Animation
        const motion = new Adw.PreferencesGroup({title: 'Animation'});
        page.add(motion);
        motion.add(choiceRow('Speed', SPEEDS.map(s => [s.title, s.value]),
            () => settings.get_double('speed'), v => settings.set_double('speed', v), settings, 'speed'));
        motion.add(choiceRow('Frame Rate', FRAME_RATES.map(f => [`${f} fps`, f]),
            () => settings.get_int('fps'), v => settings.set_int('fps', v), settings, 'fps',
            'Higher is smoother and uses more of the graphics card.'));
        const paused = new Adw.SwitchRow({title: 'Pause Animation'});
        settings.bind('paused', paused, 'active', 0);
        motion.add(paused);
        const battery = new Adw.SwitchRow({
            title: 'Pause on Battery Power',
            subtitle: 'Duskbloom also stops by itself while windows cover the whole screen.',
        });
        settings.bind('pause-on-battery', battery, 'active', 0);
        motion.add(battery);

        // Custom palettes
        const customGroup = new Adw.PreferencesGroup({
            title: 'Custom Palettes',
            description: 'Each palette is three colours: the light end, a mid-tone and the dark end. ' +
                'They work with every style.',
        });
        page.add(customGroup);
        const add = new Gtk.Button({
            icon_name: 'list-add-symbolic',
            tooltip_text: 'Add Palette',
            valign: Gtk.Align.CENTER,
            css_classes: ['flat'],
        });
        customGroup.set_header_suffix(add);

        let rows = [];
        let saving = false;
        const save = list => {
            saving = true;
            settings.set_string('custom-palettes', JSON.stringify(list));
            saving = false;
            fillPalettes();
        };
        const current = () => parseCustom(settings.get_string('custom-palettes'));

        const build = () => {
            for (const row of rows)
                customGroup.remove(row);
            rows = [];
            const list = current();
            add.sensitive = list.length < MAX_CUSTOM;
            if (!list.length) {
                const empty = new Adw.ActionRow({title: 'No custom palettes yet', subtitle: 'Add one with the + button.'});
                empty.add_css_class('dim-label');
                rows.push(empty);
                customGroup.add(empty);
            }
            for (const palette of list) {
                const row = paletteEditor(palette, {
                    change: changed => save(current().map(p => p.id === changed.id ? changed : p)),
                    remove: () => {
                        const rest = current().filter(p => p.id !== palette.id);
                        // Removing the palette on screen falls back to the default.
                        if (settings.get_string('preset') === palette.id)
                            settings.reset('preset');
                        save(rest);
                        build();
                    },
                    use: () => settings.set_string('preset', palette.id),
                });
                rows.push(row);
                customGroup.add(row);
            }
        };
        add.connect('clicked', () => {
            const list = current();
            // A new palette starts from the one on screen, as on the Mac.
            const base = resolvePreset(settings.get_string('preset'), list);
            const palette = {id: `custom-${Date.now()}`, name: `My Palette ${list.length + 1}`, colors: [...base.colors]};
            save([...list, palette]);
            settings.set_string('preset', palette.id);
            build();
        });
        settings.connect('changed::custom-palettes', () => {
            if (!saving) {
                build();
                fillPalettes();
            }
        });
        build();
    }
}

/** A drop-down row bound to a setting. */
function choiceRow(title, options, get, set, settings, key, subtitle) {
    const row = new Adw.ComboRow({title, subtitle: subtitle ?? '', model: Gtk.StringList.new(options.map(o => o[0]))});
    let updating = false;
    const sync = () => {
        updating = true;
        row.selected = Math.max(0, options.findIndex(o => o[1] === get()));
        updating = false;
    };
    sync();
    row.connect('notify::selected', () => {
        if (!updating && options[row.selected])
            set(options[row.selected][1]);
    });
    settings.connect(`changed::${key}`, sync);
    return row;
}

/** One custom palette: its name, its three colours, Use and Remove. */
function paletteEditor(palette, {change, remove, use}) {
    const row = new Adw.EntryRow({title: 'Name', text: palette.name});
    let edited = {...palette, colors: [...palette.colors]};

    row.connect('changed', () => {
        const name = row.text.trim();
        if (name && name !== edited.name) {
            edited = {...edited, name};
            change(edited);
        }
    });

    const labels = ['Light', 'Mid-tone', 'Dark'];
    edited.colors.forEach((hex, i) => {
        const rgba = new Gdk.RGBA();
        rgba.parse(hex);
        const button = new Gtk.ColorDialogButton({
            dialog: new Gtk.ColorDialog({title: `${labels[i]} colour`, with_alpha: false}),
            rgba,
            valign: Gtk.Align.CENTER,
            tooltip_text: labels[i],
        });
        button.connect('notify::rgba', () => {
            const c = button.rgba;
            const colors = [...edited.colors];
            colors[i] = rgbToHex([c.red, c.green, c.blue]);
            edited = {...edited, colors};
            change(edited);
        });
        row.add_suffix(button);
    });

    const show = new Gtk.Button({
        icon_name: 'object-select-symbolic',
        tooltip_text: 'Use This Palette',
        valign: Gtk.Align.CENTER,
        css_classes: ['flat'],
    });
    show.connect('clicked', use);
    row.add_suffix(show);

    const del = new Gtk.Button({
        icon_name: 'user-trash-symbolic',
        tooltip_text: 'Remove Palette',
        valign: Gtk.Align.CENTER,
        css_classes: ['flat'],
    });
    del.connect('clicked', remove);
    row.add_suffix(del);
    return row;
}
