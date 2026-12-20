#ifdef GL_ES
precision mediump float;
#endif

#define TWO_PI 6.28318530718

uniform vec2 u_mouse;
uniform vec2 u_resolution;
uniform float u_time;

uniform sampler2D u_tex0;
uniform vec2 u_tex0Resolution;

float plot(vec2 st, float pct){
  return  smoothstep( pct-0.02, pct, st.y) -
          smoothstep( pct, pct+0.02, st.y);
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

void main (void) {
    vec2 st = gl_FragCoord.xy/u_resolution.xy;
    float aspect = u_resolution.x/u_resolution.y;
    st.x *= aspect;

    // st = vec2(0.5) - st;
    st -= vec2(0.5);
    st *= 2.0;
    // float angle = atan(st.y,st.x);
    // float radius = length(st)*2.0;

    // float y = smoothstep(0.0, 1.0, st.x);
    float v = st.x;
    // st = sin(st * 4.0 + u_time) - cos(st);
    // st = fract((st - 0.5) * sin(u_time) - cos(smoothstep(-1.0, 1.0, st * 2.0) + u_time)); // * 2.0 - 1.0;
    // float v =cos(st.y * TWO_PI * 4.0 + u_time) * sin(u_time) - cos(u_time * 0.5) * sin(st.x * TWO_PI * 4.0 + 3.0 * u_time);
    // v = smoothstep(0.0, 1.0, pow(v, 5.0));

    float h = sin(st.x * TWO_PI * 0.25 + u_time) * cos(st.y * TWO_PI * 4.0 + u_time) * sin(u_time);
    vec3 color = hsb2rgb(vec3(h, 0.9, v));
    // color = vec3(st.x, 0.9, st.y);
    // color = fract(color * 2.0);
    // color = mod(u_time, 1.0) * color;

    // float pct = plot(st, y);
    // color = (1.0-pct)*color+pct*vec3(0.0,1.0,0.0);
    // color = (1.0-pct)*color+pct*vec3(0.0,1.0,0.0);
    // vec3 color = vec3(0.0);
    // color = vec3(st.x, st.y, (1.0+sin(u_time))*0.5);
    //
    // if ( u_tex0Resolution != vec2(0.0) ){
    //     float imgAspect = u_tex0Resolution.x/u_tex0Resolution.y;
    //     vec4 img = texture2D(u_tex0,st*vec2(1.,imgAspect));
    //     color = mix(color,img.rgb,img.a);
    // }

    gl_FragColor = vec4(color,1.0);
}
