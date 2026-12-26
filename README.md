<p align="center">
  <a href="https://saitec.github.io/saitec-office/"><img src="site/media/zoom.gif" width="760" alt="The camera leaning in from the room to the CRT, which shows working-with-sai.md" /></a>
</p>

<h1 align="center">Saitec Office</h1>

<p align="center"><b>Hosted version:</b> <a href="https://saitec.github.io/saitec-office/">saitec.github.io/saitec-office</a></p>

<p align="center">
  <b>A 3D office you can walk into.</b> Working with @5aitec, 2027 edition.<br/>
  A baked three.js room, a real web page on a CRT, and a shader layer that paints day, golden hour and night.
</p>

<p align="center">
  <a href="https://saitec.github.io/saitec-office/"><b>Showcase</b></a> ·
  <a href="https://saitec.github.io/saitec-office/office/"><b>Walk in →</b></a> ·
  <a href="https://saitec.github.io/saitec-office/deep-dive.html">Deep dive</a> ·
  <a href="#deep-dive-how-the-office-gets-its-light">Read it here</a>
</p>

<p align="center">
  <img alt="three.js" src="https://img.shields.io/badge/three.js-r13x-111?logo=threedotjs&logoColor=white" />
  <img alt="WebGL" src="https://img.shields.io/badge/WebGL-1_shader_·_1_draw-e2574c" />
  <img alt="CSS3D" src="https://img.shields.io/badge/CSS3D-real_iframe-262628" />
  <img alt="Build" src="https://img.shields.io/badge/build_step-none-22c55e" />
  <a href="https://github.com/saitec/saitec-office/actions/workflows/pages.yml"><img alt="Pages" src="https://github.com/saitec/saitec-office/actions/workflows/pages.yml/badge.svg" /></a>
  <img alt="License" src="https://img.shields.io/badge/license-MIT-7a7a7d" />
</p>

---

## Three lights, three looks

| Day | Golden | Night |
| --- | --- | --- |
| ![Day](site/media/wide-day.jpg) | ![Golden hour](site/media/wide-golden.jpg) | ![Night](site/media/wide-night.jpg) |

| Clean | Watercolor | Film |
| --- | --- | --- |
| ![Clean](site/media/desk-day.jpg) | ![Watercolor](site/media/desk-day-watercolor.jpg) | ![Film](site/media/desk-day-film.jpg) |

**Try it:** click **START**, click the desk, then hover the screen. Press **`L`** to change the light and **`V`** to change the look, or open **✦ ATMOSPHERE** at the bottom right. `auto` follows your local clock.

## Run it locally

No Node needed. The office ships prebuilt.

```bash
sh scripts/build-pages.sh                       # assembles _site/ exactly like CI
python3 -m http.server 8811 --directory _site   # showcase at /, office at /office/
```

| You want to… | Edit |
| --- | --- |
| Change the words on the monitor | `static/os/index.html` (plain HTML, 1248 × 992) |
| Tune the light or a look | the `FRAG` shader in `static/fx/fx.js` |
| Change the showcase page | `site/index.html` |
| Rebuild the 3D scene from source | `npm i && npm run build` (needs Node; see `bundler/`) |

Every push to `main` deploys through `.github/workflows/pages.yml`: `site/` goes to `/`, and `static/` + `prebuilt/` go to `/office/`.

**Guides:** [How to change something](CONTRIBUTING.md) · [notes for agents](AGENTS.md) · [whose work we use](THIRD-PARTY.md)

---

# Deep dive: how the office gets its light

> A baked 3D office, a real web page on a CRT, and 333 lines of JavaScript that paint day, golden hour and night on top of it, without rebuilding the 3D code.

