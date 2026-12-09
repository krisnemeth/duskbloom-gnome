// Puts Duskbloom behind the desktop and keeps it moving.
//
// GNOME draws each monitor's wallpaper with a BackgroundManager, in the
// desktop, the overview and its workspace thumbnails alike. Duskbloom wraps the
// method that makes their background actors and lays its own actor over
// each one, with a shader effect that draws the current style.
//
// Each monitor draws only the frames it needs: nothing while windows cover
// it, the animation is paused, or the computer is on battery power and
// that's set to pause it.

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import St from 'gi://St';
import Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as Background from 'resource:///org/gnome/shell/ui/background.js';

import {Engine, placements} from './engine.js';
import {effectClass} from './effects.js';
import {parseCustom, paletteRgb, resolvePreset, resolveStyle} from './presets.js';

const UPowerProxy = Gio.DBusProxy.makeProxyWrapper(`
<node>
  <interface name="org.freedesktop.UPower">
    <property name="OnBattery" type="b" access="read"/>
  </interface>
</node>`);

const now = () => GLib.get_monotonic_time() / 1e6;

export class Wallpaper {
    constructor(dir, settings) {
        this._dir = dir;
        this._settings = settings;
        this._views = new Set();
        this._covered = new Set();
        this._onBattery = false;
        this._signals = [];

        this._engine = new Engine(now);
        this._engine.style = resolveStyle(settings.get_string('style')).id;
        this._engine.speed = settings.get_double('speed');
        this._engine.setPalette(this._paletteRgb(), false);

        for (const [key, handler] of [
            ['style', () => this._styleChanged()],
            ['preset', () => this._paletteChanged()],
            ['custom-palettes', () => this._paletteChanged()],
            ['speed', () => {
                this._engine.speed = settings.get_double('speed');
            }],
            ['fps', () => this._restartTimer()],
            ['pattern-mode', () => this._redrawAll()],
            ['paused', () => this._update()],
            ['pause-on-battery', () => this._update()],
        ])
            this._signals.push([settings, settings.connect(`changed::${key}`, handler)]);

        this._patchBackgrounds();

        // Coverage changes as windows move, stack, maximize and switch
        // workspace. Stacking and workspace changes are caught as they
        // happen; a slow poll catches the rest, such as maximizing.
        const recheck = () => this._checkCovered();
        this._signals.push([global.display, global.display.connect('restacked', recheck)]);
        this._signals.push([global.workspace_manager,
            global.workspace_manager.connect('active-workspace-changed', recheck)]);
        this._signals.push([Main.overview, Main.overview.connect('showing', recheck)]);
        this._signals.push([Main.overview, Main.overview.connect('hidden', recheck)]);
        this._signals.push([Main.layoutManager,
            Main.layoutManager.connect('monitors-changed', () => this._redrawAll())]);
        this._pollId = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, 1, () => {
            this._checkCovered();
            return GLib.SOURCE_CONTINUE;
        });

        this._upower = null;
        new UPowerProxy(Gio.DBus.system, 'org.freedesktop.UPower', '/org/freedesktop/UPower',
            (proxy, error) => {
                if (error || this._destroyed)
                    return;
                this._upower = proxy;
                this._upowerId = proxy.connect('g-properties-changed', () => {
                    this._onBattery = Boolean(proxy.OnBattery);
                    this._update();
                });
                this._onBattery = Boolean(proxy.OnBattery);
                this._update();
            });

