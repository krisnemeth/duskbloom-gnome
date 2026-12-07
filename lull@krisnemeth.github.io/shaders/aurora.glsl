// Aurora: a curtain of light, coloured along an OKLCH ramp. From
// https://reactbits.dev/backgrounds/aurora via Lull for macOS. The colour
// uniforms hold OKLCH stops (lightness, chroma, hue in radians), worked
// out in engine.js.

vec3 a_permute289(vec3 x) {
    x = ((x * 34.0) + 1.0) * x;
    return x - 289.0 * floor(x / 289.0);
}

float a_snoise2(vec2 v) {
    const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
    vec2 i = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = i - 289.0 * floor(i / 289.0);
    vec3 p = a_permute289(a_permute289(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m;
    m = m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
}

float a_smoother(float edge0, float edge1, float x) {
    float t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

vec3 a_oklabToLinear(vec3 c) {
    float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
    float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
    float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
    l = l * l * l;
    m = m * m * m;
    s = s * s * s;
    return vec3(
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s);
}

vec3 a_linearToSrgb(vec3 c) {
    c = clamp(c, 0.0, 1.0);
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

// Three OKLCH stops, evenly spaced
vec3 a_ramp(float t, vec3 s0, vec3 s1, vec3 s2) {
    float x = clamp(t, 0.0, 1.0) * 2.0;
    vec3 a = x < 1.0 ? s0 : s1;
    vec3 b = x < 1.0 ? s1 : s2;
    float f = x < 1.0 ? x : x - 1.0;
    f = f * f * (3.0 - 2.0 * f);
    vec3 lch = mix(a, b, f);
    return a_linearToSrgb(a_oklabToLinear(vec3(lch.x, lch.y * cos(lch.z), lch.y * sin(lch.z))));
}

vec3 lull_main(vec2 frag, vec2 px) {
    const float amplitude = 1.0, blend = 0.5, height = 0.45, glowAmount = 0.6;
    vec2 res = lull_canvas;
    float y = 1.0 - frag.y / res.y;
    float u = frag.x / res.x;
    float X = (frag.x - res.x * 0.5) / res.y;
    float t = lull_time;

    float warp = a_snoise2(vec2(X * 0.45 + t * 0.02, t * 0.05));
    float wave = a_snoise2(vec2(X * 0.75 + warp * 0.35 - t * 0.03, t * 0.07)) * 0.72
        + a_snoise2(vec2(X * 1.6 + warp * 0.5 + t * 0.04, t * 0.1)) * 0.28;
    float hem = height + wave * 0.15 * amplitude;

    float soft = 0.04 + blend * 0.16;
    float rise = hem - y;
    float body = pow(a_smoother(-soft - glowAmount * 0.14, 0.26 + soft * 0.6, rise), 1.5 + glowAmount * 0.6);
    float lobes = 0.86 + 0.14 * a_snoise2(vec2(X * 0.9 - t * 0.025, y * 0.3 + t * 0.04));
    float alpha = clamp(body * lobes, 0.0, 1.0);

    vec3 tint = a_ramp(u + 0.05 * sin(t * 0.08) + max(rise, 0.0) * 0.05, lull_c1, lull_c2, lull_c3);
    vec3 col = tint * alpha + lull_bg * (1.0 - alpha) + lull_dither(px);
    return clamp(col, 0.0, 1.0);
}