```
   ███████╗ █████╗ ██╗████████╗███████╗ ██████╗     ██████╗ ███████╗███████╗██╗ ██████╗███████╗
   ██╔════╝██╔══██╗██║╚══██╔══╝██╔════╝██╔════╝    ██╔═══██╗██╔════╝██╔════╝██║██╔════╝██╔════╝
   ███████╗███████║██║   ██║   █████╗  ██║         ██║   ██║█████╗  █████╗  ██║██║     █████╗
   ╚════██║██╔══██║██║   ██║   ██╔══╝  ██║         ██║   ██║██╔══╝  ██╔══╝  ██║██║     ██╔══╝
   ███████║██║  ██║██║   ██║   ███████╗╚██████╗    ╚██████╔╝██║     ██║     ██║╚██████╗███████╗
   ╚══════╝╚═╝  ╚═╝╚═╝   ╚═╝   ╚══════╝ ╚═════╝     ╚═════╝ ╚═╝     ╚═╝     ╚═╝ ╚═════╝╚══════╝
                                   working with @5aitec · 2027 edition
```

**TL;DR**

- The office is Henry Heffernan's open-source portfolio scene: three.js with baked lighting, plus a CSS3D layer that floats a real `<iframe>` on the monitor glass.
- The iframe now shows **5aitecOS**, a hand-written page called `working-with-sai.md`.
- A new **atmosphere layer** (`static/fx/fx.js`) loads before the bundle and quietly asks the scene for a readable canvas. Every frame it redraws that canvas through one fragment shader: three lights × three looks, all blended by weights that ease over about a second.
- No Node was available, so the deployed bundle was patched in place (11 strings). Hosting is two folder copies, on Netlify and GitHub Pages.

---

## 1 · The stack, from the glass back

![The office at golden hour, from the desk](site/media/desk-golden.jpg)

The page is four layers stacked in one viewport. From front to back:

```
  ┌──────────────────────────────────────────────────────────────┐
  │ #ui            React: loading BIOS, name tag, mute, free-cam │  ← pointer events
  ├──────────────────────────────────────────────────────────────┤
  │ #overlay       CSS3D clone of the screen, mix-blend soft-light│  ← glass smudges, reflections
  ├──────────────────────────────────────────────────────────────┤
  │ #webgl                                                        │
  │   ├─ scene canvas   three.js, alpha:true, clear (0,0,0,0)    │  ← hidden once fx runs
  │   └─ #fx-canvas     the atmosphere shader's output           │  ← what you actually see
  ├──────────────────────────────────────────────────────────────┤
  │ #css           CSS3DRenderer → <iframe src="os/index.html">  │  ← the real web page
  └──────────────────────────────────────────────────────────────┘
```

Two renderers share one camera. `WebGLRenderer` draws the room; `CSS3DRenderer` applies the same camera matrix to a DOM element with `matrix3d()` transforms, so an ordinary iframe lands in perspective on the monitor. They sit in the same projection, so they line up to the pixel at any camera angle.

## 2 · Making a hole in the canvas

The CSS layer sits *behind* the WebGL canvas. To make it visible, the scene draws an invisible plane in exactly the iframe's position, and that plane writes transparent pixels:

```ts
const material = new THREE.MeshLambertMaterial();
material.opacity = 0;
material.transparent = true;
material.blending = THREE.NoBlending;   // overwrite, don't blend: alpha 0 lands in the buffer
```

`NoBlending` is the trick. A normal transparent material blends with whatever is behind it, so it vanishes. With blending off, the plane *replaces* the pixels behind it with `(0, 0, 0, 0)`, and the plane still takes part in the depth test. Anything in front of the screen, such as the CRT bezel, still covers the iframe. The result is a monitor-shaped hole you can see the DOM through.

```
         camera
           ●
            ╲            WebGL (alpha:true)                 CSS3D
             ╲     ┌───────────────────────────┐      ┌───────────────┐
              ╲    │   bezel   ░░░░░░░░░  bezel│      │               │
               ╲   │           ░ hole  ░       │ ───▶ │  <iframe>     │
                ╲  │           ░ α = 0 ░       │      │  1248 × 992   │
                 ╲ │           ░░░░░░░░░       │      │               │
                   └───────────────────────────┘      └───────────────┘
                     NoBlending plane writes 0         seen through the hole
```

The screen is `1280 × 1024` CSS pixels with 32 px of padding, so the iframe is **1248 × 992**, tilted `−3°` on X to match the CRT glass. 5aitecOS is designed for exactly that box.

![The CRT up close, showing working-with-sai.md through the hole](site/media/monitor-day.jpg)

