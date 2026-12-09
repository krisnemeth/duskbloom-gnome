// The animation clock, the palette blend, and the values each monitor's
// shader is given. Plain JavaScript, so it can be tested outside GNOME.
// Times are in seconds, from any monotonic clock the caller picks.

import {mixRgb, turnRgb} from './presets.js';

const TIME_SPEED = 0.25;
/** The shaders run on a clock in seconds that turns round every hour and
 * plays back, so their noise inputs stay small enough for single
 * precision. The motion is slow, so the turn doesn't show. */
const PING_PONG = 3600;
const BLEND_SECONDS = 1.2;

export class Engine {
    constructor(now) {
        /** Clock value (seconds × speed) as of `_since`, or now if stopped. */
        this._accumulated = Math.random() * 600;
        this._since = null;
        this._speed = 1;
        this._from = null;
        this._to = null;
        this._blendStart = -Infinity;
        this.style = 'grainient';
        this._now = now;
    }

    get running() {
        return this._since !== null;
    }

    setRunning(running) {
        if (running === this.running)
            return;
        const now = this._now();
        if (running) {
            this._since = now;
        } else {
            this._accumulated = this.clock(now);
            this._since = null;
        }
    }

    get speed() {
        return this._speed;
    }

    /** Folds time so far in at the old rate, so a change doesn't jump. */
    set speed(speed) {
        if (this._since !== null) {
            const now = this._now();
            this._accumulated = this.clock(now);
            this._since = now;
        }
        this._speed = speed;
    }

    clock(now = this._now()) {
        if (this._since === null)
            return this._accumulated;
        return this._accumulated + (now - this._since) * TIME_SPEED * this._speed;
    }

    /** `rgb` is [light, mid, dark]. Animated changes blend over 1.2 s, from
     * wherever the colours are now, even mid-blend. */
    setPalette(rgb, animated) {
        const now = this._now();
        this._from = animated && this._to ? this.palette(now) : rgb;
        this._to = rgb;
        this._blendStart = animated ? now : -Infinity;
    }

    isBlending(now = this._now()) {
        return now - this._blendStart < BLEND_SECONDS;
    }

    palette(now = this._now()) {
        const p = Math.min(1, Math.max(0, (now - this._blendStart) / BLEND_SECONDS));
        const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        return this._from.map((c, i) => mixRgb(c, this._to[i], eased));
    }

    /**
     * The shader's uniforms for one monitor.
     * placement: {canvas: [w, h], offset: [x, y] (y up), size: [w, h], scale, seed}
     */
    uniforms(placement, now = this._now()) {
        // A seed moves the monitor to another point in the animation, so
        // it shows a different pattern.
        const seed = placement.seed;
        const t = this.clock(now) + seed * 173;
        const seconds = (t / TIME_SPEED) % (2 * PING_PONG);
        const [light, mid, dark] = this.palette(now);

        let colors;
        switch (this.style) {
        case 'aurora':
            // The curtain's colour runs mid-tone, light, mid-tone along it.
            colors = [mid, light, mid];
            break;
        case 'orb':
            // Ring, highlights, and a tint for the inside.
            colors = [mid, light, mixRgb(dark, mid, 0.45)];
            break;
        case 'blinds':
            colors = [dark, mid, light];
            break;
        case 'b-wall':
            // Light, mid-tone, and the mid-tone turned towards blue for the
            // cool clouds.
            colors = [light, mid, turnRgb(mid, 2.35)];
            break;
        default:
            colors = [light, mid, dark];
        }

        return {
            duskbloom_canvas: placement.canvas,
            duskbloom_offset: placement.offset,
            duskbloom_size: placement.size,
            duskbloom_scale: [placement.scale],
            duskbloom_time: [PING_PONG - Math.abs(PING_PONG - seconds)],
            duskbloom_seed: [(seed * 7919) % 10007],
            duskbloom_grain: [this.style === 'grainient' ? 0.1 : 0],
            duskbloom_c1: colors[0],
            duskbloom_c2: colors[1],
            duskbloom_c3: colors[2],
            duskbloom_bg: dark,
        };
    }
}

/**
 * Where each monitor sits on the pattern's canvas. `monitors` are
 * {x, y, width, height, scale} in logical pixels, y down, as GNOME gives
 * them; the canvas has y up, as the shaders expect.
 */
export function placements(monitors, mode) {
    if (mode !== 'span') {
        return monitors.map((m, i) => ({
            canvas: [m.width, m.height],
            offset: [0, 0],
            size: [m.width, m.height],
            scale: m.scale,
            seed: mode === 'same' ? 0 : i,
        }));
    }
    const minX = Math.min(...monitors.map(m => m.x));
    const minY = Math.min(...monitors.map(m => m.y));
    const maxX = Math.max(...monitors.map(m => m.x + m.width));
    const maxY = Math.max(...monitors.map(m => m.y + m.height));
    return monitors.map(m => ({
        canvas: [maxX - minX, maxY - minY],
        offset: [m.x - minX, maxY - (m.y + m.height)],
        size: [m.width, m.height],
        scale: m.scale,
        seed: 0,
    }));
}
