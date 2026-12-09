// B-Wall: a wall of glowing vertical threads in the dark. Soft clouds of
// colour drift behind it and light the threads they pass; now and then red
// a band of red light swells up across the middle. At the top and bottom it
// fades out of view into a drifting haze. The same as the Mac's.

#define BWALL_PITCH 9.0      // logical pixels between threads, on average

// Gradient noise centred on 0.5, as the Mac draws it, so both look alike.
float bwall_grad(vec2 i, vec2 f, vec2 o) {
    vec2 cell = i + o;
    vec2 h = vec2(duskbloom_hash(cell), duskbloom_hash(cell + 91.7));
    return dot(-1.0 + 2.0 * h, f - o);
}

float bwall_noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float n = mix(mix(bwall_grad(i, f, vec2(0.0, 0.0)), bwall_grad(i, f, vec2(1.0, 0.0)), u.x),
                  mix(bwall_grad(i, f, vec2(0.0, 1.0)), bwall_grad(i, f, vec2(1.0, 1.0)), u.x), u.y);
    return 0.5 + 0.5 * n;
}

// Three octaves: the light is soft, so a fourth wouldn't show.
float bwall_fbm(vec2 p) {
    float sum = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 3; i++) {
        sum += amp * bwall_noise(p);
        p = vec2(1.6 * p.x - 1.2 * p.y, 1.2 * p.x + 1.6 * p.y) + vec2(7.3, 2.9);
        amp *= 0.5;
    }
    return sum / 0.875;
}

// The light behind the wall at `p` (short side = 1): how bright, and how cool.
vec2 bwall_light(vec2 p, float t) {
    vec2 q = vec2(p.x * 1.6, p.y * 0.9);
    float n = bwall_noise(q * 0.7 + vec2(0.0, t * 0.04));
    vec2 w = vec2(n, 0.5 + 0.5 * sin(n * 4.0 + 1.3));  // one layer warps both ways
    float f = bwall_fbm(q + 2.0 * w + vec2(t * 0.02, 0.0));
    // A hot patch wanders along the wall.
    vec2 hot = vec2(0.6 * sin(t * 0.045), 0.15 * sin(t * 0.07 + 1.0));
    vec2 d = (p - hot) * vec2(0.8, 1.2);
    float glow = exp(-dot(d, d) * 1.8);
    float v = duskbloom_smoothstep(0.4, 0.7, f) * (0.55 + 1.0 * glow) + 0.5 * glow * f;
    float cool = duskbloom_smoothstep(0.35, 0.85, w.y);
    return vec2(v, cool);
}

// The threads at a point, 0 to ~1, for the red, middle and blue fringes at
// once: unevenly spaced, each with its own width and brightness, beaded along
// its length and swaying a little.
vec3 bwall_threads(vec2 frag, float t) {
    vec3 sum = vec3(0.0);
    // This cell's thread and the nearer neighbour's: one further off is too
    // far to show.
    float cell = floor(frag.x / BWALL_PITCH);
    float side = frag.x / BWALL_PITCH - cell < 0.5 ? -1.0 : 1.0;
    for (int k = 0; k < 2; k++) {
        float id = cell + float(k) * side;
        float hx = duskbloom_hash(vec2(id, 17.0));
        float hy = duskbloom_hash(vec2(id, 53.0));
        float h3 = fract(hx * 7.13 + hy * 3.71);
        float x0 = (id + 0.2 + 0.6 * hx) * BWALL_PITCH + 1.2 * sin(frag.y * 0.011 + t * 0.35 + id * 0.7);
        float inv = 1.0 / (0.8 + 1.4 * hy);
        float d = (frag.x - x0) * inv;
        float f = 0.5 * inv;  // the fringes sit half a pixel either side
        float bright = 0.3 + 0.7 * h3 * (0.65 + 0.35 * sin(t * 0.3 + id * 1.3));
        float bead = 0.8 + 0.2 * cos((frag.y / 3.4 + hx * 10.0) * 2.0 * DUSKBLOOM_PI);
        vec3 dd = vec3(d + f, d, d - f);
        sum += exp(-dd * dd) * (bright * bead);
    }
    return sum;
}