That alpha hole turns out to be the most useful pixel data in the whole project. Section 6 reuses it to work out where the light comes from at night.

## 3 · One cursor, two worlds

![Hovering the screen: the camera leans in from the room to the monitor](site/media/zoom.gif)

An iframe swallows its own mouse events. If the pointer enters the screen, the parent page stops getting `mousemove`, so the camera wouldn't know you're there. The page inside the monitor forwards everything up:

```js
// inside os/index.html
var post = function (msg) { try { window.parent.postMessage(msg, '*'); } catch (e) {} };
document.addEventListener('mousemove', function (e) { post({ type: 'mousemove', clientX: e.clientX, clientY: e.clientY }); });
document.addEventListener('mousedown', function ()  { post({ type: 'mousedown' }); });
document.addEventListener('keydown',   function (e) { post({ type: 'keydown', key: e.key }); });
// …mouseup and keyup the same way
```

The parent turns each message back into a real DOM event. Mouse positions have to be rescaled, because the iframe's 1248 px are drawn at whatever size the perspective makes them:

```
 clientX_parent = round( x_iframe · (rect.width  / 1248) + rect.left )
 clientY_parent = round( y_iframe · (rect.height /  992) + rect.top  )
```

The re-dispatched event carries `inComputer = true`, so the rest of the app knows it came from the screen. Clicks drive a small camera state machine:

```
                 click anywhere                  hover the screen
     ┌────────┐ ───────────────▶ ┌────────┐ ─────────────────────▶ ┌─────────┐
     │  IDLE  │                  │  DESK  │                        │ MONITOR │
     │ orbit  │ ◀─────────────── │  look  │ ◀───────────────────── │ lean in │
     └────────┘   click again    └────────┘     pointer leaves     └─────────┘

  keyframe     position (x, y, z)          focal point
  IDLE         (−20000, 12000, 20000)      (0, −1000, 0)
  DESK         (0, 1800, 5500)             (0, 500, 0)
  MONITOR      (0, 950, 2000)              (0, 950, 0)
  every move   1000 ms, TWEEN Quintic.InOut
```

Any element with `id="prevent-click"` opts out of the click toggle. The atmosphere panel uses it, and it also stops `mousedown`, `click` and `wheel` from propagating, so changing the light never moves the camera.

## 4 · 5aitecOS, the page on the monitor

`static/os/index.html` is a single self-contained file, about 25 KB. It boots like an old machine: BIOS lines, then a menubar, a window titled `working-with-sai.md · 2027 edition`, a sidebar contents list of twelve sections, and a taskbar ticker. Scroll-spy highlights the section you're reading.

It's built for the 1248 × 992 box and nothing else: no responsive breakpoints, because it only ever renders at one size.

It also listens for one message from the parent:

```js
window.addEventListener('message', function (e) {
  // only the office around us may change the theme
  if (e.source !== window.parent || !e.data || e.data.type !== '5aitec-theme') return;
  document.body.classList.toggle('night', e.data.theme === 'night');
});
```

At night the atmosphere layer posts `{ type: '5aitec-theme', theme: 'night' }` and the page switches to a dark theme. It re-posts once a second, because the iframe can load *after* the first message and would otherwise miss it. That was a real bug.

## 5 · The atmosphere layer, without touching the bundle

The 3D scene uses **baked lighting**: light and shadow are painted into the textures (`baked_computer.jpg`, `baked_decor.jpg`, `baked_environment.jpg`). There are no lights to move, so "make it golden hour" can't be a lighting change. It has to be a grade applied to the finished image, like a colorist working on film.

To grade the image you need to read it. WebGL normally clears the drawing buffer after compositing, so reading the canvas a frame later gives you nothing. The fix is one flag, `preserveDrawingBuffer: true`, which only works if it's set *when the context is created*, and that happens deep inside the bundle. So `fx.js` loads first and changes the prototype:

```js
var orig = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function (type, attrs) {
  if ((type === 'webgl' || type === 'webgl2') && attrs && attrs.alpha === true && !this.__fxSrc) {
    attrs = Object.assign({}, attrs, { preserveDrawingBuffer: true });
    this.__fxSrc = true;
  }
  return orig.call(this, type, attrs);
};
```

