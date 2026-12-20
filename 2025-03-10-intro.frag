#ifdef GL_ES
precision mediump float;
#endif

#define TWO_PI 6.28318530718

uniform vec2 u_mouse;
uniform vec2 u_resolution;
uniform float u_time;

uniform sampler2D u_tex0;
uniform vec2 u_tex0Resolution;

// https://iquilezles.org/articles/palettes/
// cosine based palette, 4 vec3 params
vec3 palette( in float t, in vec3 a, in vec3 b, in vec3 c, in vec3 d ) {
    return a + b*cos( 6.283185*(c*t+d) );
}

// preset version...
vec3 colorOf(in float x) {
    return palette(x,
       vec3(0.1, 0.4, 0.1),
       vec3(0.1, 0.1, 0.1),
       vec3(0.1, 0.3, 0.1),
       vec3(0.9, 0.2, 0.333));
}

void main (void) {
    vec2 uv = ( gl_FragCoord.xy * 2.0 - u_resolution.xy ) / u_resolution.y;
    vec2 uv0 = uv;
    uv *= sin(fract(u_time * 0.3) * length(uv) * 0.003) * 0.5 + uv * 0.5;

    vec3 finalColor = vec3(0.0);


    for (float i = 0.0; i < 5.0; i++) {
        float x = cos(u_time * 0.1) * uv.x - sin(u_time * 0.3 - i) * uv.y;
        float y = sin(u_time * 0.4 + i) * uv.x + cos(u_time * 0.2) * uv.y;
        uv = (vec2(x, y) + uv0) / 2.0;
        // uv = vec2(x, y);
        uv = sin(fract(uv * 0.5) * 3.14 * 2.0) + i + 0.1;
        float d = length(uv * 1.333) - exp(-length(uv0)) + i;



        vec3 col = colorOf(length(uv0) + u_time * 0.01 - d * 0.25);

        // d -= 0.5;
        float d1 = sin(d * 2.0 + u_time) / 2.0;
        d1 = abs(d1);
        // d = smoothstep(0.3, 0.01, d);

        float d2 = d1 * smoothstep(0.8, 0.3, d) - smoothstep(0.6, 0.2,  length((fract(uv0.xy - uv.xy) - 0.5)));

        d *= sin(u_time * 0.1 + i * 0.3 + 0.1);
        d = 0.2 / abs(d * 1.0) * smoothstep(0.6, 0.3, d2);
        d = 0.4 / (abs(d1) * 2.0 + 0.3);

        d = i * d1 * 0.1 + d * 0.8 + d2 * 0.4;


        col *= pow(d, 6.0);
        finalColor += col;
    }

    gl_FragColor = vec4(finalColor, 1.0);
}
