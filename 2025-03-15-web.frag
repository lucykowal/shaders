#ifdef GL_ES
precision mediump float;
#endif

uniform vec2 u_mouse;
uniform vec2 u_resolution;
uniform float u_time;

uniform sampler2D u_tex0;
uniform vec2 u_tex0Resolution;

// https://iquilezles.org/articles/palettes/
// cosine based palette, 4 vec3 params
vec3 palette(in float t, in vec3 a, in vec3 b, in vec3 c, in vec3 d) {
    return a + b * cos(6.283185 * (c * t + d));
}

// preset version...
vec3 colorOf(in float x) {
    return palette(x,
        vec3(0.6, 0.9, 0.99),
        vec3(0.6, 0.2, 0.1),
        vec3(0.3, 0.3, 0.8),
        vec3(0.7, 0.9, 0.3));
}

mat2 rotate2d(float _angle) {
    return mat2(cos(_angle), -sin(_angle),
        sin(_angle), cos(_angle));
}

void main(void) {
    vec2 uv = (gl_FragCoord.xy / u_resolution.xy) * 2.0 - 1.0;
    float aspect = u_resolution.x / u_resolution.y;
    uv.x *= aspect;
    vec2 uv0 = uv;

    float triSpeed = 0.5;
    float sinSpeed = 0.1;
    float trimod = (abs(smoothstep(0., 2., mod(u_time * triSpeed, 2.0)) * 2.0 - 1.0));
    float sinmod = sin(u_time * sinSpeed);
    float compmod = cos(sinmod * trimod + (uv.y * trimod));

    vec2 uvRot = rotate2d(u_time * 0.01) * uv;
    float brightMask = 0.0;
    float endt = u_time + 3.0;
    float t = u_time;
    for (float j = 0.0; j < 12.0; j++) {
        float tmod = trimod * 0.05;
        t = u_time + j * (tmod + 0.008) * j * 0.03;
        vec2 uvB = uvRot;
        for (float i = 0.0; i < 4.0; i++) {
            uvB *= exp(-length(uv0)) * 0.9;

            float rotSpeed = 0.1 + i * compmod * 0.1;
            uvB.x += 0.2 * sin(t - i) * cos(t * rotSpeed + i);
            uvB.y += 0.2 * sin(t + i) * sin(t * rotSpeed + i);
            uvB.x *= compmod;

            // repeat with triangle
            uvB = fract(uvB * 1.22 + compmod * 0.1) - 0.5;

            // distance from center
            float b = (1.0 - length(uvB)) * 1.2;

            // handle
            b = pow(b, 4.0);
            b = (0.06) / (b * 24.0);

            brightMask += b / 4.0;
        }
    }

    float peak = smoothstep(0.7, 0.1, brightMask);

    float colorRotSpeed = 0.05;
    float colorPhaseSpeed = 0.4;
    float colorScaleSpeed = 0.1 * abs(compmod * 0.3);
    float idx = cos(u_time * colorRotSpeed) * uv.x - sin(u_time * colorRotSpeed) * uv.y;
    idx = sin(idx * (2.0 + 0.1 * sin(u_time * colorScaleSpeed)) + u_time * colorPhaseSpeed);

    vec3 color = vec3(1.0);
    color = colorOf(brightMask * 2.0 + idx + peak);

    color.xyz *= brightMask;
    color.xyz *= (trimod * 0.25 + 0.7);
    color.xyz -= peak * 0.1;
    // color *= peak;

    gl_FragColor = vec4(color, 1.0);
}