It only touches the first `alpha: true` WebGL context, which is the scene renderer. Then, every frame:

```
  scene canvas ──texImage2D──▶ texture ──fragment shader──▶ #fx-canvas
  (hidden)      UNPACK_PREMULTIPLY_ALPHA = true              (visible, same size,
                UNPACK_FLIP_Y = true                          one triangle, one draw)
```

A few details that matter:

- **One triangle, not two.** A single oversized triangle `(-1,-1) (3,-1) (-1,3)` covers the screen with no diagonal seam and one fewer vertex.
- **Premultiplied in, straight inside, premultiplied out.** The shader divides by alpha to grade true colors, then multiplies back. Otherwise the antialiased edges of the monitor hole would darken.
- **The hole stays a hole.** `if (src.a <= 0.001) { gl_FragColor = vec4(0.0); return; }` means the iframe is never filtered, so the page on the monitor stays sharp and readable in every mode.
- **Fail open.** If WebGL or the shader fails, the extra canvas is removed and the original scene is left as it was.

## 6 · Three lights

![The atmosphere panel switching day → golden → night](site/media/light.gif)

All three lights are computed for every pixel and mixed by a weight vector `uLight = (day, golden, night)`:

```glsl
col = day * uLight.x + golden * uLight.y + night * uLight.z;
```

Switching modes eases the weights in JavaScript:

```
  k = 1 − e^(−2.6 · dt)        → 63 % of the way in 0.38 s, 90 % in 0.89 s, frame-rate independent
```

**Day** is nearly neutral: saturation × 1.04, slightly cooler shadows and warmer highlights.

**Golden** warms the image (`× (1.07, 0.975, 0.86)`, saturation × 1.1) and adds a low window light from the upper left, falling off with distance:

```glsl
float win = pow(clamp(1.0 - distance(uv*vec2(aspect,1.0), vec2(-0.15, 0.95)) / (1.35*max(aspect,1.0)), 0.0, 1.0), 1.6);
golden += vec3(1.0, 0.62, 0.32) * win * 0.16;
```

**Night** drops exposure to 27 %, pulls saturation to 0.62 and tints blue `(0.55, 0.66, 1.0)`. A faint moon light comes from the upper right. The interesting part is the lamp.

![Night: the room goes blue and the desk is lit by the screen](site/media/desk-night.jpg)

### The screen is the lamp

At night the brightest thing in the room is the monitor, so the desk should be lit by it. The shader doesn't know where the monitor is, but it can sample the alpha hole from section 2. If many of a pixel's neighbors are transparent, that pixel is close to the screen.

Each pixel takes **16 samples** along a golden-angle spiral, with radii from 30 to 480 px, and counts how much hole it finds. Nearer samples count more:

```
                      ·  13
             10 ·                 · 5
                        · 2
          ·  7     ·  ●  ·  4        · 15       ● pixel being shaded
                   1    ·  0                    · sample k:  angle = k · 137.5° + jitter
            12 ·      9 ·       · 8                         radius = mix(30, 480, ((k + j) / 16)^1.6)
                    · 6                                     weight = mix(1.6, 0.45, r)
                              · 11
                  14 ·              · 3
```

```glsl
for (int k = 0; k < 16; k++) {
  float a  = float(k) * 2.39996 + j0;                    // golden angle, rotated per pixel
  float r  = pow((float(k) + j1) / 16.0, 1.6);
  float rr = mix(30.0, 480.0, r);
  glow += (1.0 - texture2D(uTex, uv + vec2(cos(a), sin(a)) * rr * uDpr * px).a) * mix(1.6, 0.45, r);
}
```

The first version used fixed rings of taps and drew blocky "ghost" rectangles of the monitor across the desk. Every pixel was sampling the same offsets, so the hole's straight edges repeated as copies. Rotating the spiral by a per-pixel hash (`j0`) and nudging the radii (`j1`) turns those copies into fine noise, and the noise reads as soft light. It's the same idea as jittered shadow sampling, applied to a screen glow.

