// Aurora: a curtain of light across the top of the screen. Its lower edge
// is brightest and waves along its length; above it the light fades
// upward in fine vertical rays, and its colour changes along the curtain.

vec3 duskbloom_main(vec2 frag, vec2 px) {
    vec2 uv = frag / duskbloom_canvas;
    float x = uv.x * duskbloom_canvas.x / duskbloom_canvas.y;
    float t = duskbloom_time * 0.11;

    // The lower edge, waving slowly along x.
    float edge = 0.52 + 0.22 * (duskbloom_fbm(vec2(x * 0.9 + t, 3.7)) - 0.5);
    float h = uv.y - edge; // above the edge when positive

    float body = duskbloom_smoothstep(-0.03, 0.06, h) * exp(-max(h, 0.0) * 2.4);
    float lip = exp(-(h * h) / 0.0012);

    // Rays, and broader folds that brighten and dim as they drift.
    float rays = 0.55 + 0.45 * duskbloom_noise(vec2(x * 22.0 + t * 4.0, 0.5));
    float folds = duskbloom_noise(vec2(x * 2.6 - t * 1.6, 9.1));
    float glow = (body * 1.15 + lip * 0.7) * rays * (0.35 + 0.9 * folds);

    // The colour runs along the curtain.
    float along = clamp(uv.x + 0.35 * (duskbloom_noise(vec2(x * 1.1 - t * 0.7, 1.9)) - 0.5), 0.0, 1.0);
    vec3 col = duskbloom_bg + duskbloom_ramp(along) * glow;

    // A faint glow on the ground under it.
    col += duskbloom_ramp(along) * 0.05 * duskbloom_smoothstep(0.3, 0.0, uv.y) * folds;
    return col + duskbloom_dither(px);
}
