// Orb: a glowing ring with a highlight running round it. From
// https://reactbits.dev/backgrounds/orb via Lull for macOS.

vec3 o_hash33(vec3 p3) {
    p3 = fract(p3 * vec3(0.1031, 0.11369, 0.13787));
    p3 += dot(p3, p3.yxz + 19.19);
    return -1.0 + 2.0 * fract(vec3(p3.x + p3.y, p3.x + p3.z, p3.y + p3.z) * p3.zyx);
}

float o_snoise3(vec3 p) {
    const float K1 = 0.333333333;
    const float K2 = 0.166666667;
    vec3 i = floor(p + (p.x + p.y + p.z) * K1);
    vec3 d0 = p - (i - (i.x + i.y + i.z) * K2);
    vec3 e = step(vec3(0.0), d0 - d0.yzx);
    vec3 i1 = e * (1.0 - e.zxy);
    vec3 i2 = 1.0 - e.zxy * (1.0 - e);
    vec3 d1 = d0 - (i1 - K2);
    vec3 d2 = d0 - (i2 - K1);
    vec3 d3 = d0 - 0.5;
    vec4 h = max(0.6 - vec4(dot(d0, d0), dot(d1, d1), dot(d2, d2), dot(d3, d3)), 0.0);
    vec4 n = h * h * h * h * vec4(dot(d0, o_hash33(i)), dot(d1, o_hash33(i + i1)),
                                  dot(d2, o_hash33(i + i2)), dot(d3, o_hash33(i + 1.0)));
    return dot(vec4(31.316), n);
}

float o_light1(float intensity, float attenuation, float dist) { return intensity / (1.0 + dist * attenuation); }
float o_light2(float intensity, float attenuation, float dist) { return intensity / (1.0 + dist * dist * attenuation); }

vec4 o_draw(vec2 uv, float time, float swirl, float orbit, vec3 c1, vec3 c2, vec3 c3, vec3 bg) {
    float len = length(uv);
    vec2 dir = len > 0.0001 ? uv / len : vec2(1.0, 0.0);
    float ang = atan(dir.y, dir.x);
    float invLen = len > 0.0 ? 1.0 / len : 0.0;
    float bgLuminance = dot(bg, vec3(0.299, 0.587, 0.114));

    float n0 = o_snoise3(vec3(uv * 0.65, time * 0.5)) * 0.5 + 0.5;
    float r0 = mix(0.76, 0.84, n0);
    float d0 = distance(uv, (r0 * invLen) * uv);
    float v0 = o_light1(1.0, 10.0, d0);
    v0 *= lull_smoothstep(r0 * 1.05, r0, len);
    float innerFade = smoothstep(r0 * 0.8, r0 * 0.95, len);
    v0 *= mix(innerFade, 1.0, bgLuminance * 0.7);
    float body = smoothstep(0.6, 0.8, len);
    float cl = cos(ang + swirl) * 0.5 + 0.5;

    vec2 head = vec2(cos(orbit), sin(orbit));
    float d = distance(uv, head * r0);
    float lag = atan(head.x * dir.y - head.y * dir.x, dot(dir, head));
    float trail = smoothstep(0.0, 0.35, lag) * exp(-max(lag, 0.0) * 2.6);
    float v1 = o_light2(1.5, 5.0, d) + trail * 0.6;
    v1 *= o_light1(1.0, 50.0, d0);
    float edge = lull_smoothstep(1.0, mix(0.6, 1.0, n0 * 0.5), len);
    float band = v0 * edge * body;
    float heat = pow(clamp(band / 0.82, 0.0, 1.0), 3.0);
    float bloom = o_light2(1.0, 160.0, max(len - r0, 0.0)) * lull_smoothstep(0.4, 0.0, len - r0) * step(r0, len);

    vec3 colBase = mix(c1, c2, cl);
    float fadeAmount = mix(1.0, 0.1, bgLuminance);

    vec3 darkCol = mix(c3, colBase, v0);
    darkCol = (darkCol + v1) * edge * body + mix(colBase, vec3(1.0), 0.25) * heat * 0.28;
    darkCol = clamp(darkCol + colBase * bloom * 0.1, 0.0, 1.0);

    vec3 lightCol = (colBase + v1) * mix(1.0, edge * body, fadeAmount);
    lightCol = mix(bg, lightCol, clamp(v0, 0.0, 1.0));
    lightCol = clamp(mix(lightCol, vec3(1.0), clamp(v1 * 0.35, 0.0, 0.6)), 0.0, 1.0);

    vec3 finalCol = mix(darkCol, lightCol, bgLuminance);
    float alpha = max(max(finalCol.r, finalCol.g), finalCol.b);
    return vec4(finalCol / (alpha + 1e-5), alpha);
}

vec3 lull_main(vec2 frag, vec2 px) {
    const float size = 0.85;
    vec2 res = lull_canvas;
    vec2 uv = (frag - res * 0.5) / min(res.x, res.y) * 2.0 / size;
    float t = lull_time;
    vec4 col = o_draw(uv, t, t * 0.12, t * 0.25, lull_c1, lull_c2, lull_c3, lull_bg);
    float alpha = clamp(col.a + lull_dither(px), 0.0, 1.0);
    return clamp(col.rgb * alpha * alpha + lull_bg * (1.0 - alpha), 0.0, 1.0);
}
