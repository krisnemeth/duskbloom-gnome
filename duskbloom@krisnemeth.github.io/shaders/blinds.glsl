// Blinds: vertical slats, each holding a slice of the palette's gradient
// that tilts back and forth on its own beat, lit by a soft light that
// wanders over them.

vec3 duskbloom_main(vec2 frag, vec2 px) {
    vec2 uv = frag / duskbloom_canvas;
    float aspect = duskbloom_canvas.x / duskbloom_canvas.y;
    float t = duskbloom_time * 0.3;

    float slats = 11.0 * aspect;
    float s = uv.x * slats;
    float index = floor(s);
    float across = fract(s);

    // Each slat's tilt follows a wave that travels along the row.
    float tilt = 0.22 * sin(t * 0.8 + index * 0.45);
    float v = uv.x * 0.55 + (across - 0.5) * 0.5 + tilt * 0.35 + (uv.y - 0.5) * 0.15;
    vec3 col = duskbloom_ramp(clamp(v + 0.2, 0.0, 1.0));

    // The light drifts on a slow loop.
    vec2 light = vec2(0.5 * aspect + 0.35 * aspect * sin(t * 0.37), 0.5 + 0.3 * sin(t * 0.29 + 1.0));
    vec2 toLight = vec2(uv.x * aspect, uv.y) - light;
    float lit = exp(-dot(toLight, toLight) / 0.18);
    col *= 0.45 + 0.85 * lit;

    // A shine along each slat, and shade in the gaps between them.
    float shine = exp(-pow((across - 0.35 - tilt * 0.4) / 0.09, 2.0));
    col += shine * lit * 0.18 * duskbloom_c3;
    float seam = duskbloom_smoothstep(0.0, 0.07, across) * duskbloom_smoothstep(1.0, 0.93, across);
    col *= 0.55 + 0.45 * seam;
    return col + duskbloom_dither(px);
}
