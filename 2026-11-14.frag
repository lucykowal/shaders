#ifdef GL_ES
precision mediump float;
#endif

#define PI 3.14159265358979323846

uniform vec2 u_mouse;
uniform vec2 u_resolution;
uniform float u_time;

uniform sampler2D u_tex0;
uniform vec2 u_tex0Resolution;

float box(in vec2 st, in vec2 size) {
    float a = step(st.x + size.x, 0.0) + step(0.0, st.x - size.x);
    a = a + (step(st.y + size.y, 0.0) + step(0.0, st.y - size.y));
    a = 1.0 - clamp(a, 0.0, 1.0);
    return a;
}

float cross(in vec2 st, in vec2 size, in vec2 pos) {
    st = st - pos;
    float a = step(st.x + size.x, 0.0) + step(0.0, st.x - size.x);
    a = a * (step(st.y + size.y, 0.0) + step(0.0, st.y - size.y));
    a = 1.0 - clamp(a, 0.0, 1.0);
    return a;
}

float cross_outline(in vec2 st, in vec2 size, in vec2 pos, float thickness) {
    float a = cross(st, size, pos);
    float b = cross(st, size + vec2(thickness), pos);
    return b - a;
}

float box_outline(in vec2 st, in vec2 size, in vec2 pos, float thickness) {
    float a = box(st - pos, size);
    float b = box(st - pos, size + vec2(thickness));
    return b - a;
}

vec4 mainImage(vec2 fragCoord) {
    vec2 uv = (fragCoord.xy * 2.0 - u_resolution.xy) / u_resolution.y;
    vec2 uv0 = uv;

    vec2 st = uv;
    vec2 size = vec2(0.1, 0.1);
    vec2 pos = vec2(sin(u_time), cos(u_time)) * 0.5;
    float a = cross(st, size, pos);
    float b = cross(st, size + 0.05, pos);

    float c = box_outline(uv, vec2(0.1, 0.1), vec2(sin(u_time), cos(u_time)) * 0.5, 0.01);

    vec3 color = vec3(c);

    return vec4(color, 1.0);
}

void main(void) {
    gl_FragColor = mainImage(gl_FragCoord.xy);
}
