// Styles, palettes and colour maths. Plain JavaScript, with no GNOME
// imports, so the extension, its preferences and the tests share it.

/** A kind of wallpaper. Every style takes the same three-colour palettes. */
export const STYLES = [
    {id: 'grainient', title: 'Grainient', shader: 'grainient'},
    {id: 'clean', title: 'Clean', shader: 'grainient'},
    {id: 'aurora', title: 'Aurora', shader: 'aurora'},
    {id: 'soft-aurora', title: 'Soft Aurora', shader: 'soft-aurora'},
    {id: 'orb', title: 'Orb', shader: 'orb'},
    {id: 'blinds', title: 'Blinds', shader: 'blinds'},
    {id: 'b-wall', title: 'B-Wall', shader: 'b-wall'},
];

export function resolveStyle(id) {
    return STYLES.find(s => s.id === id) ?? STYLES[0];
}

/** What a first run shows. */
export const DEFAULT_PRESET = 'wisteria-disco';

/** The built-in palettes: light end, mid-tone, dark end. */
export const PRESETS = [
    {id: 'tidewater', name: 'Tidewater', colors: ['#a47451', '#3b899a', '#000116']},
    {id: 'black-ice', name: 'Black Ice', colors: ['#7e9dad', '#386164', '#0a1a1d']},
    {id: 'wisteria-disco', name: 'Wisteria Disco', colors: ['#e0a07f', '#7d52c4', '#140b2e']},
    {id: 'hanami-afterparty', name: 'Hanami Afterparty', colors: ['#d8a3b5', '#c94f7c', '#22091c']},
    {id: 'lagoon', name: 'Lagoon', colors: ['#d6b88c', '#25a3cf', '#0d3324']},
    {id: 'maple-mayhem', name: 'Maple Mayhem', colors: ['#e0a252', '#b5441f', '#0b231a']},
    {id: 'grainient', name: 'Grainient', colors: ['#ff9ffc', '#5227ff', '#b497cf']},
    {id: 'red-static', name: 'Red Static', colors: ['#ee3f9e', '#c4102c', '#0a0306']},
];

/** The speeds on offer, as multiples of each style's own pace. They're far
 * apart because the styles move slowly: 2× a slow drift looks like 1×. */
export const SPEEDS = [
    {title: 'Slow', value: 0.4},
    {title: 'Normal', value: 1},
    {title: 'Fast', value: 3},
];

export const FRAME_RATES = [15, 30, 60];

export const PATTERN_MODES = [
    {id: 'independent', title: 'Different on Each Display'},
    {id: 'same', title: 'Same on Each Display'},
    {id: 'span', title: 'One Pattern Across All'},
];

const HEX = /^#?([0-9a-f]{6})$/i;

export function isHex(hex) {
    return typeof hex === 'string' && HEX.test(hex.trim());
}

/** [r, g, b] in 0…1 from "#rrggbb". */
export function hexToRgb(hex) {
    const m = HEX.exec(String(hex).trim());
    const v = m ? parseInt(m[1], 16) : 0;
    return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

export function rgbToHex([r, g, b]) {
    const byte = v => Math.round(Math.min(Math.max(v, 0), 1) * 255).toString(16).padStart(2, '0');
    return `#${byte(r)}${byte(g)}${byte(b)}`;
}

/** The user's own palettes, from the JSON kept in settings. Anything
 * malformed is dropped rather than breaking the menu. */
export function parseCustom(json) {
    let list;
    try {
        list = JSON.parse(json);
    } catch {
        return [];
    }
    if (!Array.isArray(list))
        return [];
    return list.filter(p => p && typeof p.id === 'string' && typeof p.name === 'string' &&
        Array.isArray(p.colors) && p.colors.length === 3 && p.colors.every(isHex))
        .map(p => ({id: p.id, name: p.name, colors: p.colors.map(c => c.trim().toLowerCase())}));
}

/** A palette by id: one of the user's own, or a built-in one; unknown ids
 * get the default. */
export function resolvePreset(id, custom = []) {
    return custom.find(p => p.id === id) ?? PRESETS.find(p => p.id === id) ??
        PRESETS.find(p => p.id === DEFAULT_PRESET);
}

/** A palette as three [r, g, b] colours: light, mid, dark. */
export function paletteRgb(preset) {
    return preset.colors.map(hexToRgb);
}

export function mixRgb(a, b, t) {
    return a.map((v, i) => v + (b[i] - v) * t);
}

/** `c` turned round the colour wheel by `radians`, in YIQ (keeping its
 * brightness), clamped to sRGB. B-Wall's cool clouds are its mid-tone turned. */
export function turnRgb([r, g, b], radians) {
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    const i0 = 0.596 * r - 0.274 * g - 0.322 * b;
    const q0 = 0.211 * r - 0.523 * g + 0.312 * b;
    const angle = Math.atan2(q0, i0) + radians;
    const chroma = Math.hypot(i0, q0);
    const i = chroma * Math.cos(angle), q = chroma * Math.sin(angle);
    const clamp = v => Math.min(Math.max(v, 0), 1);
    return [clamp(y + 0.956 * i + 0.621 * q), clamp(y - 0.272 * i - 0.647 * q), clamp(y - 1.106 * i + 1.703 * q)];
}
