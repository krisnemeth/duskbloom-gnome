// Soft Aurora: two broad bands of light, one in each of the palette's
// first two colours, that undulate across the screen and slowly swell
// and thin.

float sa_band(float y, float centre, float width) {
    float d = (y - centre) / width;
    return exp(-d * d);
}

vec3 duskbloom_main(vec2 frag, vec2 px) {
    vec2 uv = frag / duskbloom_canvas;
    float x = uv.x * duskbloom_canvas.x / duskbloom_canvas.y;
    float t = duskbloom_time * 0.12;

    float y1 = 0.63 + 0.09 * sin(x * 1.7 + t) + 0.05 * sin(x * 3.3 - t * 1.4);
    float y2 = 0.38 + 0.08 * sin(x * 1.2 - t * 0.9 + 2.0) + 0.05 * sin(x * 2.9 + t * 1.2);
    float w1 = 0.10 + 0.035 * sin(t * 0.7);
    float w2 = 0.09 + 0.035 * sin(t * 0.55 + 1.7);

    // Soft texture inside the bands, drifting sideways.
    float n = duskbloom_fbm(vec2(x * 1.8 + t * 0.4, uv.y * 2.5));
    float b1 = sa_band(uv.y, y1, w1) * (0.6 + 0.6 * n);
    float b2 = sa_band(uv.y, y2, w2) * (0.6 + 0.6 * (1.0 - n));

    // Screen-blended, so where they cross they brighten without clipping.
    vec3 a = duskbloom_c1 * b1 * 0.9;
    vec3 b = duskbloom_c2 * b2 * 0.9;
    vec3 light = 1.0 - (1.0 - a) * (1.0 - b);
    vec3 col = duskbloom_bg + light * (1.0 - duskbloom_bg);
    return col + duskbloom_dither(px);
}
