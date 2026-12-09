// Grainient, and Clean (the same with no grain): broad, soft pools of
// colour, warped by two slow fields drifting against each other, running
// from the light end at their peaks to the dark end in their hollows.

// Two octaves only: big, smooth shapes.
float g_soft(vec2 p) {
    return duskbloom_noise(p) * 0.72 + duskbloom_noise(p * 2.03 + vec2(3.1, 7.7)) * 0.28;
}

vec3 duskbloom_main(vec2 frag, vec2 px) {
    vec2 p = duskbloom_centred(frag) * 1.1;
    float t = duskbloom_time * 0.07;

    // The warp: two fields flowing in different directions push the
    // plane about before the colour field is read from it.
    vec2 warp = vec2(
        g_soft(p + vec2(0.0, t)),
        g_soft(p + vec2(5.2, 1.3) - vec2(t * 0.8, 0.0)));
    float field = g_soft(p * 1.2 + 1.6 * warp + vec2(t * 0.3, -t * 0.2));

    // Peaks light, hollows dark, with the mid-tone between.
    vec3 col = duskbloom_ramp(1.0 - duskbloom_smoothstep(0.15, 0.85, field));

    // Film grain, fixed to the screen's pixels.
    col += (duskbloom_hash(floor(px) + duskbloom_seed * 0.37) - 0.5) * duskbloom_grain;
    return col + duskbloom_dither(px);
}
