#ifdef GL_ES
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
#endif

// Reef aquarium screensaver, in the style of the early-2000s 3D aquariums
// (SereneScreen Marine Aquarium, the Windows XP Plus! tank) pushed through a
// glossy Frutiger Aero lens: clear cyan water, sunbeams, caustics, live rock,
// planted clumps, tropical fish, a bubbling aerator, and heavy post: bloom,
// depth of field, lens flare, anamorphic streaks and chromatic aberration.
//
// Passes (GlslCanvas and glslViewer both run these automatically):
//   BUFFER_0  scene in HDR, layer depth in alpha (0 far .. 1 near)
//   BUFFER_1  bloom: bright pass + horizontal blur
//   BUFFER_2  bloom: vertical blur
//   main      depth of field, bloom, flare, streak, aberration, grade
//
// Scene, back to front, per depth layer (far, mid, near):
//   rock/sand -> plant clumps -> fish; then bubbles and drifting motes.
//
// Fish sprites: assets/fish-atlas.png, built by script/pack-atlas.py
// from the cutouts in assets/fish (credits in assets/CREDITS.md).
//   browser:    loads automatically (path on the u_tex0 line below)
// Plant parts: assets/plant-atlas.png from the cutouts in assets/plants.
//   glslViewer: glslViewer 2026-12-16-aquarium.frag assets/fish-atlas.png \
//                   assets/plant-atlas.png

// ---- time & camera --------------------------------------------------------
#define TIME_SCALE 1.0
#define CAMERA_PAN 0.35     // slow auto-pan; 0.0 holds the camera still
#define CAMERA_ROLL 1.6     // gentle roll, degrees either way; 0.0 = level
#define CAMERA_ZOOM 0.14    // how far the slow push-in/pull-out zooms; 0.0 = none
#define CAMERA_DRIFT 1.0    // speed of roll and zoom relative to the pan

// ---- fish -----------------------------------------------------------------
#define FISH_COUNT 28       // up to 40
#define FISH_SIZE 1.0
#define SWIM_SPEED 1.0
#define SPECIES 6.0         // procedural: 1..6 yellow tang, clownfish, blue
                            // tang, queen angel, damselfish, butterflyfish
#define GLOSS 1.0           // Aero sheen on procedural fish

#define FISH_SPRITES 1      // 0 = procedural fish, 1 = photo sprites from u_tex0
#define ATLAS_COLS 4.0
#define ATLAS_ROWS 8.0
#define SPRITE_COUNT 23.0   // filled cells, row by row from the top left
#define SPRITE_ASPECT 2.0   // cell width / height
#define SPRITE_SCALE 1.4    // sprite length relative to a procedural fish
// per-sprite size, four cells per line, in atlas order
#define SPRITE_SIZES_0 vec4(1.0, 1.0, 1.0, 1.0)    // yellow tang, clownfish, blue tang, royal gramma
#define SPRITE_SIZES_1 vec4(1.0, 1.8, 0.55, 0.75)  // queen angel, lionfish, cherubfish, foureye butterfly
#define SPRITE_SIZES_2 vec4(0.75, 0.7, 0.85, 0.85) // banded butterfly, longsnout butterfly, rock beauty, spotted drum
#define SPRITE_SIZES_3 vec4(1.0, 0.8, 0.7, 1.25)   // squirrelfish, soldierfish, peppermint bass, rainbow parrotfish
#define SPRITE_SIZES_4 vec4(1.0, 1.05, 0.7, 0.85)  // princess, stoplight parrotfish, bluehead wrasse, sargassum trigger
#define SPRITE_SIZES_5 vec4(0.75, 0.5, 0.95, 1.0)  // smooth trunkfish, sharpnose puffer, porcupinefish, (empty)

// ---- plants ---------------------------------------------------------------
#define PLANTS 1.0
#define PLANT_DENSITY 0.75  // chance each clump spot is planted, 0..1
#define PLANT_SIZE 1.0
#define PLANT_SWAY 1.0
#define PLANT_TYPES 6.0     // 1..6: eelgrass, hairgrass, sword plant,
                            //       stem plant, sea fan, anemone
#define PLANT_SPRITES 1     // 1 = photo parts from u_tex1, 0 = procedural
#define PLANT_COLS 4.0      // plant atlas grid; cells sit on their bottom edge
#define PLANT_ROWS 4.0      // cells: 0-1 eelgrass, 2 stem-plant leaf whorl,
                            //   3 sea fan, 4-5 anemones, 6 brain coral,
                            //   7 staghorn, 8 giant clam, 9 urchin,
                            //   10 sea star, 11-12 shrimp
#define DECOR 0.35          // share of clump spots given to corals, clams,
                            // urchins, sea stars and shrimp (photo mode only)

// ---- water & light --------------------------------------------------------
#define WATER_DEEP    vec3(0.01, 0.09, 0.26)
#define WATER_SHALLOW vec3(0.08, 0.60, 0.86)
#define SAND_COLOR    vec3(0.95, 0.87, 0.68)
#define SUN_X 0.30          // where the sun sits on the surface, 0..1
#define SUN_INTENSITY 1.0
#define CAUSTICS 1.0
#define GOD_RAYS 1.0
#define FOG 1.0
#define SURFACE 1.0

// ---- set dressing ---------------------------------------------------------
#define BUBBLES 1.0
#define BUBBLE_X 0.80       // aerator position, fraction of screen width
#define BUBBLE_COUNT 36     // up to 60
#define MOTES 1.0

// ---- post -----------------------------------------------------------------
#define EXPOSURE 1.35
#define BLOOM 1.0
#define BLOOM_THRESHOLD 0.8
#define BLOOM_RADIUS 1.0
#define DOF 1.0             // depth-of-field blur strength
#define FOCUS_DEPTH 0.7     // 0 far .. 1 near
#define FLARE 1.0           // sun starburst, ghosts and halo
#define FLARE_GHOSTS 10     // round ghosts along the flare axis, up to 14
#define SPIKES 6.0          // diffraction spikes around the sun
#define STAR_FILTER 1.0     // 6-point star on every highlight (bubbles, glints)
#define LENS_DIRT 1.0       // smudges and dust on the lens, lit by the glow
#define STREAK 1.0          // anamorphic horizontal streaks
#define ABERRATION 1.0
#define GLASS 1.0           // reflection on the front pane
#define SATURATION 1.12
#define GRAIN 1.0
#define VIGNETTE 1.0

uniform vec2 u_resolution;
uniform float u_time;
uniform sampler2D u_buffer0;
uniform sampler2D u_buffer1;
uniform sampler2D u_buffer2;
uniform sampler2D u_tex0; // assets/fish-atlas.png
uniform sampler2D u_tex1; // assets/plant-atlas.png

#define TAU 6.28318530718
#define PI 3.14159265359

float T;       // scaled time
float PAN;     // camera x offset in world units
float ASPECT;  // width / height
float PX;      // one pixel in uv units
vec2 SUN;      // sun position in scene uv
float ROLL;    // camera roll, radians
float ZOOM;    // camera zoom, >= 1
vec2 FOCUS;    // point the camera rolls and zooms about, scene uv
vec2 SUN_SCREEN; // where the sun lands on screen after the camera, 0..1

mat2 rot(float a);

// screen uv (x in [0, aspect]) -> scene uv, through camera roll and zoom
vec2 toScene(vec2 uv) {
    return FOCUS + rot(ROLL) * (uv - FOCUS) / ZOOM;
}

