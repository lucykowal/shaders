#ifdef GL_ES
precision mediump float;
#endif

#define PI 3.14159265358979323846

uniform vec2 u_mouse;
uniform vec2 u_resolution;
uniform float u_time;

uniform sampler2D u_tex0;
uniform vec2 u_tex0Resolution;

vec4 mainImage(vec2 fragCoord) {
    vec2 uv = (fragCoord.xy * 2.0 - u_resolution.xy) / u_resolution.y;
    vec2 uv0 = uv;

    vec3 color = vec3(uv.x, uv.y, 0.0);

    return vec4(color, 1.0);
}

void main(void) {
    gl_FragColor = mainImage(gl_FragCoord.xy);
}