### Following the clock

`auto` reads the visitor's local time and blends with smoothstep edges, so 16:00 isn't a hard cut:

```
 00:00        06:00  07:30                                   16:00      19:00              24:00
   ├─────night───┼golden┼─────────────────day─────────────────┼──golden───┼──────night──────┤
                 ╰ ±0.4h╯                                      ╰─ ±0.5h edges ─╯
```

## 7 · Three looks

![The same desk in clean, watercolor and film](site/media/looks.gif)

| Clean | Watercolor | Film |
| --- | --- | --- |
| ![Clean](site/media/desk-day.jpg) | ![Watercolor](site/media/desk-day-watercolor.jpg) | ![Film](site/media/desk-day-film.jpg) |

The looks stack on top of the light, with their own weights `uLook = (clean, watercolor, film)`. Each branch is skipped when its weight is near zero, so `clean` costs almost nothing.

### Watercolor: a 7 × 7 Kuwahara filter

The Susurrus watercolor trick: for each pixel, look at four overlapping 4 × 4 squares around it, work out the mean and variance of each, and take the mean of the **calmest** one.

```
   x x x x · · ·        NW = rows −3..0, cols −3..0
   x x x x · · ·        NE = rows −3..0, cols  0..3
   x x x x · · ·        SW = rows  0..3, cols −3..0
   x x x ● o o o        SE = rows  0..3, cols  0..3
   · · · o o o o
   · · · o o o o        49 taps, 4 means, 4 variances
   · · · o o o o        pick the region with the lowest σ²
```

Flat areas average into flat washes. At an edge, the calm region is always on *one* side of it, so the edge stays crisp instead of blurring. That's what makes it look painted rather than smudged. On top of that:

- **Wobble.** The lookup position is nudged by two fbm noise fields, about 2 px, so lines look hand-drawn.
- **Pigment pooling.** The luminance difference to four neighbors 2 px away darkens edges by up to 22 %.
- **Paper.** Low-frequency fbm and fine noise modulate brightness between 0.955 and 1.02.
- **Granulation.** Darker washes get extra grain, as pigment settles in the paper's tooth.
- **A touch of paper white,** 4.5 %, mixed into everything.

### Film

- **Chromatic aberration:** red and blue sampled 0.22 % apart, scaled by distance from center.
- **Halation:** 8 taps on a 7 px ring find anything brighter than 0.72 and add it back warm `(1.0, 0.5, 0.32)`, the red glow film gets around highlights.
- **Grain** weighted to the midtones, re-seeded every frame.

Last come a vignette (weakest in day, strongest at night) and a ±0.6 % dither of grain everywhere, which also hides banding in the dark gradients.

### What it costs

```
  per pixel, per frame          texture reads
  ─────────────────────────────────────────────
  base + vignette                    1
  night glow (always computed)      16
  watercolor (when on)        49 + 4 + 1
  film (when on)               2 + 8
  ─────────────────────────────────────────────
  worst case (watercolor)           71
```

At 1440 × 900 that's about 92 million reads per frame in the heaviest look. GPUs read textures that close together from cache, so it holds frame rate on a laptop. The light and look you pick are saved in `localStorage` under `saitec-fx`.

## 8 · Shipping without a build step

The machine this was made on had no Node, npm or Homebrew. Rebuilding Henry's TypeScript wasn't an option, so the **deployed bundle was downloaded and patched as text**:

| Before | After |
| --- | --- |
| iframe `src` → `https://work-with-sai.super.site/` | `os/index.html` |
| `Heffernan,` / `Henry Inc.` | `5aitec,` / `x ShopOS` |
| `Released: 01/13/2000` | `Released: 01/01/2027` |
| `HHBIOS (C)2000 Heffernan Henry Inc.,` | `SAIBIOS (C)2027 5aitec x ShopOS,` |
| `HSP S13 2000-2022 Special UC131S` | `SOS 2026-2027 Agency Built After AI` |
| `HSP Showcase(tm) XX 113` | `Feed / Sloosh / ShopOS(tm)` |
| `'Henry Heffernan Portfolio Showcase'` | `'Working with @5aitec'` |
| `V1.0` | `V2027` |
| `Metaverse Plumber` | `CEO @ ShopOS` |