void setup() {
    T = u_time * TIME_SCALE;
    ASPECT = u_resolution.x / u_resolution.y;
    PAN = sin(T * 0.035) * CAMERA_PAN;
    SUN = vec2(SUN_X * ASPECT, 0.985);

    // slow, incommensurate sines so roll and zoom never visibly loop.
    // ZOOM never drops below 1 + enough to hide the corners the roll swings in.
    float t = T * CAMERA_DRIFT;
    ROLL = radians(CAMERA_ROLL) * (sin(t * 0.071) * 0.7 + sin(t * 0.043 + 1.3) * 0.3);
    float coverRoll = abs(sin(radians(CAMERA_ROLL))) * (ASPECT * 0.5 + 0.5) * 2.0;
    ZOOM = 1.0 + coverRoll + CAMERA_ZOOM * (0.5 + 0.5 * sin(t * 0.053 + 0.7));
    FOCUS = vec2(ASPECT * (0.5 + 0.08 * sin(t * 0.031)), 0.45 + 0.05 * sin(t * 0.047 + 2.0));
    PX = 1.0 / (u_resolution.y * ZOOM);

    // inverse camera for the sun, so the lens flare tracks it
    vec2 ss = FOCUS + rot(-ROLL) * (SUN - FOCUS) * ZOOM;
    SUN_SCREEN = vec2(ss.x / ASPECT, ss.y);
}

// ---------------------------------------------------------------------------
// noise

float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
        f.y
    );
}

float fbm(vec2 p) {
    float sum = 0.0;
    float weight = 0.5;
    for (int i = 0; i < 5; i++) {
        sum += noise(p) * weight;
        p = mat2(1.6, 1.2, -1.2, 1.6) * p;
        weight *= 0.5;
    }
    return sum;
}

mat2 rot(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c, s, -s, c);
}

// Tileable water caustics (after the well-known Shadertoy pattern by joltz0r).
float caustic(vec2 uv) {
    float t = T * 0.5 + 23.0;
    vec2 p = mod(uv * TAU, TAU) - 250.0;
    vec2 i = p;
    float c = 1.0;
    float inten = 0.005;
    for (int n = 0; n < 5; n++) {
        float tt = t * (1.0 - 3.5 / float(n + 1));
        i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
        c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
    }
    c /= 5.0;
    c = 1.17 - pow(c, 1.4);
    return clamp(pow(abs(c), 8.0), 0.0, 1.0);
}

vec4 over(vec4 dst, vec4 src) {
    return vec4(mix(dst.rgb, src.rgb, src.a), max(dst.a, src.a));
}

// ---------------------------------------------------------------------------
// water

vec3 waterColor(vec2 uv) {
    vec3 c = mix(WATER_DEEP, WATER_SHALLOW, smoothstep(-0.15, 1.05, uv.y));
    float cx = uv.x / ASPECT - SUN_X;
    c *= 0.80 + 0.25 * exp(-cx * cx * 5.0);
    return c;
}

// beams fanning down from the sun
float godRays(vec2 uv) {
    vec2 d = uv - SUN;
    float a = atan(d.x, -d.y);
    float r = smoothstep(0.35, 0.95, noise(vec2(a * 12.0, T * 0.12))) * 0.65
            + smoothstep(0.45, 0.95, noise(vec2(a * 31.0 + 5.0, T * 0.21))) * 0.35;
    return r * exp(-length(d) * 1.1) * (0.5 + 0.5 * uv.y);
}

vec3 background(vec2 uv) {
    vec3 col = waterColor(uv);
    col += vec3(0.55, 0.88, 1.0) * godRays(uv) * 0.55 * GOD_RAYS;

    // underside of the surface: a bright, wobbling mirror
    float surfY = 0.945 + (noise(vec2(uv.x * 5.0 + PAN + T * 0.3, T * 0.2)) - 0.5) * 0.03;
    float above = smoothstep(surfY - PX * 2.0, surfY + PX * 2.0, uv.y);
    vec3 mirror = mix(WATER_SHALLOW * 1.3, vec3(0.9, 1.0, 1.0),
                      0.25 + 0.9 * caustic(vec2((uv.x + PAN) * 1.2, uv.y * 6.0)));
    col = mix(col, mirror, above * SURFACE);
    col += vec3(0.5, 0.9, 1.0) * exp(-abs(uv.y - surfY) * 60.0) * 0.35 * SURFACE;

    // the sun blazing through the surface
    vec2 sd = (uv - SUN) * vec2(1.0, 2.2);
    float sl = length(sd);
    col += vec3(1.0, 0.97, 0.88) * (exp(-sl * 14.0) * 4.0 + exp(-sl * 3.0) * 0.2) * SUN_INTENSITY;
    return col;
}

// ---------------------------------------------------------------------------
// ground: three layers (k = 0 far, 1 mid, 2 near)

// base, amp, clump, parallax
vec4 layerCfg(float k) {
    if (k < 0.5) return vec4(0.30, 0.28, 0.0, 0.3);   // continuous back wall
    if (k < 1.5) return vec4(0.04, 0.36, 0.5, 0.6);   // rock piles on sand
    return vec4(-0.06, 0.30, 0.62, 0.95);             // foreground boulders
}

float reefHeight(float px, float k) {
    vec4 c = layerCfg(k);
    float depth = k * 0.5;
    float ridge = fbm(vec2(px * mix(2.0, 3.5, depth) + k * 17.3, k * 3.1));
    float piles = smoothstep(c.z, c.z + 0.3, noise(vec2(px * 2.8 + k * 5.7, k * 3.7 + 0.5)));
    float h = c.x + c.y * mix(ridge, piles * (0.4 + ridge), step(0.001, c.z));
    h += max(0.0, noise(vec2(px * 0.8 + k * 11.0, k + 4.0)) - 0.6) * c.y * 1.5;
    return h;
}

float sandHeight(float px) { return 0.10 + (noise(vec2(px * 2.5, 1.0)) - 0.5) * 0.06; }
float bankHeight(float px) { return 0.03 + (noise(vec2(px * 3.1, 7.0)) - 0.5) * 0.04; }

float groundHeight(float px, float k) {
    float h = reefHeight(px, k);
    if (k > 0.5 && k < 1.5) h = max(h, sandHeight(px));
    if (k > 1.5) h = max(h, bankHeight(px));
    return h;
}

vec4 rock(vec2 uv, float k) {
    float depth = k * 0.5;
    float px = uv.x + PAN * layerCfg(k).w;
    float h = reefHeight(px, k);
    float inside = smoothstep(-PX, PX, h - uv.y);
    if (inside <= 0.0) return vec4(0.0);

    float rim = h - uv.y;
    vec2 rp = vec2(px, uv.y) * mix(9.0, 16.0, depth);
    float tex = fbm(rp + k * 9.0);
    float bump = (fbm(rp + k * 9.0 + vec2(0.0, 0.12)) - tex) * 6.0;
    float cavity = smoothstep(0.25, 0.6, tex);

    // live rock: dusty mauve and ochre, tinted with coralline algae...
    vec3 c = mix(vec3(0.46, 0.36, 0.36), vec3(0.86, 0.68, 0.52), tex);
    c = mix(c, vec3(0.80, 0.42, 0.62), smoothstep(0.45, 0.75, noise(rp * 0.6 + 7.0)) * 0.55);
    c = mix(c, vec3(0.48, 0.34, 0.70), smoothstep(0.55, 0.8, noise(rp * 0.5 + 31.0)) * 0.45);

    // ...and dotted with small polyps
    vec2 cp = rp * 4.0;
    float ch = hash(floor(cp) + k);
    float dt = smoothstep(0.32, 0.18, length(fract(cp) - 0.5)) * step(0.91, ch);
    vec3 polyp = ch > 0.97 ? vec3(1.0, 0.55, 0.25) : ch > 0.94 ? vec3(0.45, 1.0, 0.6) : vec3(1.0, 0.5, 0.75);
    c = mix(c, polyp * 1.3, dt * smoothstep(0.02, 0.0, -bump));

    float lit = smoothstep(0.08, 0.0, rim);
    c *= (0.30 + 0.70 * cavity) * (0.85 + 0.8 * clamp(bump, -0.4, 0.6)) + 0.35 * lit;
    c *= 0.75 + 0.50 * uv.y;
    c *= vec3(0.82, 0.95, 1.05);
    c += vec3(0.7, 0.95, 1.0) * caustic(vec2(px, uv.y) * mix(2.0, 3.2, depth))
       * CAUSTICS * 0.6 * (0.3 + 0.7 * max(lit, clamp(bump * 2.0, 0.0, 1.0)));

    c = mix(c, waterColor(uv), mix(0.62, 0.05, depth) * FOG);
    return vec4(c, inside);
}

