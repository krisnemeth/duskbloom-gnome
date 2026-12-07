// Orb: a thin ring of light in the middle of the screen, its edge gently
// wobbling, with two bright spots running round it at different paces
// and a faint tinted glow inside.

vec3 lull_main(vec2 frag, vec2 px) {
    vec2 p = lull_centred(frag);
    float t = lull_time * 0.5;
    float r = length(p);
    vec2 dir = p / max(r, 1e-4);
    float a = atan(p.y, p.x);

    // The radius wobbles a little, read from noise on the direction so
    // there's no seam where the angle wraps.
    float radius = 0.27 + 0.025 * (lull_noise(dir * 1.6 + vec2(t * 0.35, 4.0)) - 0.5);
    float d = r - radius;

    float ring = exp(-(d * d) / 0.00004);
    float halo = exp(-abs(d) / 0.045);

    float run = pow(0.5 + 0.5 * cos(a - t), 10.0)
              + 0.7 * pow(0.5 + 0.5 * cos(a + t * 0.61 + 2.1), 14.0);

    float inside = lull_smoothstep(radius, radius - 0.2, r);

    vec3 col = lull_bg;
    col += lull_c3 * inside * 0.45;
    col += lull_c1 * (halo * 0.45 + ring * 0.55) * (0.35 + run);
    col += lull_c2 * ring * run * 0.9;
    return col + lull_dither(px);
}
