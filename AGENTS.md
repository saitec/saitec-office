# For agents

A 3D office with a real web page on its monitor. The office is **prebuilt**, so there's nothing to compile for most changes.

```bash
sh scripts/build-pages.sh
python3 -m http.server 8811 --directory _site
```

The showcase is at `/`, the office at `/office/`.

## Where things are

- `static/os/index.html`: the page on the monitor, 1248 x 992.
- `static/fx/fx.js`: light and looks. The shader is `FRAG`.
- `site/`: the showcase page and the deep dive.
- `prebuilt/`: the compiled office. **Patched by hand** in places, see the deep dive.
- `src/`, `bundler/`: Henry's source.

## Rules

1. Don't casually rebuild from `src/`. The text patches live only in `prebuilt/bundle.2027.js`, and a rebuild loses them.
2. `README.md` is put together from `scripts/README.head.md` and `DEEP-DIVE.md` by `scripts/render_docs.py`, which also makes `site/deep-dive.html`. Change the source, or your edit gets overwritten.
3. Every path is relative. The office lives at `/office/`.
4. The atmosphere loads before the bundle. Keep that order.
5. `_site/` is thrown away on every build. Don't commit it.
6. Henry's credit stays.

## Done means

You clicked START, sat at the desk, used the screen, and went through every light with **L** and every look with **V**. In an automated test, hover the screen before clicking it. A push to `main` publishes, with no check first.
