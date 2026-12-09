// Tests for the parts that don't need GNOME: node tools/test.mjs
import assert from 'node:assert/strict';
import {Engine, placements} from '../duskbloom@krisnemeth.github.io/engine.js';
import {ZIP_NAME, isNewer, parseRelease} from '../duskbloom@krisnemeth.github.io/release.js';
import {
    PRESETS, STYLES, hexToRgb, paletteRgb, parseCustom, resolvePreset, resolveStyle, rgbToHex,
} from '../duskbloom@krisnemeth.github.io/presets.js';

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
    assert.equal(STYLES.length, 7);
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
        assert.ok(u.duskbloom_time[0] >= 0 && u.duskbloom_time[0] <= 3600);
        for (const [name, v] of Object.entries(u)) {
            assert.ok(Array.isArray(v) && v.length >= 1 && v.length <= 3, name);
            assert.ok(v.every(Number.isFinite), name);
        }
    }
    e.style = 'clean';
    assert.equal(e.uniforms(placement).duskbloom_grain[0], 0);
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

test('versions compare by number', () => {
    assert.ok(isNewer('1.0.1', '1.0.0'));
    assert.ok(isNewer('1.0.10', '1.0.9'));
    assert.ok(isNewer('1.1', '1.0.9'));
    assert.ok(!isNewer('1.0.0', '1.0.0'));
    assert.ok(!isNewer('1.0', '1.0.0'));
    assert.ok(!isNewer('0.9.9', '1.0.0'));
});

test('a release gives its version and zip, or nothing', () => {
    const zip = `https://github.com/krisnemeth/duskbloom-gnome/releases/download/v1.2.0/${ZIP_NAME}`;
    const json = JSON.stringify({tag_name: 'v1.2.0', assets: [{name: 'other.zip', browser_download_url: 'x'}, {name: ZIP_NAME, browser_download_url: zip}]});
    assert.deepEqual(parseRelease(json), {version: '1.2.0', zip});
    assert.equal(parseRelease(JSON.stringify({tag_name: 'v1.2.0', assets: []})), null);
    assert.equal(parseRelease('{"message": "Not Found"}'), null);
    assert.equal(parseRelease('<html>'), null);
});

console.log(`\n${passed} passed`);
