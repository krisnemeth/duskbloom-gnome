// Tests for the parts that don't need GNOME: node tools/test.mjs
import assert from 'node:assert/strict';
import {Engine, placements} from '../lull@krisnemeth.github.io/engine.js';
import {
    PRESETS, STYLES, hexToRgb, oklch, oklchStops, paletteRgb, parseCustom, resolvePreset, resolveStyle, rgbToHex,
} from '../lull@krisnemeth.github.io/presets.js';

let clock = 1000;
const now = () => clock;
let passed = 0;
const test = (name, fn) => {
    fn();
    passed++;
    console.log(`ok  ${name}`);
};

test('hex round-trips', () => {
    for (const p of PRESETS)
        for (const c of p.colors)
            assert.equal(rgbToHex(hexToRgb(c)), c.toLowerCase());
});

test('OKLCH matches the reference values', () => {
    // White is L 1, C 0; sRGB red is L 0.628, C 0.2577, h 29.23°.
    const [L, C] = oklch([1, 1, 1]);
    assert.ok(Math.abs(L - 1) < 1e-4 && C < 1e-4);
    const [Lr, Cr, hr] = oklch([1, 0, 0]);
    assert.ok(Math.abs(Lr - 0.628) < 1e-3 && Math.abs(Cr - 0.2577) < 1e-3 && Math.abs(hr * 180 / Math.PI - 29.23) < 0.05);
});

test('OKLCH stops turn the short way round', () => {
    const stops = oklchStops([[1, 0, 0], [1, 0, 1], [0, 0, 1]]);
    for (let i = 1; i < stops.length; i++)
        assert.ok(Math.abs(stops[i][2] - stops[i - 1][2]) <= Math.PI);
});

test('custom palettes: malformed entries are dropped', () => {
    assert.deepEqual(parseCustom('not json'), []);
    assert.deepEqual(parseCustom('{}'), []);
    const list = parseCustom(JSON.stringify([
        {id: 'a', name: 'A', colors: ['#F4C9A8', '#c0607a', '#2b1b3a']},
        {id: 'b', name: 'B', colors: ['#fff', '#000', '#000']},
        {id: 'c', name: 'C', colors: ['#000000', '#000000']},
    ]));
    assert.equal(list.length, 1);
    assert.deepEqual(list[0].colors, ['#f4c9a8', '#c0607a', '#2b1b3a']);
});

test('unknown ids fall back to the defaults', () => {
    assert.equal(resolvePreset('nope').id, 'wisteria-disco');
    assert.equal(resolvePreset('a', [{id: 'a', name: 'A', colors: ['#000000', '#000000', '#000000']}]).id, 'a');
    assert.equal(resolveStyle('nope').id, 'grainient');
    assert.equal(STYLES.length, 6);
});

test('the clock runs at speed × 0.25 and holds when paused', () => {
    const e = new Engine(now);
    e.setPalette(paletteRgb(PRESETS[0]), false);
    const start = e.clock();
    e.setRunning(true);
    clock += 10;
    assert.ok(Math.abs(e.clock() - start - 2.5) < 1e-9);
    e.speed = 3; // folds in time so far, then runs faster
    clock += 10;
    assert.ok(Math.abs(e.clock() - start - 2.5 - 7.5) < 1e-9);
    e.setRunning(false);
    const held = e.clock();
    clock += 100;
    assert.equal(e.clock(), held);
});

test('palette changes blend over 1.2 s', () => {
    const e = new Engine(now);
    const a = paletteRgb(PRESETS[0]), b = paletteRgb(PRESETS[1]);
    e.setPalette(a, false);
    assert.ok(!e.isBlending());
    e.setPalette(b, true);
    assert.ok(e.isBlending());
    clock += 0.6;
    const mid = e.palette();
    assert.ok(Math.abs(mid[0][0] - (a[0][0] + b[0][0]) / 2) < 1e-9);
    clock += 0.7;
    assert.ok(!e.isBlending());
    assert.deepEqual(e.palette(), b);
});

test('uniforms stay small enough for single precision after weeks', () => {
    const e = new Engine(now);
    e.setPalette(paletteRgb(PRESETS[0]), false);
    e.setRunning(true);
    clock += 60 * 60 * 24 * 21;
    const placement = placements([{x: 0, y: 0, width: 2560, height: 1600, scale: 2}], 'independent')[0];
    for (const style of STYLES) {
        e.style = style.id;
        const u = e.uniforms(placement);
        assert.ok(u.lull_noiseTime[0] >= 0 && u.lull_noiseTime[0] < 256);
        assert.ok(u.lull_warpPhase[0] >= 0 && u.lull_warpPhase[0] < 2 * Math.PI);
        assert.ok(u.lull_time[0] >= 0 && u.lull_time[0] <= 3600);
        for (const [name, v] of Object.entries(u)) {
            assert.ok(Array.isArray(v) && v.length >= 1 && v.length <= 3, name);
            assert.ok(v.every(Number.isFinite), name);
        }
    }
    e.style = 'clean';
    assert.equal(e.uniforms(placement).lull_grain[0], 0);
});

test('span mode lays monitors out on one canvas, y up', () => {
    // A 1920×1080 laptop below-left of a 2560×1440 monitor.
    const monitors = [
        {x: 0, y: 1440, width: 1920, height: 1080, scale: 1},
        {x: 1920, y: 0, width: 2560, height: 1440, scale: 1},
    ];
    const [laptop, external] = placements(monitors, 'span');
    assert.deepEqual(laptop.canvas, [4480, 2520]);
    assert.deepEqual(laptop.offset, [0, 0]);
    assert.deepEqual(external.offset, [1920, 1080]);
    assert.equal(laptop.seed, external.seed);
    const independent = placements(monitors, 'independent');
    assert.notEqual(independent[0].seed, independent[1].seed);
    assert.deepEqual(independent[1].canvas, [2560, 1440]);
    assert.ok(placements(monitors, 'same').every(p => p.seed === 0));
});

console.log(`\n${passed} passed`);
