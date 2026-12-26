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

