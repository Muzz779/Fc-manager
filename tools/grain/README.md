# The grain

Every kernel and husk on the site is modelled and lit in code with Blender's Python module. No photos or scans.

```bash
python3 -m venv .venv && .venv/bin/pip install bpy numpy pillow
.venv/bin/python bake.py rest      # the small ones in every forecast
.venv/bin/python bake.py scatter   # lying at every angle, for the opening film
.venv/bin/python bake.py tumble    # turning in the air, 24 frames each
.venv/bin/python bake.py hero      # the close-ups, a few minutes each
.venv/bin/python pack.py           # writes public/grain
```

`src/lib/grain-layout.ts` holds where a grain sits inside its picture. Change it if you change the camera in `bake.py`. `rest-s.webp` is the same picture at a third of the size, for small charts.
