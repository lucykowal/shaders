#ifdef GL_ES
precision mediump float;
#endif

#define PI 3.14159265358979323846

uniform vec2 u_mouse;
uniform vec2 u_resolution;
uniform float u_time;

uniform sampler2D u_tex0;
uniform vec2 u_tex0Resolution;

vec3 palette(in float t, in vec3 a, in vec3 b, in vec3 c, in vec3 d) {
    return a + b * cos(6.283185 * (c * t + d));
}

vec3 colorize(in float t) {
    return palette(t,
        vec3(0.0, 0.0, 0.0),
        vec3(0.4, 0.3, 0.8),
        vec3(0.8, 0.3, 0.6),
        vec3(0.4, 0.7, 0.6));
}

vec4 mainImage(vec2 fragCoord) {
    vec2 uv = (fragCoord.xy * 2.0 - u_resolution.xy) / u_resolution.y;
    vec2 uv0 = uv;

    float strength = 1.0;

    for (int i = 0; i < 3; i++) {
        float base_freq = 0.47 + float(i) * 0.1;
        float u_time = u_time * base_freq + float(i);
        float phasor = fract(u_time); // 0-1
        float t_sgn = sign(fract(u_time * 0.5) * 2.0 - 1.0); // -1, 0, 1
        float t_tri = fract(u_time * t_sgn); // 0-1

        float a_time = u_time * base_freq * 2.0;
        float t_sgn_a = sign(fract(a_time * 0.5) * 2.0 - 1.0); // -1, 0, 1
        float t_tri_a = fract(a_time * t_sgn_a); // 0-1

        float b_time = u_time * base_freq + 0.8;
        float t_sgn_b = sign(fract(b_time * 0.5) * 2.0 - 1.0); // -1, 0, 1
        float t_tri_b = fract(b_time * t_sgn_b); // 0-1

        float pulse = smoothstep(0.2, 0.8, t_tri_a) * 0.2 + smoothstep(0.2, 0.8, t_tri_b) * 0.2;

        float center_dist = length(uv);
        float fract_freq = 2.0;
        vec2 saw = fract(uv * fract_freq) * 2.0 - 1.0;
        vec2 flip = sign(fract(uv * fract_freq * 0.5) * 2.0 - 1.0);
        uv.xy = saw * flip;

        float local_dist = length(uv);
        local_dist = 1.5 - local_dist;
        float smooth_boundary = 0.1;
        float center_strength = t_tri;
        float local_strength = pulse + 0.2;
        float inner_strength = smoothstep( // 0-1
                smooth_boundary,
                1.0 - smooth_boundary,
                local_dist * local_strength + center_dist * center_strength);
        inner_strength = (1.0 / (-1.0 * inner_strength) + 2.0);
        strength = strength + smoothstep(0.01, 0.99, inner_strength) * 0.3;
        strength = fract(strength);
    }

    vec3 color = colorize(strength + u_time);
    color *= 2.0 / strength;

    return vec4(color, 1.0);
}

void main(void) {
    gl_FragColor = mainImage(gl_FragCoord.xy);
}
