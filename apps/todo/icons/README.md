# The launcher icons

Everything in `../public` whose name starts with `icon-`, `favicon-` or `apple-touch-` is
generated. Copy a new export of the Android app's icon over `source/launcher.png`, run

```bash
pip install Pillow
python3 apps/todo/icons/build-icons.py
```

and commit what it writes.

`source/launcher.png` is `app/src/main/ic_launcher-playstore.png` from `teddy-fyi-android`:
the icon of the whole app, so the installed web app looks like the app it came from.

| `purpose` | Drawn as |
| --- | --- |
| `any` | The mark edge to edge on white, opaque. Also the favicons and `apple-touch-icon.png`. |
| `maskable` | The portrait's disc at 91% of the canvas, over a blurred wash of its own colours instead of white. See below. |

## Why the maskable disc is so large

Chrome mints a WebAPK's adaptive icon by padding the maskable bitmap so the spec's 80%
safe circle lands on Android's 66dp keyline. The canvas ends up about 82.5dp across inside
the 108dp layer, and the launcher shows the middle 72dp. The native app's adaptive
foreground puts its disc at 75.5dp, just past the mask, so it fills the shape.

This icon used to fit the disc to the keyline (66/108 of the canvas), following
`../../grocery/icons/README.md`. Through the WebAPK's padding that became a disc about
50dp across in a 72dp mask: a small icon on a ring of paper, next to a native icon that
filled its shape. At 91% the disc is about 75dp, matching the native icon.

The cost is the plain shortcut Chrome pins when it cannot mint a WebAPK, which passes the
bitmap through unpadded: there the disc is about 98dp in a 72dp mask, and the launcher
crops it to the face and hoodie. The corners get a blurred wash rather than white so that
a squircle or rounded-square mask, which reaches past the disc, shows colour and not a
plate.

There is no `monochrome` icon. A themed launcher keeps only the alpha, and this mark's alpha
is a plain disc.
