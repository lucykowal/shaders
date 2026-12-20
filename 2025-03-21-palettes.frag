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

// preset version...
vec3 colorOf(in float x) {
    return palette(x,
        hsb2rgb(vec3(0.8, 0.2, 0.8)),
        hsb2rgb(vec3(0.1, 0.6, 0.2)),
        vec3(1.0), // c as integer for cycling
        hsb2rgb(vec3(0.3, 0.5, 0.2)));
}

vec4 mainImage(vec2 fragCoord) {
    vec2 uv = (fragCoord.xy * 2.0 - u_resolution.xy) / u_resolution.y;
    vec2 uv0 = uv;

    vec3 color = colorOf(uv.x + 0.5 * u_time);

    return vec4(color, 1.0);
}

void main(void) {
    gl_FragColor = mainImage(gl_FragCoord.xy);
}
