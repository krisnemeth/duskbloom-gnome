// Shared by every style. Written to GLSL that both desktop GL and GLES 2
// accept: no unsigned ints, no bitwise operators, no round(). Each style
// file defines
//
//     vec3 lull_main(vec2 frag, vec2 px)
//
// where `frag` is the point on the pattern's canvas (logical pixels, y up)
// and `px` is the device pixel, for grain and dithering.

uniform vec2 lull_canvas;   // the pattern's canvas: one monitor, or all of them
uniform vec2 lull_offset;   // this monitor's origin on the canvas, y up
uniform vec2 lull_size;     // this monitor, in logical pixels
uniform float lull_scale;   // device pixels per logical pixel
uniform float lull_time;    // seconds × speed, back and forth over an hour
uniform float lull_seed;    // moves grain and dither, per monitor
uniform float lull_grain;   // film grain amount; 0 for all but Grainient
uniform vec3 lull_c1;       // the style's three colours, chosen in engine.js
uniform vec3 lull_c2;
uniform vec3 lull_c3;
uniform vec3 lull_bg;       // the palette's dark colour

#define LULL_PI 3.14159265359

// "Hash without Sine" by Dave Hoskins (MIT): float-only, so it runs on
// every driver, and stable for the small inputs it's given here.
float lull_hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

// Smooth value noise in [0, 1], with a quintic fade so it has no creases.
float lull_noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = lull_hash(i);
    float b = lull_hash(i + vec2(1.0, 0.0));
    float c = lull_hash(i + vec2(0.0, 1.0));
    float d = lull_hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// Four octaves of noise, each turned and shifted so they don't line up.
float lull_fbm(vec2 p) {
    float sum = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
        sum += amp * lull_noise(p);
        p = mat2(1.6, 1.2, -1.2, 1.6) * p + vec2(7.3, 2.9);
        amp *= 0.5;
    }
    return sum / 0.9375;
}

// The canvas centred on its middle, with its short side 1 long.
vec2 lull_centred(vec2 frag) {
    return (frag - 0.5 * lull_canvas) / min(lull_canvas.x, lull_canvas.y);
}

// smoothstep() is undefined when edge0 > edge1; this isn't.
float lull_smoothstep(float edge0, float edge1, float x) {
    float t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
}

// The three colours as one ramp: c1 at 0, c2 at 0.5, c3 at 1.
vec3 lull_ramp(float x) {
    vec3 col = mix(lull_c1, lull_c2, lull_smoothstep(0.0, 0.5, x));
    return mix(col, lull_c3, lull_smoothstep(0.5, 1.0, x));
}

// Dither of ±half a step, so soft gradients don't band.
float lull_dither(vec2 px) {
    return (lull_hash(floor(px) + lull_seed) - 0.5) / 255.0;
}