// sand floor (mid layer) or the foreground bank (near layer)
vec4 sand(vec2 uv, float k) {
    float px = uv.x + PAN * layerCfg(k).w;
    float h = k > 1.5 ? bankHeight(px) : sandHeight(px);
    float inside = smoothstep(-PX, PX, h - uv.y);
    if (inside <= 0.0) return vec4(0.0);

    float ripple = noise(vec2(px * 40.0 + noise(vec2(px * 6.0, uv.y * 20.0)) * 3.0, uv.y * 8.0));
    vec3 c = SAND_COLOR * (0.62 + 0.25 * ripple);
    c *= 0.65 + 0.35 * smoothstep(h - 0.12, h, uv.y);
    c *= vec3(0.85, 0.96, 1.05);
    c += vec3(0.75, 0.97, 1.0) * caustic(vec2(px * 2.2, uv.y * 7.0)) * 1.1 * CAUSTICS;
    c = mix(c, waterColor(uv), (k > 1.5 ? 0.04 : 0.18) * FOG);
    return vec4(c, inside);
}

// ---------------------------------------------------------------------------
// plants
//
// Plants grow in clumps. Each layer has a row of clump spots; a spot is
// planted with PLANT_DENSITY chance, picks a type, a size, and roots on the
// ground (sand or rock) of its own layer. Every stem bends with a shared
// travelling current, so a clump sways together.

float plantMaxH(float t) {
    if (t < 0.5) return 0.30;   // eelgrass
    if (t < 1.5) return 0.07;   // hairgrass
    if (t < 2.5) return 0.17;   // sword plant
    if (t < 3.5) return 0.22;   // stem plant
    if (t < 4.5) return 0.20;   // sea fan
    if (t < 5.5) return PLANT_SPRITES > 0 ? 0.13 : 0.065;   // anemone
    if (t < 6.5) return 0.19;   // brain coral
    if (t < 7.5) return 0.26;   // staghorn coral
    if (t < 8.5) return 0.20;   // giant clam (wide: its cell is mostly empty above)
    if (t < 9.5) return 0.13;   // urchin
    if (t < 10.5) return 0.12;  // sea star
    return 0.11;                // shrimp
}

float plantSpread(float t) {
    if (t < 0.5) return 0.035;
    if (t < 1.5) return 0.07;
    if (t < 2.5) return 0.02;
    if (t < 3.5) return 0.03;
    if (t < 4.5) return 0.02;
    return 0.025;
}

// A curved blade rooted at base, rising H, leaning out, swaying.
// leafy 0 = ribbon tapering w0 -> w1; 1 = leaf of max width w0 on a w1 stalk.
// Returns (coverage, position along blade 0..1, signed offset / half-width).
vec3 blade(vec2 p, vec2 base, float H, float lean, float phase, float w0, float w1,
           float leafy, float swayAmt) {
    float sv = (p.y - base.y) / H;
    if (sv < 0.0 || sv > 1.0) return vec3(0.0);
    float sway = sin(T * 0.9 + phase + sv * 2.2) * swayAmt * sv * sv * PLANT_SWAY;
    float x = base.x + H * (lean * sv * (0.6 + 0.4 * sv) + sway);

    float ribbon = mix(w0, w1, sv) * sqrt(max(0.0, 1.0 - pow(sv, 8.0)));
    float leaf = w0 * pow(max(0.0, sin(PI * clamp((sv - 0.12) / 0.88, 0.0, 1.0))), 0.7)
               + w1 * (1.0 - smoothstep(0.1, 0.2, sv));
    float w = mix(ribbon, leaf, leafy);
    float dxdy = lean * (0.6 + 0.8 * sv);
    w *= sqrt(1.0 + dxdy * dxdy);

    float dx = p.x - x;
    float a = smoothstep(w + PX, w - PX, abs(dx));
    return vec3(a, sv, dx / max(w, 1e-4));
}

// A photo part from the plant atlas, standing on base, H tall, H * wScale
// wide. It bends with the same current as the procedural blades; wobble adds
// a rippling motion (anemone tentacles).
vec4 plantSprite(vec2 p, float cell, vec2 base, float H, float wScale, float phase,
                 float swayAmt, float flip, float wobble) {
    float v = (p.y - base.y) / H;
    if (v < 0.0 || v > 1.0) return vec4(0.0);
    float u = (p.x - base.x) / (H * wScale);
    u -= sin(T * 0.9 + phase + v * 2.2) * swayAmt * v * v * PLANT_SWAY;
    u += sin(v * 16.0 - T * 2.2 + phase) * 0.012 * wobble * v;
    u = u * flip + 0.5;
    if (u < 0.0 || u > 1.0) return vec4(0.0);
    vec2 c = clamp(vec2(u, v), 0.003, 0.997);
    float col = mod(cell, PLANT_COLS);
    float row = floor(cell / PLANT_COLS);
    return texture2D(u_tex1, vec2((col + c.x) / PLANT_COLS, 1.0 - (row + 1.0 - c.y) / PLANT_ROWS));
}

// Stem plant: a thin procedural stem carrying photo leaf whorls at its nodes.
vec4 stemPlant(vec2 p, vec2 base, float H, float lean, float phase, float s, float id) {
    vec4 acc = vec4(0.0);
    vec3 b = blade(p, base, H, lean, phase, 0.0016 * s, 0.0012 * s, 0.0, 0.12);
    acc = over(acc, vec4(vec3(0.20, 0.32, 0.12), b.x));

    float leafH = 0.04 * s;
    float nodes = max(2.0, floor(H / (leafH * 0.5)));
    float sv = (p.y - base.y) / H;
    float n0 = floor(sv * nodes);
    for (int m = 0; m < 3; m++) {
        float node = n0 - float(m);
        if (node < 1.0 || node > nodes) continue;
        float nv = node / nodes;
        float sway = sin(T * 0.9 + phase + nv * 2.2) * 0.12 * nv * nv * PLANT_SWAY;
        vec2 at = vec2(base.x + H * (lean * nv * (0.6 + 0.4 * nv) + sway), base.y + nv * H);
        float lh = leafH * (1.0 - 0.45 * nv);       // smaller whorls toward the tip
        float flip = mod(node, 2.0) < 0.5 ? 1.0 : -1.0;
        vec4 l = plantSprite(p, 2.0, at - vec2(0.0, lh * 0.35), lh, 1.0, phase + node, 0.05, flip, 0.0);
        acc = over(acc, l);
    }
    // cabomba is olive in the photo: push it toward aquarium green or red
    bool red = hash(vec2(id, 11.0)) > 0.55;
    acc.rgb *= red ? vec3(2.0, 0.8, 0.6) : vec3(1.0, 1.65, 0.85);
    return acc;
}

