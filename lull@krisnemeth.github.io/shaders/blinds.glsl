// Blinds: gradient slats that sway, under a slowly drifting spotlight.
// From https://reactbits.dev/backgrounds/gradient-blinds via Lull for macOS.

vec3 b_gradient(float t, vec3 a, vec3 b, vec3 c) {
    float x = clamp(t, 0.0, 1.0) * 2.0;
    return x < 1.0 ? mix(a, b, x) : mix(b, c, x - 1.0);
}

vec3 lull_main(vec2 frag, vec2 px) {
    const float shine = 0.4, relief = 0.5, glowAmount = 0.4, sway = 0.35;
    const float slatWidth = 110.0, spotRadius = 1.2, noiseAmount = 0.3;
    vec2 res = lull_canvas;
    vec2 uv0 = frag / res;
    float time = lull_time;

    float count = max(1.0, floor(res.x / slatWidth + 0.5));
    float stripePhase = uv0.x * count;
    vec3 base = b_gradient(uv0.x, lull_c1, lull_c2, lull_c3);

    // The spotlight wanders where the pointer would be.
    vec2 light = res * vec2(0.5 + 0.28 * sin(time * 0.11), 0.5 + 0.22 * sin(time * 0.083 + 1.3));
    float d = length(uv0 - light / res);
    float spot = 1.0 - 2.0 * (d / spotRadius);

    float slat = floor(stripePhase);
    float s = stripePhase - slat;
    float stripeAA = clamp(count * 1.25 / min(res.x, res.y), 0.001, 0.12);
    float edgeBlend = 1.0 - smoothstep(0.0, stripeAA, min(s, 1.0 - s));
    float ramp = mix(s, 0.5, edgeBlend);

    float reach = spotRadius * min(res.x, res.y);
    vec2 toLight = light - frag;
    float nearLight = exp(-dot(toLight, toLight) / (reach * reach));

    float tilt = sway * 0.5 * sin(time * 0.9 + slat * 0.55) * (0.6 + 0.4 * sin(time * 0.37 + slat * 0.21));
    float edge = ramp;
    ramp = pow(clamp(ramp, 0.0, 1.0), exp(tilt * 0.9));
    float crease = relief * 0.38 * smoothstep(0.62, 1.0, ramp);
    float e = (edge - 0.035) / 0.07;
    float sheen = shine * exp(-e * e) * (0.3 + 0.7 * nearLight) * (1.0 - edgeBlend);

    vec3 revealSignal = vec3(spot) + base - vec3(ramp + crease);
    vec3 haze = base * glowAmount * 0.4 * smoothstep(0.0, 1.0, spot) * (0.4 + 0.6 * ramp);
    vec3 col = revealSignal + haze + mix(base, vec3(1.0), 0.45) * sheen * 0.7;
    vec3 over = max(col - 0.8, 0.0);
    col = min(col, vec3(0.8)) + 0.2 * (1.0 - exp(-over / 0.2));

    float luma = dot(clamp(col, 0.0, 1.0), vec3(0.2126, 0.7152, 0.0722));
    float grainTime = mod(floor(time * 24.0), 997.0) * 17.13;
    vec2 p = floor(px);
    float grain = 0.5 * (lull_hash12(p + grainTime) + lull_hash12(p.yx + grainTime * 1.7)) - 0.5;
    col += grain * noiseAmount * (0.45 + 0.55 * smoothstep(0.0, 0.5, luma));
    return clamp(col, 0.0, 1.0);
}
