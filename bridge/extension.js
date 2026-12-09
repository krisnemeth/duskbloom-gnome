// The bridge from Lull, as Duskbloom was called until 1.3.0, to Duskbloom.
//
// Lull's updater only installs lull@krisnemeth.github.io, so each release
// also ships this: an extension with Lull's UUID and Duskbloom inside it.
// Lull's updater installs it and logs out; at the next sign-in this runs
// once. It copies Lull's settings to Duskbloom's, installs Duskbloom, turns
// it on (a new UUID, so GNOME can load it without another sign-in) and
// removes itself. `make zip` builds it, with Lull's metadata and schema.

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {ExtensionType} from 'resource:///org/gnome/shell/misc/extensionUtils.js';

const DUSKBLOOM = 'duskbloom@krisnemeth.github.io';
const DUSKBLOOM_SCHEMA = 'org.gnome.shell.extensions.duskbloom';

export default class LullBridge extends Extension {
    enable() {
        // Not from enable() itself: the move ends by turning this off.
        this._idle = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._idle = 0;
            this._move().catch(e => console.error(`Lull: couldn't move to Duskbloom: ${e.message}`));
            return GLib.SOURCE_REMOVE;
        });
    }

    disable() {
        if (this._idle)
            GLib.source_remove(this._idle);
        this._idle = 0;
    }

    async _move() {
        const target = Gio.File.new_for_path(GLib.build_filenamev(
            [GLib.get_user_data_dir(), 'gnome-shell', 'extensions', DUSKBLOOM]));

        // An installed Duskbloom is kept, with its own settings.
        if (!target.query_exists(null)) {
            copyTree(this.dir.get_child(DUSKBLOOM), target);
            try {
                this._copySettings(target);
            } catch (e) {
                console.warn(`Lull: couldn't copy settings to Duskbloom: ${e.message}`);
            }
        }

        let live = true;
        try {
            const manager = Main.extensionManager;
            if (!manager.lookup(DUSKBLOOM)) {
                const extension = manager.createExtensionObject(DUSKBLOOM, target, ExtensionType.PER_USER);
                await manager.loadExtension(extension);
            }
            if (!manager.enableExtension(DUSKBLOOM))
                throw new Error('GNOME refused to turn it on');
        } catch (e) {
            // From the next sign-in, then.
            console.warn(`Lull: Duskbloom starts at the next sign-in: ${e.message}`);
            live = false;
            const shell = new Gio.Settings({schema_id: 'org.gnome.shell'});
            const enabled = shell.get_strv('enabled-extensions');
            if (!enabled.includes(DUSKBLOOM))
                shell.set_strv('enabled-extensions', [...enabled, DUSKBLOOM]);
        }

        this._removeSelf();
        Main.notify('Lull is now Duskbloom', live
            ? 'Same wallpapers, new name. Your settings came with it.'
            : 'Same wallpapers, new name. Log out and back in to finish.');
    }

    /** Lull's settings, the ones that were changed, into Duskbloom's. */
    _copySettings(target) {
        const lull = this.getSettings();
        const source = Gio.SettingsSchemaSource.new_from_directory(
            target.get_child('schemas').get_path(), Gio.SettingsSchemaSource.get_default(), false);
        const schema = source.lookup(DUSKBLOOM_SCHEMA, false);
        if (!schema)
            throw new Error("Duskbloom's schema is missing");
        const duskbloom = new Gio.Settings({settings_schema: schema});
        for (const key of lull.settings_schema.list_keys()) {
            const value = lull.get_user_value(key);
            if (value !== null && schema.has_key(key))
                duskbloom.set_value(key, value);
        }
        Gio.Settings.sync();
    }

    /** Turns Lull off for good and deletes its folder. */
    _removeSelf() {
        const shell = new Gio.Settings({schema_id: 'org.gnome.shell'});
        shell.set_strv('enabled-extensions', shell.get_strv('enabled-extensions').filter(u => u !== this.uuid));
        try {
            deleteTree(this.dir);
        } catch (e) {
            console.warn(`Lull: couldn't remove ${this.dir.get_path()}: ${e.message}`);
        }
    }
}

function copyTree(from, to) {
    if (from.query_file_type(Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, null) !== Gio.FileType.DIRECTORY) {
        from.copy(to, Gio.FileCopyFlags.OVERWRITE, null, null);
        return;
    }
    to.make_directory_with_parents(null);
    const children = from.enumerate_children('standard::name', Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, null);
    for (let info; (info = children.next_file(null));)
        copyTree(from.get_child(info.get_name()), to.get_child(info.get_name()));
    children.close(null);
}

function deleteTree(file) {
    if (file.query_file_type(Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, null) === Gio.FileType.DIRECTORY) {
        const children = file.enumerate_children('standard::name', Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, null);
        for (let info; (info = children.next_file(null));)
            deleteTree(file.get_child(info.get_name()));
        children.close(null);
    }
    file.delete(null);
}
