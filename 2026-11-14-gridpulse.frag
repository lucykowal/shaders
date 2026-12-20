#ifdef GL_ES
precision mediump float;
#endif

#define PI 3.14159265358979323846

uniform vec2 u_mouse;
uniform vec2 u_resolution;
uniform float u_time;

uniform sampler2D u_tex0;
uniform vec2 u_tex0Resolution;

// https://iquilezles.org/articles/palettes/
// cosine based palette, 4 vec3 params
vec3 palette(in float t, in vec3 a, in vec3 b, in vec3 c, in vec3 d) {
    return a + b * cos(PI * 2.0 * (c * t + d));
}

vec4 mainImage(vec2 fragCoord) {
    vec2 uv = (fragCoord.xy * 2.0 - u_resolution.xy) / u_resolution.y;
    vec2 uv0 = uv;

    float c = 0.0;
    for (int i = 0; i < 5; i++) {
        float si = abs(uv0.x - 0.5) * abs(uv0.x + 0.5) * abs(uv0.y - 0.5) * abs(uv0.y + 0.5) * 1.0;
        float ci = length(uv) * 0.5;
        float mix = 0.5 + 0.5 * sin(u_time + float(i * 4) * 0.5);
        float add = mix * si + (1.0 - mix) * ci;
        c = c + add;
        uv0 = fract(uv0 * 2.0) - 0.5;
    }
    c = pow(c, 0.5);

    vec3 color = palette(c, vec3(0.5), vec3(0.5), vec3(2.0, 1.0, 0.0), vec3(0.5, 0.2, 0.25));

    return vec4(color, 1.0);
}

void main(void) {
    gl_FragColor = mainImage(gl_FragCoord.xy);
}