vec4 seaFan(vec2 p, vec2 base, float R, float s, float id) {
    vec2 d = rot(sin(T * 0.6 + id) * 0.06 * PLANT_SWAY) * (p - base);
    float r = length(d) / R;
    float a = atan(d.x, d.y);                            // 0 = straight up
    float edge = (0.55 + 0.45 * cos(a * 1.2)) * (0.9 + 0.2 * noise(vec2(a * 4.0, id)));
    if (r > edge || abs(a) > 1.25 || d.y < -0.005) return vec4(0.0);

    // branches double in number as they spread out: forks
    float K = 3.0 * exp2(floor(r * 3.2));
    float u = a / 2.5 * K + 0.5 + (noise(vec2(r * 6.0, id)) - 0.5) * 0.6;
    float arc = abs(fract(u) - 0.5) / K * 2.5 * r * R;
    float bw = mix(0.003, 0.0012, r) * s;
    float br = smoothstep(bw + PX, bw - PX, arc);
    // fine mesh between branches
    float mesh = smoothstep(0.55, 1.0, abs(sin(r * R * 300.0 / s))) * 0.45;
    float alpha = max(br, mesh) * smoothstep(edge, edge - 0.04, r);

    vec3 c = hash(vec2(id, 5.0)) > 0.5 ? vec3(0.70, 0.22, 0.80) : vec3(1.0, 0.42, 0.22);
    c *= 0.7 + 0.6 * r;
    return vec4(c, alpha);
}

vec4 drawClump(vec2 p, float type, float id, float cx, vec3 g, float spread,
               float maxH, float s, vec2 uv) {
    vec4 acc = vec4(0.0);

#if PLANT_SPRITES
    if (type > 5.5) {
        // decor: one photo creature or coral head sitting on the ground
        float cell = type + (type > 10.5 && hash(vec2(id, 13.0)) > 0.5 ? 1.0 : 0.0);
        float flip = hash(vec2(id, 7.0)) > 0.5 ? 1.0 : -1.0;
        float H = maxH * mix(0.8, 1.15, hash(vec2(id, 8.0)));
        float sway = type > 6.5 && type < 7.5 ? 0.02 : 0.0;          // staghorn barely moves
        float wobble = type > 10.5 ? 0.6 : 0.0;                       // shrimp antennae
        acc = plantSprite(p, cell, vec2(cx, g.y - 0.01 * s), H, 1.0, -cx * 7.0, sway, flip, wobble);
        acc.rgb *= 0.8 + 0.4 * smoothstep(g.y, g.y + H, p.y);
        return acc;
    }
    {
        // eelgrass: 3 tall clumps; hairgrass: 5 short squat ones; the sword
        // slot becomes a wide wavy Vallisneria spiralis stand (no free sword
        // leaf photo yet); stem plant: 4 stems; sea fan: 1-2; anemone: one
        int count = type < 0.5 ? 3 : type < 1.5 ? 5 : type < 2.5 ? 4 : type < 3.5 ? 4 : type < 4.5 ? 2 : 1;
        for (int j = 0; j < 5; j++) {
            if (j >= count) break;
            float fj = float(j);
            float h1 = hash(vec2(id, fj + 0.5));
            float h2 = hash(vec2(id + 3.1, fj));
            float h3 = hash(vec2(fj, id + 7.7));
            float t = count == 1 ? 0.0 : h1 * 2.0 - 1.0;
            float bx = cx + t * spread;
            float by = g.y + t * (g.z - g.x) * 0.5 + t * t * ((g.z + g.x) * 0.5 - g.y) - 0.008 * s;
            float H = maxH * mix(0.6, 1.0, h2);
            float phase = -bx * 7.0 + h3;
            float flip = h3 > 0.5 ? 1.0 : -1.0;

            vec4 l;
            if (type < 0.5) {
                l = plantSprite(p, 0.0, vec2(bx, by), H, 1.4, phase, 0.12, flip, 0.0);
                l.rgb *= vec3(0.95, 1.35, 0.85);
                l.a = min(1.0, l.a * 1.3);
            } else if (type > 1.5 && type < 2.5) {
                l = plantSprite(p, 1.0, vec2(bx, by), H, 1.6, phase, 0.1, flip, 0.0);
                l.rgb *= vec3(1.2, 1.7, 1.0);
                l.a = min(1.0, l.a * 1.3);
            } else if (type < 1.5) {
                l = plantSprite(p, h3 > 0.5 ? 0.0 : 1.0, vec2(bx, by), H, 1.4, phase, 0.2, flip, 0.0);
                l.rgb *= vec3(0.9, 1.15, 0.8);
            } else if (type < 3.5) {
                l = stemPlant(p, vec2(bx, by), H, t * 0.3 + (h3 - 0.5) * 0.15, phase, s, id);
            } else if (type < 4.5) {
                if (fj > 0.5 && h1 > 0.5) break;
                l = plantSprite(p, 3.0, vec2(bx, by), H, 1.0, phase, 0.04, flip, 0.0);
                if (hash(vec2(id, 5.0)) > 0.5) l.rgb *= vec3(1.35, 0.75, 0.6);   // warmer colony
            } else {
                l = plantSprite(p, h3 > 0.5 ? 4.0 : 5.0, vec2(cx, by), maxH, 1.0, phase, 0.08, flip, 1.0);
            }
            acc = over(acc, l);
        }
        acc.rgb *= 0.75 + 0.45 * smoothstep(g.y, g.y + maxH, p.y);   // lit from above
        return acc;
    }
#endif

    if (type > 3.5 && type < 4.5) {
        for (int j = 0; j < 2; j++) {
            float fj = float(j);
            if (fj > 0.5 && hash(vec2(id, 3.0)) > 0.5) break;
            float bx = cx + (fj - 0.5) * spread * 2.0;
            acc = over(acc, seaFan(p, vec2(bx, g.y - 0.004), maxH * mix(0.7, 1.0, hash(vec2(id, fj))), s, id + fj));
        }
        return acc;
    }

    if (type > 4.5) {
        // anemone: a soft mound under the tentacles
        vec2 m = (p - vec2(cx, g.y)) / vec2(spread * 1.1, maxH * 0.35);
        float mound = smoothstep(1.0 + PX * 40.0, 1.0 - PX * 40.0, length(m));
        acc = over(acc, vec4(vec3(0.75, 0.55, 0.40) * (0.6 + 0.4 * m.y), mound));
    }

    int count = type < 0.5 ? 9 : type < 1.5 ? 16 : type < 2.5 ? 10 : type < 3.5 ? 4 : 18;
    for (int j = 0; j < 18; j++) {
        if (j >= count) break;
        float fj = float(j);
        float h1 = hash(vec2(id, fj + 0.5));
        float h2 = hash(vec2(id + 3.1, fj));
        float h3 = hash(vec2(fj, id + 7.7));

        float t = type > 4.5 ? (fj / float(count - 1)) * 2.0 - 1.0 + (h1 - 0.5) * 0.1 : h1 * 2.0 - 1.0;
        float bx = cx + t * spread * (type > 4.5 ? 0.7 : 1.0);
        // ground under this stem: quadratic through left, centre, right
        float by = g.y + t * (g.z - g.x) * 0.5 + t * t * ((g.z + g.x) * 0.5 - g.y) - 0.006 * s;
        float H = maxH * mix(0.45, 1.0, h2);
        float phase = -bx * 7.0 + h3;

        vec3 b;
        vec3 c;
        float alpha = 1.0;
        if (type < 0.5) {            // eelgrass: tall translucent ribbons
            b = blade(p, vec2(bx, by), H, t * 0.25 + (h3 - 0.5) * 0.2, phase, 0.006 * s, 0.004 * s, 0.0, 0.18);
            c = mix(vec3(0.08, 0.35, 0.12), vec3(0.45, 0.82, 0.25), b.y);
            c *= 0.8 + 0.4 * (1.0 - abs(b.z));
            alpha = 0.9;
        } else if (type < 1.5) {     // hairgrass: fine, fanned tufts
            b = blade(p, vec2(bx, by), H, t * 0.9 + (h3 - 0.5) * 0.3, phase, 0.0025 * s, 0.001 * s, 0.0, 0.25);
            c = mix(vec3(0.05, 0.28, 0.08), vec3(0.35, 0.75, 0.2), b.y);
        } else if (type < 2.5) {     // sword plant: broad fanned leaves, midrib, veins
            b = blade(p, vec2(bx, by), H, t * 0.9 + (h3 - 0.5) * 0.4, phase, 0.013 * s, 0.0015 * s, 1.0, 0.08);
            c = mix(vec3(0.12, 0.42, 0.12), vec3(0.42, 0.85, 0.28), b.y);
            c *= 0.7 + 0.3 * smoothstep(0.0, 0.18, abs(b.z));
            c *= 0.9 + 0.1 * step(0.5, fract(b.y * 14.0 - abs(b.z) * 1.5));
            c *= 0.85 + 0.25 * step(0.0, b.z * sign(t + 0.001));
        } else if (type < 3.5) {     // stem plant: herringbone leaflets
            b = blade(p, vec2(bx, by), H, t * 0.3 + (h3 - 0.5) * 0.15, phase, 0.014 * s, 0.007 * s, 0.0, 0.12);
            float n = H / (0.011 * s);
            float leaflet = step(fract(b.y * n - abs(b.z) * 0.6), 0.45);
            alpha = max(step(abs(b.z), 0.12), leaflet);
            bool red = hash(vec2(id, 11.0)) > 0.55;
            c = red ? mix(vec3(0.45, 0.10, 0.08), vec3(1.0, 0.38, 0.28), b.y)
                    : mix(vec3(0.12, 0.40, 0.10), vec3(0.62, 0.92, 0.30), b.y);
        } else {                     // anemone: wavy tentacles with glowing tips
            b = blade(p, vec2(bx, by), H, t * 1.4, phase * 3.0 + T * 1.3, 0.0045 * s, 0.0038 * s, 0.0, 0.35);
            c = mix(vec3(0.85, 0.72, 0.52), vec3(1.0, 0.45, 0.8) * 1.8, smoothstep(0.6, 1.0, b.y));
        }

        if (b.x <= 0.0) continue;
        c *= 0.6 + 0.55 * b.y;                      // lit from above
        acc = over(acc, vec4(c, b.x * alpha));
    }
    return acc;
}