// Red light swelling up from behind the wall now and then: a bright
// horizontal core in a softer cloud. Up to two at once, each on its own
// uneven beat. 0 to ~1.5.
float bwall_glow(vec2 frag, float unit, float t) {
    float glow = 0.0;
    for (int k = 0; k < 2; k++) {
        float u = t / (20.0 + 7.0 * float(k)) + float(k) * 0.43;
        float n = floor(u);
        float ph = u - n;
        float h1 = duskbloom_hash(vec2(n + 9000.0, float(k) * 19.0 + 1.0));
        float h2 = duskbloom_hash(vec2(n + 9000.0, float(k) * 19.0 + 2.0));
        float h3 = duskbloom_hash(vec2(n + 9000.0, float(k) * 19.0 + 3.0));
        float env = duskbloom_smoothstep(0.0, 0.45, ph) * duskbloom_smoothstep(1.0, 0.6, ph) * step(0.2, h3);
        if (env <= 0.0) continue;  // the same for every pixel, so skipping is free
        vec2 c = vec2((0.2 + 0.6 * h1) * duskbloom_canvas.x, 0.5 * duskbloom_canvas.y);  // across the middle
        vec2 d = (frag - c) / unit;
        if (abs(d.y) > 0.7) continue;  // too far above or below to show
        // The core's edge wavers, so it isn't a clean stripe; mixed waves,
        // as cheap as they come.
        float x = d.x * 6.0 + h3 * 9.0;
        float edge = 0.035 * (1.0 + 0.3 * sin(x + t * 0.3) + 0.2 * sin(x * 2.3 - t * 0.2) + 0.1 * sin(x * 4.1 + t * 0.5));
        float core = exp(-d.y * d.y / (edge * edge) - d.x * d.x / (0.6 + 0.5 * h3));
        vec2 e = d * vec2(0.9, 2.2);
        float cloud = exp(-dot(e, e) * 3.0) * (0.75 + 0.25 * sin(d.x * 9.0 + d.y * 5.0 - t * 0.15)
                                              + 0.2 * sin(d.x * 17.0 - d.y * 11.0 + t * 0.1));
        glow += env * (core + 0.6 * cloud);
    }
    return glow;
}

vec3 duskbloom_main(vec2 frag, vec2 px) {
    float unit = min(duskbloom_canvas.x, duskbloom_canvas.y);
    float t = duskbloom_time;
    vec3 bg = duskbloom_bg;

    // The wall fills the screen. The middle stays lit, an oval following the
    // screen's shape; darkness drifts in only around it.
    vec2 p = (frag - 0.5 * duskbloom_canvas) / unit;
    vec2 l = bwall_light(p, t);
    vec2 o = (frag / duskbloom_canvas - 0.5) * 2.0;  // -1 to 1 across and up
    float edges = duskbloom_smoothstep(0.62, 1.2, length(o));
    float v = mix(0.62 + 0.4 * l.x, l.x, edges);
    float red = bwall_glow(frag, unit, t);
    vec3 tint = mix(duskbloom_c2, duskbloom_c3, 0.85 * l.y);  // duskbloom_c3: the cool colour, from engine.js
    vec3 col = mix(bg, tint, duskbloom_smoothstep(0.03, 0.5, v));
    col = mix(col, duskbloom_c1, duskbloom_smoothstep(0.5, 1.0, v));
    col += duskbloom_smoothstep(0.95, 1.3, v) * 0.3;

    // The wall: its threads, with faint red and blue fringes.
    vec3 th = bwall_threads(frag, t);
    th = mix(vec3(th.g), th, 0.5);
    vec3 c = bg + (col - bg) * (0.08 + 1.8 * th);
    c += duskbloom_c2 * red * (0.22 + 1.1 * th);

    // A haze at the top and bottom, lit by the wall and slowly drifting, that
    // thickens and darkens towards the edge, so the wall fades out of view.
    // Only worked out near the edges.
    float e = min(frag.y, duskbloom_canvas.y - frag.y);
    if (e < 0.2 * duskbloom_canvas.y) {
        vec2 m = frag / unit;
        float far = frag.y < 0.5 * duskbloom_canvas.y ? 0.0 : 37.0;  // top and bottom drift apart
        float drift = bwall_noise(vec2(m.x * 2.5 - t * 0.05 + far, m.y * 7.0 + t * 0.02))
                    + 0.5 * bwall_noise(vec2(m.x * 6.0 + t * 0.07, m.y * 14.0 - t * 0.03 + far));
        float band = 0.14 * duskbloom_canvas.y * (0.8 + 0.4 * bwall_noise(vec2(m.x * 1.5 + 20.0 + far, t * 0.04)));
        float cover = 1.0 - duskbloom_smoothstep(0.0, band, e);
        float haze = cover * mix(duskbloom_smoothstep(0.35, 1.1, drift), 1.0, cover * cover);
        vec3 lit = bg * 0.5 + (col - bg) * 0.6 + duskbloom_c2 * red * 0.4;
        c = mix(c, mix(lit, bg * 0.35, cover * cover), haze);
    }
    return clamp(c + duskbloom_dither(px), 0.0, 1.0);
}
