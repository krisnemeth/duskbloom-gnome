// Keeps Duskbloom up to date from its GitHub releases. It looks for a newer
// release soon after Duskbloom starts and every few hours after; the menu then
// offers it. Choosing it downloads the release's zip and installs it with
// gnome-extensions. GNOME only loads new extension code when you sign in,
// so the last step is "Log Out to Update".

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Soup from 'gi://Soup?version=3.0';

import {RELEASES_API, isNewer, parseRelease} from './release.js';

Gio._promisify(Soup.Session.prototype, 'send_and_read_async');
Gio._promisify(Soup.Session.prototype, 'send_async');
Gio._promisify(Gio.InputStream.prototype, 'read_bytes_async');
Gio._promisify(Gio.Subprocess.prototype, 'wait_check_async');

const FIRST_CHECK = 10; // seconds after Duskbloom starts
const CHECK_EVERY = 6 * 60 * 60;

export class Updater {
    /** `onChange` is called whenever `state` changes. */
    constructor(extension, onChange) {
        this._uuid = extension.uuid;
        this._running = extension.metadata['version-name'] ?? '0';
        this._onChange = onChange;
        this._session = new Soup.Session({user_agent: 'Duskbloom-for-GNOME', timeout: 60});
        this._cancellable = new Gio.Cancellable();
        /** {kind: 'idle' | 'available' | 'downloading' | 'failed' | 'ready', version, zip, percent} */
        this.state = {kind: 'idle'};

        this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, FIRST_CHECK, () => {
            this.check();
            this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, CHECK_EVERY, () => {
                this.check();
                return GLib.SOURCE_CONTINUE;
            });
            return GLib.SOURCE_REMOVE;
        });
    }

    _set(state) {
        this.state = state;
        this._onChange?.();
    }

    /** Where gnome-extensions installs Duskbloom for this user. */
    get _installDir() {
        return GLib.build_filenamev([GLib.get_user_data_dir(), 'gnome-shell', 'extensions', this._uuid]);
    }

    /** The version installed on disk, which runs from the next sign-in. */
    _installedVersion() {
        try {
            const [, bytes] = GLib.file_get_contents(GLib.build_filenamev([this._installDir, 'metadata.json']));
            return JSON.parse(new TextDecoder().decode(bytes))['version-name'] ?? null;
        } catch {
            return null;
        }
    }

    async check() {
        if (!['idle', 'available', 'failed'].includes(this.state.kind))
            return; // already on its way
        let release;
        try {
            const message = Soup.Message.new('GET', RELEASES_API);
            message.request_headers.append('Accept', 'application/vnd.github+json');
            const bytes = await this._session.send_and_read_async(message, GLib.PRIORITY_DEFAULT, this._cancellable);
            if (message.status_code !== Soup.Status.OK) {
                console.warn(`Duskbloom: checking for updates returned ${message.status_code}`);
                return;
            }
            release = parseRelease(new TextDecoder().decode(bytes.get_data()));
        } catch (e) {
            if (!e.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                console.warn(`Duskbloom: couldn't check for updates: ${e.message}`);
            return;
        }
        if (!release || !isNewer(release.version, this._running))
            return;
        // Installed already, for instance before the screen was locked,
        // which turns extensions off and on again: just log out.
        if (this._installedVersion() === release.version) {
            this._set({kind: 'ready', version: release.version});
            return;
        }
        if (this.state.kind !== 'idle' && this.state.version === release.version)
            return;
        this._set({kind: 'available', ...release});
    }

    /** Downloads the release and installs it, for the next sign-in. */
    async download() {
        if (!['available', 'failed'].includes(this.state.kind))
            return;
        const {version, zip} = this.state;
        this._set({kind: 'downloading', version, zip, percent: 0});
        try {
            const path = await this._fetch(zip, percent => {
                if (this.state.kind === 'downloading' && percent > this.state.percent)
                    this._set({...this.state, percent});
            });
            await this._run(['gnome-extensions', 'install', '--force', path]);
            // Compiled here too, in case this GNOME's install doesn't.
            await this._run(['glib-compile-schemas', GLib.build_filenamev([this._installDir, 'schemas'])])
                .catch(() => {});
            Gio.File.new_for_path(path).delete(null);
            if (this._installedVersion() !== version)
                throw new Error(`installed version isn't ${version}`);
            this._set({kind: 'ready', version});
        } catch (e) {
            if (e.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                return;
            console.warn(`Duskbloom: update failed: ${e.message}`);
            this._set({kind: 'failed', version, zip});
        }
    }

    /** Saves `url` in Duskbloom's cache folder, reporting whole percents. */
    async _fetch(url, progress) {
        const folder = GLib.build_filenamev([GLib.get_user_cache_dir(), 'duskbloom-gnome']);
        GLib.mkdir_with_parents(folder, 0o755);
        const path = GLib.build_filenamev([folder, 'update.zip']);

        const message = Soup.Message.new('GET', url);
        const input = await this._session.send_async(message, GLib.PRIORITY_DEFAULT, this._cancellable);
        if (message.status_code !== Soup.Status.OK)
            throw new Error(`download returned ${message.status_code}`);
        const total = message.response_headers.get_content_length();
        const output = Gio.File.new_for_path(path).replace(null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, null);
        let received = 0;
        try {
            for (;;) {
                const chunk = await input.read_bytes_async(64 * 1024, GLib.PRIORITY_DEFAULT, this._cancellable);
                const size = chunk.get_size();
                if (size === 0)
                    break;
                output.write_bytes(chunk, null);
                received += size;
                if (total > 0)
                    progress(Math.floor(received / total * 100));
            }
        } finally {
            output.close(null);
            input.close(null);
        }
        return path;
    }

    async _run(argv) {
        const process = Gio.Subprocess.new(argv,
            Gio.SubprocessFlags.STDOUT_SILENCE | Gio.SubprocessFlags.STDERR_SILENCE);
        await process.wait_check_async(this._cancellable);
    }

    /** GNOME's own log-out dialog, so the user can still cancel. */
    logOut() {
        Gio.DBus.session.call('org.gnome.SessionManager', '/org/gnome/SessionManager',
            'org.gnome.SessionManager', 'Logout', new GLib.Variant('(u)', [0]),
            null, Gio.DBusCallFlags.NONE, -1, null, null);
    }

    /** The menu line for the current state, or null when there's none. */
    get label() {
        switch (this.state.kind) {
        case 'available': return `Update to Duskbloom ${this.state.version}`;
        case 'downloading': return `Downloading Update… ${this.state.percent}%`;
        case 'failed': return 'Download Failed: Try Again';
        case 'ready': return 'Log Out to Update';
        default: return null;
        }
    }

    /** What clicking the menu line does; null while it's busy. */
    get action() {
        switch (this.state.kind) {
        case 'available':
        case 'failed':
            return () => this.download();
        case 'ready':
            return () => this.logOut();
        default:
            return null;
        }
    }

    destroy() {
        this._cancellable.cancel();
        if (this._timer)
            GLib.source_remove(this._timer);
        this._timer = null;
        this._session.abort();
        this._onChange = null;
    }
}