vec4 plants(vec2 uv, float k) {
    float depth = k * 0.5;
    float px = uv.x + PAN * layerCfg(k).w;
    float W = mix(0.30, 0.17, depth);           // clump spacing
    float cell = floor(px / W);
    float scale = mix(0.45, 1.0, depth) * PLANT_SIZE;
    vec4 acc = vec4(0.0);

    for (int n = -2; n <= 2; n++) {
        float id = cell + float(n);
        if (hash(vec2(id, k * 7.1 + 1.3)) > PLANT_DENSITY) continue;
        float ht = hash(vec2(id, k * 3.3 + 2.0));
        float type = floor(ht * clamp(PLANT_TYPES, 1.0, 6.0));
#if PLANT_SPRITES
        if (ht < DECOR) type = 6.0 + floor(ht / DECOR * 6.0);
        else type = floor((ht - DECOR) / (1.0 - DECOR) * clamp(PLANT_TYPES, 1.0, 6.0));
#endif
        float s = scale * mix(0.7, 1.35, hash(vec2(id, k + 9.0)));
        float cx = (id + 0.2 + 0.6 * hash(vec2(id, k + 4.0))) * W;
        float maxH = plantMaxH(type) * s;
        float spread = plantSpread(type) * s;

        if (abs(px - cx) > spread + maxH * 0.9 + 0.02) continue;
        float gC = groundHeight(cx, k);
        if (uv.y < gC - 0.06 || uv.y > gC + maxH * 1.1 + 0.04) continue;
        vec3 g = vec3(groundHeight(cx - spread, k), gC, groundHeight(cx + spread, k));

        acc = over(acc, drawClump(vec2(px, uv.y), type, id + k * 101.0, cx, g, spread, maxH, s, uv));
    }
    if (acc.a <= 0.0) return acc;

    acc.rgb *= vec3(0.85, 0.96, 1.05);
    acc.rgb += vec3(0.6, 0.95, 1.0) * caustic(vec2(px, uv.y) * 3.5) * 0.35 * CAUSTICS;
    acc.rgb += vec3(0.5, 1.0, 0.6) * godRays(uv) * 0.6 * GOD_RAYS;   // backlit leaves
    acc.rgb = mix(acc.rgb, waterColor(uv), mix(0.6, 0.03, depth) * FOG);
    acc.a *= PLANTS;
    return acc;
}

// ---------------------------------------------------------------------------
// fish

vec2 speciesShape(float sp) {
    if (sp < 0.5) return vec2(0.36, 0.31);   // yellow tang
    if (sp < 1.5) return vec2(0.38, 0.17);   // clownfish
    if (sp < 2.5) return vec2(0.38, 0.23);   // blue tang
    if (sp < 3.5) return vec2(0.34, 0.33);   // queen angel
    if (sp < 4.5) return vec2(0.36, 0.20);   // damselfish
    return vec2(0.34, 0.29);                 // butterflyfish
}

// part: 0 body, 1 fin, 2 tail
vec3 speciesColor(float sp, vec2 b, vec2 r, float part) {
    vec2 n = b / r;
    if (sp < 0.5) {
        vec3 c = vec3(1.0, 0.84, 0.06);
        if (part < 0.5 && length((b - vec2(-r.x * 0.8, 0.0)) / vec2(0.05, 0.02)) < 1.0) c = vec3(1.0);
        return c;
    }
    if (sp < 1.5) {
        vec3 c = vec3(1.0, 0.42, 0.04);
        if (part > 0.5) return c;
        float bend = n.y * n.y * 0.04;
        float d = min(abs(b.x - 0.24 + bend), min(abs(b.x - 0.0 + bend), abs(b.x + 0.27 + bend)));
        if (d < 0.055) c = vec3(1.0);
        else if (d < 0.075) c = vec3(0.05);
        return c;
    }
    if (sp < 2.5) {
        if (part > 1.5) return vec3(1.0, 0.82, 0.08);
        vec3 c = vec3(0.08, 0.30, 0.95);
        float swoosh = abs(n.y - 0.25 - 0.35 * sin(n.x * 2.2 + 0.4));
        if ((swoosh < 0.22 && n.x < 0.65) || n.y > 0.85) c = vec3(0.03, 0.04, 0.12);
        return c;
    }
    if (sp < 3.5) {
        vec3 c = mix(vec3(0.15, 0.55, 0.85), vec3(1.0, 0.82, 0.12), smoothstep(0.1, -0.9, n.x + n.y * 0.2));
        if (part > 1.5) return vec3(1.0, 0.85, 0.1);
        if (part > 0.5) return mix(vec3(0.1, 0.35, 0.9), vec3(1.0, 0.85, 0.15), 0.35);
        return c;
    }
    if (sp < 4.5) {
        return part > 1.5 ? vec3(0.2, 0.65, 1.0) : vec3(0.04, 0.42, 1.0);
    }
    vec3 c = mix(vec3(1.0, 0.97, 0.90), vec3(1.0, 0.85, 0.15), smoothstep(0.0, -0.6, n.x));
    if (part > 0.5) return vec3(1.0, 0.82, 0.12);
    if (abs(b.x - r.x * 0.55) < 0.035) c = vec3(0.05);
    if (length(b - vec2(-r.x * 0.55, r.y * 0.45)) < 0.05) c = vec3(0.05);
    return c;
}

