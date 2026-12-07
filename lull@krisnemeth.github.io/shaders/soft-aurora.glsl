// Soft Aurora: two soft bands of Perlin noise, one per colour. From
// https://reactbits.dev/backgrounds/soft-aurora via Lull for macOS.

vec3 s_gradient(vec3 p) {
    vec2 h = lull_hash33(p).xy;
    float cosPhi = 2.0 * h.x - 1.0;
    float sinPhi = sqrt(max(1.0 - cosPhi * cosPhi, 0.0));
    float theta = 6.28318 * h.y;
    return vec3(cos(theta) * sinPhi, sin(theta) * cosPhi, cosPhi);
}

float s_quintic(float t) {
    float t2 = t * t;
    float t3 = t * t2;
    return 6.0 * t3 * t2 - 15.0 * t2 * t2 + 10.0 * t3;
}

float s_perlin(float amplitude, float frequency, float px, float py, float pz) {
    float x = px * frequency;
    float y = py * frequency;
    float fx = floor(x), fy = floor(y), fz = floor(pz);
    float cx = ceil(x), cy = ceil(y), cz = ceil(pz);

    float d000 = dot(s_gradient(vec3(fx, fy, fz)), vec3(x - fx, y - fy, pz - fz));
    float d100 = dot(s_gradient(vec3(cx, fy, fz)), vec3(x - cx, y - fy, pz - fz));
    float d010 = dot(s_gradient(vec3(fx, cy, fz)), vec3(x - fx, y - cy, pz - fz));
    float d110 = dot(s_gradient(vec3(cx, cy, fz)), vec3(x - cx, y - cy, pz - fz));
    float d001 = dot(s_gradient(vec3(fx, fy, cz)), vec3(x - fx, y - fy, pz - cz));
    float d101 = dot(s_gradient(vec3(cx, fy, cz)), vec3(x - cx, y - fy, pz - cz));
    float d011 = dot(s_gradient(vec3(fx, cy, cz)), vec3(x - fx, y - cy, pz - cz));
    float d111 = dot(s_gradient(vec3(cx, cy, cz)), vec3(x - cx, y - cy, pz - cz));

    float sx = s_quintic(x - fx);
    float sy = s_quintic(y - fy);
    float sz = s_quintic(pz - fz);
    float ly0 = mix(mix(d000, d100, sx), mix(d010, d110, sx), sy);
    float ly1 = mix(mix(d001, d101, sx), mix(d011, d111, sx), sy);
    return amplitude * mix(ly0, ly1, sz);
}

float s_glow(float t, vec2 uv, float bandHeight) {
    const float scale = 1.5, bandSpread = 0.45, octaveDecay = 0.1;
    vec2 p = uv * scale;
    float n = s_perlin(1.0, 2.5, p.x, p.y, t) + s_perlin(octaveDecay, 5.0, p.x, p.y, t);
    float yBand = uv.y * 10.0 - bandHeight * 10.0;
    return 0.3 * max(exp(bandSpread * (1.0 - 1.1 * abs(n + yBand))), 0.0);
}

vec3 lull_main(vec2 frag, vec2 px) {
    vec2 screen = frag / lull_canvas.y;
    float t = 0.4 * 0.6 * lull_time;

    // The two bands sit a little apart, so each colour shows.
    float glow1 = s_glow(t, screen, 0.56);
    float glow2 = s_glow(t + 0.5, screen, 0.42);
    vec3 col = 1.5 * (glow1 * lull_c1 + glow2 * lull_c2);

    float alpha = clamp(length(col), 0.0, 1.0);
    vec3 lit = clamp(clamp(col, 0.0, 1.0) * alpha + lull_dither(px), 0.0, alpha);
    return clamp(lit + lull_bg * (1.0 - alpha), 0.0, 1.0);
}
