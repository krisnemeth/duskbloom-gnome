// Shared by every style. Ported from Lull for macOS (Metal), written to
// GLSL that both desktop GL and GLES 2 accept: no unsigned ints, no
// bitwise operators, no round(). Each style file defines
//
//     vec3 lull_main(vec2 frag, vec2 px)
//
// where `frag` is the point on the pattern's canvas (logical pixels, y up)
// and `px` is the device pixel, for grain and dithering.

uniform vec2 lull_canvas;      // the pattern's canvas: one monitor, or all of them
uniform vec2 lull_offset;      // this monitor's origin on the canvas, y up
uniform vec2 lull_size;        // this monitor, in logical pixels
uniform float lull_scale;      // device pixels per logical pixel
uniform float lull_noiseTime;  // Grainient: t * 0.2, wrapped to NOISE_PERIOD
uniform float lull_warpPhase;  // Grainient: t * 2, wrapped to 2π
uniform float lull_time;       // the other styles: seconds, back and forth over an hour
uniform float lull_seed;       // moves grain and dither, per monitor
uniform float lull_blendAngle; // Grainient's colour blend angle, degrees
uniform float lull_grain;      // Grainient's grain amount; 0 for Clean
uniform vec3 lull_c1;
uniform vec3 lull_c2;
uniform vec3 lull_c3;
uniform vec3 lull_bg;          // the palette's dark colour

#define LULL_PI 3.14159265359

// "Hash without Sine" by Dave Hoskins (MIT). Float-only, so it runs where
// the Mac version's integer hashes can't; stable for the small inputs
// it's given here.
float lull_hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

vec2 lull_hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
}

vec3 lull_hash33(vec3 p3) {
    p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yxz + 33.33);
    return fract((p3.xxy + p3.yxx) * p3.zyx);
}

// smoothstep() is undefined when edge0 > edge1, and the ports rely on
// that working, so they use this instead.
float lull_smoothstep(float edge0, float edge1, float x) {
    float t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
}

// Dither of ±half a step, so soft gradients don't band.
float lull_dither(vec2 px) {
    return (lull_hash12(floor(px) + lull_seed) - 0.5) / 255.0;
}