vec4 proceduralFish(vec2 q, float sp, float aa) {
    vec2 r = speciesShape(sp);
    vec2 b = q - vec2(0.08, 0.0);
    float ry = r.y * (1.0 - 0.3 * smoothstep(0.0, r.x, b.x));
    float dBody = (length(b / vec2(r.x, ry)) - 1.0) * ry;

    vec2 t = b + vec2(r.x - 0.05, 0.0);
    float tailLen = 0.22;
    float dTail = max(abs(t.y) - (0.04 - t.x * 0.8), max(t.x, -t.x - tailLen));
    bool forked = sp < 0.5 || (sp > 1.5 && sp < 2.5) || (sp > 3.5 && sp < 4.5);
    if (forked) dTail = max(dTail, -(length(t - vec2(-tailLen - 0.04, 0.0)) - 0.09));

    float finH = (sp > 0.5 && sp < 1.5) ? 1.25 : (sp > 4.5 || sp < 0.5 || (sp > 2.5 && sp < 3.5)) ? 1.55 : 1.3;
    float dFin = (length((b + vec2(0.1, 0.0)) / vec2(r.x * 0.72, r.y * finH)) - 1.0) * r.y;

    float d = min(dBody, min(dTail, dFin));
    float alpha = smoothstep(aa, -aa, d);
    if (alpha <= 0.0) return vec4(0.0);

    float part = dBody < 0.0 ? 0.0 : (dTail < dFin ? 2.0 : 1.0);
    vec3 col = speciesColor(sp, b, r, part);
    vec2 n = b / r;
    if (part < 0.5) {
        col *= 0.72 + 0.38 * smoothstep(-1.0, 0.8, n.y);
        col *= 0.75 + 0.25 * smoothstep(0.0, -0.05, dBody);
        float gl = 1.0 - length((b - vec2(0.03, r.y * 0.42)) / vec2(r.x * 0.6, r.y * 0.2));
        col += vec3(0.9, 1.0, 1.0) * smoothstep(0.0, 0.7, gl) * 0.9 * GLOSS;

        vec2 e = b - vec2(r.x * 0.6, r.y * 0.18);
        float er = 0.045;
        col = mix(col, vec3(0.9, 0.85, 0.6), smoothstep(er + aa, er - aa, length(e)));
        col = mix(col, vec3(0.02), smoothstep(er * 0.7 + aa, er * 0.7 - aa, length(e)));
        col = mix(col, vec3(1.5), smoothstep(er * 0.3, 0.0, length(e - vec2(-0.012, 0.014))));
    } else {
        col *= 0.8 * (0.8 + 0.2 * sin(atan(t.y, t.x) * 18.0));
        alpha *= 0.85;
    }
    return vec4(col, alpha);
}

vec4 spriteFish(vec2 q, float sp) {
    vec2 suv = vec2(q.x / SPRITE_SCALE + 0.5, q.y / SPRITE_SCALE * SPRITE_ASPECT + 0.5);
    if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) return vec4(0.0);
    suv = clamp(suv, 0.004, 0.996);   // stay off neighbouring cells
    float col = mod(sp, ATLAS_COLS);
    float row = floor(sp / ATLAS_COLS);
    vec2 auv = vec2((col + suv.x) / ATLAS_COLS, 1.0 - (row + 1.0 - suv.y) / ATLAS_ROWS);
    vec4 s = texture2D(u_tex0, auv);
    // photos are lit already: just a touch of top light and sheen
    s.rgb *= 0.85 + 0.3 * smoothstep(-0.25, 0.25, q.y);
    return s;
}

float spriteSize(float sp) {
    float line = floor(sp / 4.0);
    vec4 v = line < 0.5 ? SPRITE_SIZES_0 : line < 1.5 ? SPRITE_SIZES_1 : line < 2.5 ? SPRITE_SIZES_2
           : line < 3.5 ? SPRITE_SIZES_3 : line < 4.5 ? SPRITE_SIZES_4 : SPRITE_SIZES_5;
    vec4 pick = vec4(equal(vec4(mod(sp, 4.0)), vec4(0.0, 1.0, 2.0, 3.0)));
    return dot(v, pick);
}

vec4 drawFish(vec2 uv, float id, float depth, float par) {
#if FISH_SPRITES
    float sp = floor(hash(vec2(id, 7.7)) * SPRITE_COUNT);
    float kind = 0.0;
#else
    float sp = floor(hash(vec2(id, 7.7)) * clamp(SPECIES, 1.0, 6.0));
    float kind = sp;
#endif
    float dir = hash(vec2(id, 9.2)) > 0.5 ? 1.0 : -1.0;

    float size = mix(0.045, 0.12, depth) * FISH_SIZE * mix(0.8, 1.2, hash(vec2(id, 1.1)));
#if FISH_SPRITES
    size *= spriteSize(sp);
#else
    if (kind > 3.5 && kind < 4.5) size *= 0.65;
    if (kind > 2.5 && kind < 3.5) size *= 1.2;
#endif

    float pace = mix(0.5, 1.1, hash(vec2(id, 2.2))) * SWIM_SPEED;
    float speed = pace * size * 0.9;
    float margin = 0.3;
    float span = ASPECT + margin * 2.0;
    float x = mod(hash(vec2(id, 3.3)) * span + dir * T * speed - PAN * par, span) - margin;

    float bobRate = mix(0.25, 0.5, hash(vec2(id, 5.5)));
    float bobPhase = hash(vec2(id, 6.6)) * TAU;
    float y = mix(0.24, 0.86, hash(vec2(id, 4.4))) + sin(T * bobRate + bobPhase) * 0.04;

    vec2 q = (uv - vec2(x, y)) / size;
    if (dot(q, q) > 0.6) return vec4(0.0);
    q.x *= dir;
    q = rot(cos(T * bobRate + bobPhase) * 0.18) * q;

    // tail beat: a travelling wave that grows toward the tail
    float beat = T * pace * 9.0 + bobPhase * 3.0;
    q.y -= sin(beat - q.x * 5.0) * 0.07 * smoothstep(0.15, -0.6, q.x);

#if FISH_SPRITES
    vec4 f = spriteFish(q, sp);
#else
    vec4 f = proceduralFish(q, kind, PX * 1.5 / size);
#endif
    if (f.a <= 0.0) return vec4(0.0);

    f.rgb *= 1.0 + 0.6 * caustic(uv * 2.5) * CAUSTICS * smoothstep(-0.15, 0.25, q.y);
    f.rgb *= vec3(0.9, 0.97, 1.03);
    f.rgb = mix(f.rgb, waterColor(uv), mix(0.55, 0.02, depth) * FOG);
    return f;
}

vec4 fishLayer(vec2 uv, float k) {
    vec4 acc = vec4(0.0);
    for (int i = 0; i < 40; i++) {
        if (i >= FISH_COUNT) break;
        float id = float(i);
        if (floor(hash(vec2(id, 0.5)) * 3.0) != k) continue;
        acc = over(acc, drawFish(uv, id, k * 0.5, layerCfg(k).w));
    }
    return acc;
}

// ---------------------------------------------------------------------------
// bubbles & motes

