// Shared by every style. Written to GLSL that both desktop GL and GLES 2
// accept: no unsigned ints, no bitwise operators, no round(). Each style
// file defines
//
//     vec3 duskbloom_main(vec2 frag, vec2 px)
//
// where `frag` is the point on the pattern's canvas (logical pixels, y up)
// and `px` is the device pixel, for grain and dithering.

uniform vec2 duskbloom_canvas;   // the pattern's canvas: one monitor, or all of them
uniform vec2 duskbloom_offset;   // this monitor's origin on the canvas, y up
uniform vec2 duskbloom_size;     // this monitor, in logical pixels
uniform float duskbloom_scale;   // device pixels per logical pixel
uniform float duskbloom_time;    // seconds × speed, back and forth over an hour
uniform float duskbloom_seed;    // moves grain and dither, per monitor
uniform float duskbloom_grain;   // film grain amount; 0 for all but Grainient
uniform vec3 duskbloom_c1;       // the style's three colours, chosen in engine.js
uniform vec3 duskbloom_c2;
uniform vec3 duskbloom_c3;
uniform vec3 duskbloom_bg;       // the palette's dark colour

#define DUSKBLOOM_PI 3.14159265359

// "Hash without Sine" by Dave Hoskins (MIT): float-only, so it runs on
// every driver, and stable for the small inputs it's given here.
float duskbloom_hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

// Smooth value noise in [0, 1], with a quintic fade so it has no creases.
float duskbloom_noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = duskbloom_hash(i);
    float b = duskbloom_hash(i + vec2(1.0, 0.0));
    float c = duskbloom_hash(i + vec2(0.0, 1.0));
    float d = duskbloom_hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// Four octaves of noise, each turned and shifted so they don't line up.
float duskbloom_fbm(vec2 p) {
    float sum = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
        sum += amp * duskbloom_noise(p);
        p = mat2(1.6, 1.2, -1.2, 1.6) * p + vec2(7.3, 2.9);
        amp *= 0.5;
    }
    return sum / 0.9375;
}

// The canvas centred on its middle, with its short side 1 long.
vec2 duskbloom_centred(vec2 frag) {
    return (frag - 0.5 * duskbloom_canvas) / min(duskbloom_canvas.x, duskbloom_canvas.y);
}

// smoothstep() is undefined when edge0 > edge1; this isn't.
float duskbloom_smoothstep(float edge0, float edge1, float x) {
    float t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
}

// The three colours as one ramp: c1 at 0, c2 at 0.5, c3 at 1.
vec3 duskbloom_ramp(float x) {
    vec3 col = mix(duskbloom_c1, duskbloom_c2, duskbloom_smoothstep(0.0, 0.5, x));
    return mix(col, duskbloom_c3, duskbloom_smoothstep(0.5, 1.0, x));
}

// Dither of ±half a step, so soft gradients don't band.
float duskbloom_dither(vec2 px) {
    return (duskbloom_hash(floor(px) + duskbloom_seed) - 0.5) / 255.0;
}
