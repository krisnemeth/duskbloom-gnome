// Orb: a thin ring of light in the middle of the screen, its edge gently
// wobbling, with two bright spots running round it at different paces
// and a faint tinted glow inside.

vec3 duskbloom_main(vec2 frag, vec2 px) {
    vec2 p = duskbloom_centred(frag);
    float t = duskbloom_time * 0.5;
    float r = length(p);
    vec2 dir = p / max(r, 1e-4);
    float a = atan(p.y, p.x);

    // The radius wobbles a little, read from noise on the direction so
    // there's no seam where the angle wraps.
    float radius = 0.27 + 0.025 * (duskbloom_noise(dir * 1.6 + vec2(t * 0.35, 4.0)) - 0.5);
    float d = r - radius;

    float ring = exp(-(d * d) / 0.00004);
    float halo = exp(-abs(d) / 0.045);

    float run = pow(0.5 + 0.5 * cos(a - t), 10.0)
              + 0.7 * pow(0.5 + 0.5 * cos(a + t * 0.61 + 2.1), 14.0);

    float inside = duskbloom_smoothstep(radius, radius - 0.2, r);

    vec3 col = duskbloom_bg;
    col += duskbloom_c3 * inside * 0.45;
    col += duskbloom_c1 * (halo * 0.45 + ring * 0.55) * (0.35 + run);
    col += duskbloom_c2 * ring * run * 0.9;
    return col + duskbloom_dither(px);
}