vec4 bubbles(vec2 uv) {
    float px = uv.x + PAN * 0.6;
    float bx = BUBBLE_X * ASPECT;
    float by = sandHeight(bx) - 0.01;
    vec4 acc = vec4(0.0);

    // aerator stone
    vec2 s = (vec2(px, uv.y) - vec2(bx, by)) / vec2(0.035, 0.018);
    float stone = smoothstep(1.0 + PX * 60.0, 1.0 - PX * 60.0, length(s));
    acc = over(acc, vec4(vec3(0.30, 0.32, 0.36) * (0.7 + 0.3 * s.y), stone));

    for (int i = 0; i < 60; i++) {
        if (i >= BUBBLE_COUNT) break;
        float fi = float(i);
        float rise = mix(0.10, 0.20, hash(vec2(fi, 1.3)));
        float y = by + fract(hash(vec2(fi, 2.7)) + T * rise) * (0.98 - by);
        float r = mix(0.004, 0.011, hash(vec2(fi, 5.1))) * (1.0 + y * 0.6);
        float x = bx
                + sin(y * 14.0 + fi * 2.1 + T * 1.5) * 0.012 * smoothstep(by, 0.4, y)
                + (hash(vec2(fi, 8.0)) - 0.5) * 0.05 * y;

        vec2 p = vec2(px, uv.y) - vec2(x, y);
        float dl = length(p);
        if (dl > r + PX * 2.0) continue;

        float inside = smoothstep(r + PX, r - PX, dl);
        float ring = smoothstep(r * 0.55, r, dl);
        float spec = smoothstep(r * 0.35, r * 0.05, length(p - vec2(-0.35, 0.38) * r));
        float a = (inside * (0.10 + 0.55 * ring) + spec) * smoothstep(0.98, 0.9, y) * BUBBLES;
        acc = over(acc, vec4(mix(vec3(0.75, 0.97, 1.0) * 1.2, vec3(2.5), spec), clamp(a, 0.0, 1.0)));
    }
    return acc;
}

float motes(vec2 uv, float scale, float speed, float par) {
    vec2 mp = vec2(uv.x + PAN * par, uv.y) * scale + vec2(0.0, T * speed);
    mp.x += sin(mp.y * 0.7 + T * 0.3) * 0.3;
    vec2 id = floor(mp);
    vec2 f = fract(mp) - 0.5;
    vec2 o = (vec2(hash(id), hash(id + 7.0)) - 0.5) * 0.7;
    return smoothstep(0.07, 0.0, length(f - o)) * step(0.72, hash(id + 3.0));
}

// ---------------------------------------------------------------------------
// scene pass: HDR colour, depth in alpha

vec4 scene(vec2 fragCoord) {
    vec2 uv = toScene(fragCoord / u_resolution.y);   // x in [0, aspect], y in [0, 1]
    vec3 col = background(uv);
    float dep = 0.0;
    vec4 l;

    // far
    l = rock(uv, 0.0);    col = mix(col, l.rgb, l.a); dep = mix(dep, 0.1, l.a);
    l = plants(uv, 0.0);  col = mix(col, l.rgb, l.a); dep = mix(dep, 0.1, l.a);
    l = fishLayer(uv, 0.0); col = mix(col, l.rgb, l.a); dep = mix(dep, 0.15, l.a);
    // mid
    l = sand(uv, 1.0);    col = mix(col, l.rgb, l.a); dep = mix(dep, 0.4 + 0.4 * (0.12 - uv.y), l.a);
    l = rock(uv, 1.0);    col = mix(col, l.rgb, l.a); dep = mix(dep, 0.5, l.a);
    l = plants(uv, 1.0);  col = mix(col, l.rgb, l.a); dep = mix(dep, 0.5, l.a);
    l = bubbles(uv);      col = mix(col, l.rgb, l.a); dep = mix(dep, 0.6, l.a);
    l = fishLayer(uv, 1.0); col = mix(col, l.rgb, l.a); dep = mix(dep, 0.55, l.a);
    // near
    l = rock(uv, 2.0);    col = mix(col, l.rgb, l.a); dep = mix(dep, 1.0, l.a);
    l = sand(uv, 2.0);    col = mix(col, l.rgb, l.a); dep = mix(dep, 1.0, l.a);
    l = plants(uv, 2.0);  col = mix(col, l.rgb, l.a); dep = mix(dep, 0.95, l.a);
    l = fishLayer(uv, 2.0); col = mix(col, l.rgb, l.a); dep = mix(dep, 0.85, l.a);

    float m = motes(uv, 22.0, 0.25, 0.5) * 0.3 + motes(uv, 11.0, 0.35, 0.9) * 0.5;
    col += vec3(0.8, 0.95, 1.0) * m * MOTES * smoothstep(0.0, 0.6, uv.y + 0.3);

    return vec4(max(col, 0.0), dep);
}

// ---------------------------------------------------------------------------
// post

float gauss(float i, float sigma) { return exp(-i * i / (2.0 * sigma * sigma)); }

vec3 brightPass(vec3 c) {
    float l = max(c.r, max(c.g, c.b));
    return c * smoothstep(BLOOM_THRESHOLD, BLOOM_THRESHOLD + 0.6, l);
}

vec3 blur1D(sampler2D tex, vec2 uv, vec2 dir, bool bright) {
    vec3 sum = vec3(0.0);
    float wsum = 0.0;
    for (int i = -12; i <= 12; i++) {
        float fi = float(i);
        float w = gauss(fi, 6.0);
        vec3 c = texture2D(tex, uv + dir * fi).rgb;
        sum += (bright ? brightPass(c) : c) * w;
        wsum += w;
    }
    return sum / wsum;
}

