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

//  Function from Iñigo Quiles
//  https://www.shadertoy.com/view/MsS3Wc
vec3 hsb2rgb(in vec3 c) {
    vec3 rgb = clamp(abs(mod(c.x * 6.0 + vec3(0.0, 4.0, 2.0),
                    6.0) - 3.0) - 1.0,
            0.0,
            1.0);
    rgb = rgb * rgb * (3.0 - 2.0 * rgb);
    return c.z * mix(vec3(1.0), rgb, c.y);
}

vec3 colorOf(in float x) {
    return palette(x,
        hsb2rgb(vec3(0.9, 0.4, 0.3)),
        hsb2rgb(vec3(0.5, 0.3, 0.6)),
        vec3(2.0, 1.0, 1.0),
        hsb2rgb(vec3(0.6, 0.3, 0.5)));
}

float random(in vec2 _st) {
    return fract(sin(dot(_st.xy,
                vec2(12.9898, 78.233))) *
            43758.5453123);
}

vec2 rot(in vec2 v, float a) {
    float s = sin(a);
    float c = cos(a);
    return vec2(dot(v, vec2(c, -s)), dot(v, vec2(s, c)));
}

vec4 mainImage(in vec2 fragCoord) {
    vec2 uv = (fragCoord.xy * 2.0 - u_resolution.xy) / u_resolution.y;
    vec2 uv0 = uv;

    // uv.x = abs(uv.x);
    float s = 2.0;
    // uv.x = smoothstep(floor(uv.x), ceil(uv.x), uv.x) + floor(uv.x);
    // v = smoothstep(v, random(floor(uv.xx * s) + 1.0), fract(uv.x * s));
    float v = 1.0;
    float rad = u_time * -0.4;
    // uv.x = uv0.x * cos(rad) + uv0.y * sin(rad);
    // uv.y = uv0.x * sin(rad) - uv0.y * cos(rad);

    for (float i = 0.0; i < 4.0; i++) {
        v *= smoothstep(0.0, i / 5.0 + 0.2, length(uv * 0.3)) * -0.2;
        float sr = sin(rad * (i * 0.2 + 0.5)) * 0.1 + 0.3;
        v += abs(sin(length(uv * (sin(u_time * 0.3) * 0.3 + 1.0 - i * 3.3) * uv.yx * sr) * s * PI + u_time * -0.2) * 0.3 + 0.6);
        v *= smoothstep(sin(u_time * 0.5) * 0.2 + 0.1, 1.0, length(fract(uv * cos(rad)) * 2.0 - 1.0));
        uv = fract(uv.xy * uv0.yx * sr * 6.4) * 2.0 - 1.0;
        uv *= fract(uv.yx * (i / 2.0 + 0.3) * 0.5) * 2.0 - 1.0;
    }
    v = 2.0 / (v * 1.0);
    v = abs(sin(v + u_time * 0.4));

    vec3 color = vec3(colorOf(v));
    // color = vec3(v);

    return vec4(color, 1.0);
}

void main(void) {
    gl_FragColor = mainImage(gl_FragCoord.xy);
}
