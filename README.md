# Saitec Office · Working with @5aitec (2027)

A 3D office you can walk up to. Sit at the desk, lean into the monitor, and read **Working with @5aitec**: who Sai is, what ShopOS, Sloosh and Feed are building, how we hire (Jam → Tune → Loop), and how Sai works.

Live: https://symphonious-otter-117ec3.netlify.app/ (pre-2027 version until this repo is deployed)

## What's where

| Path | What it is |
| --- | --- |
| `static/os/index.html` | The page on the monitor (5aitecOS). Plain HTML, edit the copy here. |
| `prebuilt/` | The compiled 3D site (bundle, html, css, media) with the 2027 branding. |
| `static/` | Models, textures, audio and the monitor page. |
| `src/` | TypeScript/React source of the 3D scene, with the same branding edits. |
| `static/fx/fx.js` | Atmosphere layer: light (auto/day/golden/night) and look (clean/watercolor/film) shaders, plus the toggle panel. |
| `netlify.toml` | Deploys `static/` + `prebuilt/` as `dist/`. No Node needed. |

## Preview locally

```bash
rm -rf dist && mkdir dist && cp -R static/. dist/ && cp -R prebuilt/. dist/
python3 -m http.server 8796 --directory dist
```

Open http://localhost:8796, click **START**, click the desk, then hover the monitor.

## Atmosphere (shaders)

A post-process layer reads the 3D canvas every frame and redraws it. Every setting is subtle and eases over about a second.

- **Light:** `auto` follows the visitor's clock (day 7:30–16:00, golden 16:00–19:00 and early morning, night otherwise), or pick `day`, `golden` or `night`. At night the room goes blue-dark, the monitor lights the desk, and the monitor page switches to a dark theme.
- **Look:** `clean`, `watercolor` (4-sector Kuwahara paint, paper grain, pigment pooling at edges, hand-drawn wobble) or `film` (grain, warm halation, tiny chromatic fringe).
- **Toggle:** the `✦ ATMOSPHERE` button bottom-right, or press `L` (light) and `V` (look). Choices are saved in localStorage.
- The monitor's real webpage is never filtered, so it stays sharp and readable.

Tweak the numbers in the `FRAG` shader in `static/fx/fx.js`.

## Edit the monitor page

Change `static/os/index.html` and redeploy. No rebuild needed.

## Rebuild the 3D scene from source

Needs Node. Not yet verified against the prebuilt bundle.

```bash
npm i
npm run dev     # local dev server
npm run build   # outputs to public/
```

Then point `netlify.toml` at `command = "npm ci && npm run build"` and `publish = "public"`.

## Credits

The 3D office scene is forked from [henryjeff/portfolio-website](https://github.com/henryjeff/portfolio-website) by Henry Heffernan, MIT licensed (see `LICENSE.md`). The monitor page and branding are Sai's.