vec3 spectrum(float t) {
    return clamp(abs(fract(t + vec3(0.0, 0.33, 0.67)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
}

// procedural sun flare in screen uv (0..1)
vec3 sunFlare(vec2 uv) {
    vec2 sun = SUN_SCREEN;
    vec2 asp = vec2(ASPECT, 1.0);
    vec2 d = (uv - sun) * asp;
    float len = length(d);
    float ang = atan(d.y, d.x);
    float flick = 0.85 + 0.15 * noise(vec2(T * 2.0, 0.0));
    vec3 f = vec3(0.0);

    // glare veil and starburst
    f += vec3(0.9, 0.97, 1.0) * 0.035 / (len + 0.05);
    float burst = pow(noise(vec2(ang * 9.0 + T * 0.03, 0.5)), 6.0) + pow(noise(vec2(ang * 23.0 - T * 0.05, 3.5)), 8.0);
    f += vec3(1.0, 0.95, 0.85) * burst * 0.35 / (len * 10.0 + 0.3);
    // diffraction spikes, one pair per iris blade
    float spikes = pow(abs(cos((ang + 0.2 - ROLL) * SPIKES * 0.5)), 600.0);
    f += vec3(1.0, 0.97, 0.9) * spikes * 0.45 * exp(-len * 5.0);

    // iridescent halo ring around the sun, and a wide faint rainbow arc
    for (int i = 0; i < 3; i++) {
        float fi = float(i);
        f[i] += exp(-pow((len - 0.24 - fi * 0.008) / 0.012, 2.0)) * 0.14;
        f[i] += exp(-pow((len - 0.62 - fi * 0.02) / 0.03, 2.0)) * 0.05 * smoothstep(-0.2, 0.6, -d.y / max(len, 1e-3));
    }

    // round ghosts strung along the axis through the screen centre,
    // fringed red-to-blue like real lens elements
    vec2 axis = vec2(0.5) - sun;
    vec2 adir = normalize(axis * asp);
    for (int i = 0; i < 14; i++) {
        if (i >= FLARE_GHOSTS) break;
        float fi = float(i);
        float k = -0.4 + fi * (2.6 / float(FLARE_GHOSTS)) + (hash(vec2(fi, 2.0)) - 0.5) * 0.15;
        vec2 gp = sun + axis * k * 2.0;
        float gr = mix(0.012, 0.11, pow(hash(vec2(fi, 9.0)), 1.5));
        vec2 gq = (uv - gp) * asp / gr;
        vec3 shape;
        for (int c = 0; c < 3; c++) {
            float dd = length(gq) * (1.0 + (float(c) - 1.0) * 0.04);
            bool ring = hash(vec2(fi, 6.0)) > 0.7;
            shape[c] = ring ? exp(-pow((dd - 0.9) / 0.06, 2.0))
                            : smoothstep(1.0, 0.85, dd) * (0.4 + 0.6 * smoothstep(0.3, 1.0, dd));
        }
        vec3 tint = mix(spectrum(hash(vec2(fi, 3.0))), vec3(0.6, 0.9, 1.0), 0.4);
        f += shape * tint * mix(0.03, 0.1, hash(vec2(fi, 4.0)));
    }

    // a thin glint line along the flare axis
    vec2 rel = (uv - sun) * asp;
    float along = dot(rel, adir);
    float across = abs(dot(rel, vec2(-adir.y, adir.x)));
    f += vec3(0.6, 0.85, 1.0) * exp(-across * 900.0) * smoothstep(0.0, 0.1, along) * exp(-along * 1.5) * 0.12;
    return f * flick;
}

// smudges and dust on the front element: invisible until light hits them
float lensDirt(vec2 uv) {
    vec2 p = uv * vec2(ASPECT, 1.0);
    float dirt = smoothstep(0.55, 0.85, fbm(p * 3.0 + 11.0)) * 0.6;
    for (int i = 0; i < 2; i++) {
        float sc = 7.0 + float(i) * 9.0;
        vec2 cell = floor(p * sc);
        vec2 f = fract(p * sc) - 0.5;
        float h = hash(cell + float(i) * 17.0);
        vec2 o = (vec2(h, hash(cell + 3.0)) - 0.5) * 0.6;
        float r = mix(0.08, 0.3, hash(cell + 5.0));
        dirt += smoothstep(r, r * 0.4, length(f - o)) * step(0.82, h) * 0.8;
    }
    return dirt;
}

vec4 composite(vec2 fragCoord) {
    vec2 res = u_resolution;
    vec2 uv = fragCoord / res;
    vec2 px = 1.0 / res;
    float scale = res.y / 720.0;

    // depth of field + chromatic aberration in one gather
    float dep = texture2D(u_buffer0, uv).a;
    float coc = clamp(abs(dep - FOCUS_DEPTH) * 1.5, 0.0, 1.0) * DOF * 7.0 * scale;
    vec2 cdir = uv - 0.5;
    vec2 ca = cdir * dot(cdir, cdir) * 0.012 * ABERRATION;
    vec3 col = vec3(0.0);
    for (int i = 0; i < 16; i++) {
        float fi = float(i);
        vec2 o = vec2(cos(fi * 2.39996), sin(fi * 2.39996)) * sqrt((fi + 0.5) / 16.0) * coc * px;
        col.r += texture2D(u_buffer0, uv + o + ca).r;
        col.g += texture2D(u_buffer0, uv + o).g;
        col.b += texture2D(u_buffer0, uv + o - ca).b;
    }
    col /= 16.0;

    // bloom: tight blur from the buffers, widened with a ring of taps
    vec3 bloom = texture2D(u_buffer2, uv).rgb;
    vec3 wide = vec3(0.0);
    for (int i = 0; i < 8; i++) {
        float a = float(i) * TAU / 8.0 + 0.4;
        vec2 o = vec2(cos(a), sin(a)) * px * scale * BLOOM_RADIUS;
        wide += texture2D(u_buffer2, uv + o * 30.0).rgb * 0.6;
        wide += texture2D(u_buffer2, uv + o * 80.0).rgb * 0.4;
    }
    bloom = bloom * 0.5 + wide / 8.0 * 0.7;

    // anamorphic streak
    vec3 streak = vec3(0.0);
    for (int i = -10; i <= 10; i++) {
        float fi = float(i);
        streak += texture2D(u_buffer2, uv + vec2(fi * 14.0 * px.x * scale, 0.0)).rgb * exp(-abs(fi) * 0.22);
    }
    streak *= vec3(0.45, 0.75, 1.3) / 6.0;

    // screen-space ghosts and halo from the bloom buffer
    vec3 ghosts = vec3(0.0);
    vec2 gv = (vec2(0.5) - uv) * 0.42;
    for (int i = 1; i <= 4; i++) {
        vec2 g = fract(uv + gv * float(i));
        float w = pow(max(0.0, 1.0 - length(vec2(0.5) - g) / 0.707), 6.0);
        ghosts += texture2D(u_buffer2, g).rgb * w * spectrum(float(i) * 0.21 + 0.5);
    }
    vec2 hv = normalize(gv + 1e-5) * 0.45;
    float hw = pow(max(0.0, 1.0 - length(vec2(0.5) - fract(uv + hv)) / 0.707), 8.0);
    ghosts += texture2D(u_buffer2, uv + hv).rgb * hw * 0.6;

    // star filter: six-point rays on every bright highlight
    vec3 star = vec3(0.0);
    for (int a = 0; a < 3; a++) {
        float ang = 0.35 + float(a) * PI / 3.0;
        vec2 dir = vec2(cos(ang), sin(ang)) * px * scale * 9.0;
        for (int i = 1; i <= 8; i++) {
            float fi = float(i);
            float w = exp(-fi * 0.38);
            star += (texture2D(u_buffer2, uv + dir * fi).rgb + texture2D(u_buffer2, uv - dir * fi).rgb) * w;
        }
    }
    star = max(star / 6.0 - bloom * 0.35, 0.0);

    // lens dirt glows where bloom or the sun reaches it
    vec2 sd = (uv - SUN_SCREEN) * vec2(ASPECT, 1.0);
    vec3 dirtLight = wide / 8.0 + vec3(1.0, 0.97, 0.9) * exp(-length(sd) * 2.5) * 0.6;
    vec3 dirt = lensDirt(uv) * dirtLight;

    col += bloom * BLOOM;
    col += streak * 0.5 * STREAK;
    col += star * 1.2 * STAR_FILTER;
    col += dirt * 0.9 * LENS_DIRT;
    col += (ghosts * 0.8 + sunFlare(uv)) * FLARE;

    // glass pane: a soft diagonal sheen and a crisp edge highlight
    float s = uv.x + (1.0 - uv.y) * 0.45;
    col += vec3(0.85, 0.97, 1.0) * (exp(-pow((s - 0.20) / 0.06, 2.0)) * 0.07
         + exp(-pow((s - 0.31) / 0.012, 2.0)) * 0.06) * smoothstep(-0.2, 1.0, uv.y) * GLASS;

    // tonemap: soft exponential shoulder lets highlights blow out to white
    col = 1.0 - exp(-col * EXPOSURE);

    // grade: cyan-tinted highlights, teal shadows, extra saturation
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(luma), col, SATURATION);
    col += vec3(-0.01, 0.01, 0.025) * (1.0 - luma);
    col = mix(col, col * vec3(0.95, 1.02, 1.05), smoothstep(0.5, 1.0, luma));

    col *= mix(1.0, smoothstep(1.0, 0.25, length(cdir * vec2(1.0, 1.2))), 0.4 * VIGNETTE);
    col += (hash(fragCoord + fract(T) * 100.0) - 0.5) * 0.025 * GRAIN;
    return vec4(clamp(col, 0.0, 1.0), 1.0);
}

void main(void) {
    setup();
    vec2 uv = gl_FragCoord.xy / u_resolution;
    vec2 px = 1.0 / u_resolution;
    float scale = u_resolution.y / 720.0 * BLOOM_RADIUS;

#if defined(BUFFER_0)
    gl_FragColor = scene(gl_FragCoord.xy);
#elif defined(BUFFER_1)
    gl_FragColor = vec4(blur1D(u_buffer0, uv, vec2(px.x * 2.0 * scale, 0.0), true), 1.0);
#elif defined(BUFFER_2)
    gl_FragColor = vec4(blur1D(u_buffer1, uv, vec2(0.0, px.y * 2.0 * scale), false), 1.0);
#else
    gl_FragColor = composite(gl_FragCoord.xy);
#endif
}
