#ifdef GL_ES
precision mediump float;
#endif

#define PI 3.14159265358979323846
#define E 2.718281828459045

#define LAYERS 16.0

uniform vec2 u_mouse;
uniform vec2 u_resolution;
uniform float u_time;

uniform sampler2D u_tex0;
uniform vec2 u_tex0Resolution;

vec3 palette( in float t, in vec3 a, in vec3 b, in vec3 c, in vec3 d ) {
    return a + b*cos( 6.283185*(c*t+d) );
}

float sdBlobbyCross(in vec2 pos, float he) {
    pos = abs(pos);
    pos = vec2(abs(pos.x-pos.y),1.0-pos.x-pos.y)/sqrt(2.0);

    float p = (he-pos.y-0.25/he)/(6.0*he);
    float q = pos.x/(he*he*16.0);
    float h = q*q - p*p*p;
    float x;
    if( h>0.0 ) { float r = sqrt(h); x = pow(q+r,1.0/3.0)-pow(abs(q-r),1.0/3.0)*sign(r-q); }
    else        { float r = sqrt(p); x = 2.0*r*cos(acos(q/(p*r))/3.0); }
    x = min(x,sqrt(2.0)/2.0);
    vec2 z = vec2(x,he*(1.0-2.0*x*x)) - pos;
    return length(z) * sign(z.y);
}

// calculates the linear interpolation between from and to
// where rel is the relative position between them (0.0 to 1.0).
float lerp(float from, float to, float rel){
  return ((1.0 - rel) * from) + (rel * to);
}

// calculates the inverse linear interpolation between from and to
// where value is the value between them, and the result is the relative position (0.0 to 1.0).
float invLerp(float from, float to, float value){
  return (value - from) / (to - from);
}

// remaps a value from one range to another
float remap(float fromA, float toA, float fromB, float toB, float value) {
    float rel = invLerp(fromA, toA, value);
    return lerp(fromB, toB, rel);
}

float gaussian(float x, float mu, float sigma) {
    float exponent = -pow(x - mu, 2.0) / (2.0 * pow(sigma, 2.0));
    return (1.0 / (sigma * sqrt(2.0 * PI))) * exp(exponent);
}

float spike(float x, float center, float width) {
    return exp(-pow(x - center, 2.0) / (2.0 * pow(width / E, 2.0)));
}

//  Function from Iñigo Quiles
//  https://www.shadertoy.com/view/MsS3Wc
vec3 hsb2rgb( in vec3 c ){
    vec3 rgb = clamp(abs(mod(c.x*6.0+vec3(0.0,4.0,2.0),
                             6.0)-3.0)-1.0,
                     0.0,
                     1.0 );
    rgb = rgb*rgb*(3.0-2.0*rgb);
    return c.z * mix( vec3(1.0), rgb, c.y);
}


vec4 mainImage(vec2 fragCoord) {
    vec2 uv = (fragCoord.xy * 2.0 - u_resolution.xy) / u_resolution.y;
    vec2 uv0 = uv;

    float dist = length(uv);

    vec3 hsb = vec3(0.0);
    vec2 uvi = uv;
    for (float i = 0.0; i < LAYERS + 1.0; i++) {
        float ui = invLerp(0.0, LAYERS, i);
        float uit = cos(ui * PI * 8.0) * 0.5 + 0.5;

        float phase = fract((0.1 * u_time + ui) * 1.0);

        vec2 freq = (-1.0 * fract(uv.xy * 0.25)) + 0.5;
        freq *= (i + 1.0);

        vec2 uvi = fract((i / (i * 2.5)) * uv.xy * freq + ( dist * remap(-1.0, 1.0, 0.2, 0.9, sin(u_time * 0.1))));
        uvi = uvi * 2.0 - 1.0;

        float disti = length(uvi);

        vec3 layer = sdBlobbyCross(uvi, 1.0 / (i + 0.1)) * vec3(disti / ( dist + 1.0 ), disti, ui / (dist + 1.0));

        float amp = spike(phase, 0.5, 0.4) * 0.9;
        layer.z *= lerp(0.2, 1.0, 0.5 * (1.0 / (-1.0 * layer.z + 1.0)) - 1.0);
        hsb += layer * amp;
    }

    // extreme ramp on brightness
    hsb.z += mix(hsb.z, smoothstep(hsb.y, hsb.z, 0.9), hsb.y);

    // saturation on edges
    // vec3 edges = smoothstep(0.8, 1.0, hsb.zzz) - smoothstep(1.0, 0.7, hsb.zzz);
    vec3 edges = smoothstep(0.7, 1.0, hsb.zzz) * smoothstep(1.0, 0.6, hsb.zzz);
    hsb.y *= edges.x / ( 0.5 * dist + 0.5);

    // constrain hue to a range, and animate it
    hsb.x = mod(hsb.x + u_time * 0.3, 1.0);
    hsb.x = cos(hsb.x * PI * 2.0) * 0.5 + 0.5;
    hsb.x = lerp(0.3, 0.8, hsb.x);


    vec3 color = hsb2rgb(hsb);

    // vec3 g = pow(color, vec3(0.2));
    // color = g * color;

    return vec4(color, 1.0);
}

void main(void) {
    gl_FragColor = mainImage(gl_FragCoord.xy);
}