Minified JavaScript has no byte offsets to keep, so string lengths don't matter. The bundle was renamed `bundle.2027.js` so no cache anywhere serves the old one. The TypeScript in `src/` got the same edits, so a future `npm run build` produces the same result.

Deploying is two copies:

```
  repo                                   GitHub Pages
  ────                                   ────────────
  site/      ─────────────────────────▶  /               this showcase + the deep dive
  static/  ─┐
            ├──── cp -R  ─────────────▶  /office/        the 3D office itself
  prebuilt/─┘
```

`.github/workflows/pages.yml` runs `scripts/build-pages.sh` and uploads `_site/`. Netlify does the same two copies into `dist/`. Every asset URL in the bundle is relative, so the office runs as happily at `/office/` as at `/`.

## 9 · How the stills and GIFs were made

The GIFs in this README are real frames from the running office, not screen recordings.

- **Chrome for Testing**, driven by Playwright, runs the office headless with WebGL on Metal.
- An init script installs a **virtual clock**: `performance.now`, `Date.now` and the timestamp `requestAnimationFrame` passes in all run through one function, `v = v0 + (real − r0) · scale`. Setting `window.__ts` can slow the whole app down, TWEEN camera moves and the fx easing included, so screenshots can keep up.
- Frames are resampled to a fixed 60 ms step and quantized against one shared palette, so colors don't flicker between frames. Frames that differ only by grain are merged into one longer frame, which more than halved the file sizes.

The showcase page follows the rules of [Stageshow](https://github.com/benjitaylor/skills): one mock UI per scene, real words only where the story is, everything else quiet.

## 10 · Things that broke along the way

| Symptom | Cause | Fix |
| --- | --- | --- |
| Blocky rectangles echoing across the desk at night | Every pixel sampled the hole at the same fixed offsets | Per-pixel jittered golden-angle spiral |
| Monitor page stayed light at night | Theme posted before the iframe finished loading | Re-post the theme once a second |
| Night looked grey, not dark | Exposure 0.45 with full saturation | 0.27 exposure, 0.62 saturation, blue tint |
| In automated tests, clicking the screen zoomed *out* | A scripted click with no `mousemove` first, so the scene never saw the hover | Hover first, like a person does. The wiring was right |
| Mute and camera icons missing | Hashed SVGs not in the downloaded deploy | Fetched the four SVGs from the live site |
| Hero text unreadable on the red header | Dark text on `#e2574c` | White |

## 11 · Repo map

```
saitec-office/
├── site/                  the showcase page, deep dive and media  → Pages /
│   ├── index.html         nine scroll-snap scenes, vanilla HTML/CSS/JS
│   ├── deep-dive.html     this document, rendered
│   └── media/             stills, GIFs, og image
├── static/                served as-is                             → Pages /office/
│   ├── fx/fx.js           ★ the atmosphere layer (333 lines)
│   ├── os/index.html      ★ 5aitecOS, the page on the monitor
│   ├── models/            baked .glb + .jpg lightmaps
│   ├── textures/          monitor layers, cursors, environment map
│   └── audio/             keyboard, mouse, hum, radio, startup
├── prebuilt/              the patched production bundle             → Pages /office/
├── src/                   TypeScript + React source (same edits)
├── bundler/               webpack config for a from-source build
├── scripts/build-pages.sh assembles _site/ exactly like CI
└── .github/workflows/     pages.yml
```

## 12 · Credits

- The 3D office, its models, audio and the CSS3D monitor technique are from **[Henry Heffernan's portfolio-website](https://github.com/henryjeff/portfolio-website)**, MIT licensed.
- The watercolor look takes its Kuwahara idea from Codrops' *Susurrus* write-up, and the mood of the lighting from Codrops' *Orchestrated*.
- The showcase page uses the tokens and rules of the [Stageshow](https://github.com/benjitaylor/skills) kit by Benji Taylor, MIT.
- 5aitecOS, the atmosphere layer and the 2027 edition: Sai Krishna VK ([@5aitec](https://x.com/5aitec)).
