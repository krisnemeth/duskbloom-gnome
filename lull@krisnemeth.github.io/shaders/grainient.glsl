// Grainient (and Clean, which is Grainient with no grain), from
// https://reactbits.dev/backgrounds/grainient via Lull for macOS.

const float NOISE_PERIOD = 256.0;

mat2 g_rot(float a) {
    float s = sin(a), c = cos(a);
    return mat2(c, -s, s, c);
}

float g_grad(vec2 i, vec2 f, vec2 o) {
    vec2 cell = i + o;
    // The time axis repeats every NOISE_PERIOD cells, so it can wrap.
    cell.x -= NOISE_PERIOD * floor(cell.x / NOISE_PERIOD);
    vec2 h = lull_hash22(cell);
    return dot(-1.0 + 2.0 * h, f - o);
}

float g_noise(vec2 p) {
    vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
    float n = mix(mix(g_grad(i, f, vec2(0.0, 0.0)), g_grad(i, f, vec2(1.0, 0.0)), u.x),
                  mix(g_grad(i, f, vec2(0.0, 1.0)), g_grad(i, f, vec2(1.0, 1.0)), u.x), u.y);
    return 0.5 + 0.5 * n;
}

vec3 lull_main(vec2 frag, vec2 px) {
    const float warpFrequency = 5.0, warpAmplitude = 50.0, blendSoftness = 0.05;
    const float rotationAmount = 500.0, noiseScale = 2.0, contrast = 1.5, zoom = 0.9;

    vec2 res = lull_canvas;
    vec2 uv = frag / res;
    float ratio = res.x / res.y;
    vec2 tuv = (uv - 0.5) / zoom;

    float degree = g_noise(vec2(lull_noiseTime, tuv.x * tuv.y * noiseScale));
    tuv.y *= 1.0 / ratio;
    tuv = tuv * g_rot(((degree - 0.5) * rotationAmount + 180.0) * LULL_PI / 180.0);
    tuv.y *= ratio;

    tuv.x += sin(tuv.y * warpFrequency + lull_warpPhase) / warpAmplitude;
    tuv.y += sin(tuv.x * (warpFrequency * 1.5) + lull_warpPhase) / (warpAmplitude * 0.5);

    vec3 light = lull_c1, mid = lull_c2, dark = lull_c3;
    float s = blendSoftness;
    float blendX = (tuv * g_rot(lull_blendAngle * LULL_PI / 180.0)).x;
    float edge0 = -0.3 - s;
    float edge1 = 0.2 + s;
    vec3 layer1 = mix(dark, mid, lull_smoothstep(edge0, edge1, blendX));
    vec3 layer2 = mix(mid, light, lull_smoothstep(edge0, edge1, blendX));
    vec3 col = mix(layer1, layer2, lull_smoothstep(0.5 + s, -0.3 - s, tuv.y));

    float grain = lull_hash12(floor(px) + lull_seed);
    col += (grain - 0.5) * lull_grain;

    col = (col - 0.5) * contrast + 0.5;
    return clamp(col, 0.0, 1.0);
}
