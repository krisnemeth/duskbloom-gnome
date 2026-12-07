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