        this._update();
    }

    destroy() {
        this._destroyed = true;
        this._stopTimer();
        if (this._pollId)
            GLib.source_remove(this._pollId);
        this._pollId = 0;
        for (const [object, id] of this._signals)
            object.disconnect(id);
        this._signals = [];
        if (this._upower && this._upowerId)
            this._upower.disconnect(this._upowerId);
        this._upower = null;
        this._unpatchBackgrounds();
    }

    // State

    /** Why the animation is stopped, if it's not the user's doing. */
    get pauseReason() {
        if (this._settings.get_boolean('paused'))
            return null;
        if (this._settings.get_boolean('pause-on-battery') && this._onBattery)
            return 'Paused on battery power';
        return null;
    }

    _update() {
        const running = !this._settings.get_boolean('paused') && this.pauseReason === null;
        this._engine.setRunning(running);
        this._restartTimer();
    }

    _paletteRgb() {
        const custom = parseCustom(this._settings.get_string('custom-palettes'));
        return paletteRgb(resolvePreset(this._settings.get_string('preset'), custom));
    }

    _paletteChanged() {
        this._engine.setPalette(this._paletteRgb(), true);
        this._restartTimer();
    }

    _styleChanged() {
        this._engine.style = resolveStyle(this._settings.get_string('style')).id;
        for (const view of this._views)
            this._setEffect(view);
        this._redrawAll();
    }

    // Drawing

    _restartTimer() {
        this._stopTimer();
        if (this._destroyed)
            return;
        // While paused, a palette change still blends; then the timer stops.
        if (!this._engine.running && !this._engine.isBlending()) {
            this._redrawAll();
            return;
        }
        const interval = Math.round(1000 / Math.max(1, this._settings.get_int('fps')));
        this._timerId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, interval, () => {
            this._frame(false);
            if (this._engine.running || this._engine.isBlending())
                return GLib.SOURCE_CONTINUE;
            this._timerId = 0;
            this._redrawAll();
            return GLib.SOURCE_REMOVE;
        });
    }

    _stopTimer() {
        if (this._timerId)
            GLib.source_remove(this._timerId);
        this._timerId = 0;
    }

    _redrawAll() {
        this._frame(true);
    }

    /** Draws a frame on each monitor that's showing. `all` includes covered
     * ones, for changes that should be there when they're uncovered. */
    _frame(all) {
        const monitors = Main.layoutManager.monitors;
        if (!monitors.length)
            return;
        const geometry = monitors.map((m, i) => ({
            x: m.x, y: m.y, width: m.width, height: m.height,
            scale: global.display.get_monitor_scale(i),
        }));
        const where = placements(geometry, this._settings.get_string('pattern-mode'));
        const t = now();
        for (const view of this._views) {
            const placement = where[view.monitor];
            if (!placement || !view.effect)
                continue;
            if (!all && (!view.actor.mapped || this._isCovered(view)))
                continue;
            view.effect.setUniforms(this._engine.uniforms(placement, t));
            view.effect.queue_repaint();
        }
    }

    /** The desktop of a covered monitor is hidden, but the overview's
     * thumbnails of it aren't. */
    _isCovered(view) {
        return this._covered.has(view.monitor) && !Main.overview.visible;
    }

    _checkCovered() {
        const covered = new Set();
        const workspace = global.workspace_manager.get_active_workspace();
        for (const actor of global.get_window_actors()) {
            const window = actor.meta_window;
            if (!window || window.minimized || window.skip_taskbar || !actor.visible)
                continue;
            if (window.get_window_type() !== Meta.WindowType.NORMAL || !window.located_on_workspace(workspace))
                continue;
            const monitor = window.get_monitor();
            if (monitor < 0 || covered.has(monitor))
                continue;
            const area = Main.layoutManager.getWorkAreaForMonitor(monitor);
            const rect = window.get_frame_rect();
            if (rect.x <= area.x && rect.y <= area.y &&
                rect.x + rect.width >= area.x + area.width && rect.y + rect.height >= area.y + area.height)
                covered.add(monitor);
        }
        const uncovered = [...this._covered].some(m => !covered.has(m));
        this._covered = covered;
        // A monitor that comes back into view gets a fresh frame at once.
        if (uncovered)
            this._frame(false);
    }

    // Backgrounds

    _patchBackgrounds() {
        const proto = Background.BackgroundManager.prototype;
        const original = proto._createBackgroundActor;
        const wallpaper = this;
        this._originalCreate = original;
        proto._createBackgroundActor = function (...args) {
            const backgroundActor = original.apply(this, args);
            wallpaper._attach(backgroundActor, this._monitorIndex);
            return backgroundActor;
        };
        // Rebuild the backgrounds that already exist, so they get Duskbloom too.
        Main.layoutManager._updateBackgrounds();
    }

    _unpatchBackgrounds() {
        if (this._originalCreate)
            Background.BackgroundManager.prototype._createBackgroundActor = this._originalCreate;
        this._originalCreate = null;
        for (const view of [...this._views])
            view.actor.destroy();
        this._views.clear();
        Main.layoutManager._updateBackgrounds();
    }

    _attach(backgroundActor, monitor) {
        // The background actor shows GNOME's own wallpaper; Duskbloom covers it,
        // sized to it by a constraint rather than a layout manager, which
        // would change how the background actor sizes itself. (The colour
        // gives the actor something to paint, which the effect needs.)
        const actor = new St.Widget({style: 'background-color: black;'});
        actor.add_constraint(new Clutter.BindConstraint({
            source: backgroundActor,
            coordinate: Clutter.BindCoordinate.SIZE,
        }));
        backgroundActor.add_child(actor);

        const view = {actor, monitor, effect: null};
        this._setEffect(view);
        this._views.add(view);
        actor.connect('destroy', () => this._views.delete(view));
        actor.connect('notify::mapped', () => {
            // Paused or not, a monitor that appears shows the current frame.
            if (actor.mapped)
                this._frame(true);
        });
        this._frame(true);
    }

    _setEffect(view) {
        const shader = resolveStyle(this._engine.style).shader;
        if (view.effect && view.shader === shader)
            return;
        view.actor.remove_effect_by_name('duskbloom');
        const Effect = effectClass(this._dir, shader);
        view.effect = new Effect();
        view.shader = shader;
        view.actor.add_effect_with_name('duskbloom', view.effect);
    }
}
