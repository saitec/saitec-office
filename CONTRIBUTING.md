# Changing something

No Node needed for the usual jobs.

| I want to | Go to |
|---|---|
| Change the words on the monitor | `static/os/index.html`. The pencil on GitHub is fine |
| Change the light or a look | `static/fx/fx.js` |
| Change the showcase page | `site/index.html` |
| Change the long article | `DEEP-DIVE.md`, then `scripts/render_docs.py` |
| Change the top of the README | `scripts/README.head.md`, then the same script |

## Look at it

```bash
sh scripts/build-pages.sh
```

```bash
python3 -m http.server 8811 --directory _site
```

Open http://localhost:8811/office/, press START and click the desk. Try all three lights: something that reads well by day can vanish at night.

A push to `main` goes live by itself in a minute or two.

## If a bad version goes live

`git revert <commit>` and push. The old version comes back the same way the bad one arrived.

## You see this, do that

| You see | Do |
|---|---|
| Your change isn't there | Run `build-pages.sh` again |
| Your README edit vanished | It's generated. See the table |
| Words on the monitor are cut off | The page is 1248 x 992. Make them fit |
