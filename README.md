# Spiralled Torus · Trefoil · Sine-Ring-Wave

An interactive 3D web app (Three.js) for building **ropes made of ring-tubes**:
tiny tori stacked one behind the other (`00000000`) form tubes, the tubes twist
around each other like the strands of a rope, and the rope closes into a
**torus**, a **trefoil / torus knot** or a **circular sine wave**.

**▶ Live demo:** https://virtualorganics.github.io/Spiralled_Torus_Trefoil_SineRingWave/

**📱 Phone version:** https://virtualorganics.github.io/Spiral-Torus-Pocket/

**🎬 Original version (video):** https://youtu.be/1lQ67M3dDcQ – this web app is a
recreation of my original spiralling torus (Virtual Organics), including its growth animation.

<p align="center">
  <img src="images/torus-default.png" width="32%" alt="Spiralled torus">
  <img src="images/trefoil.png" width="32%" alt="Trefoil knot">
  <img src="images/sine-updown.png" width="32%" alt="Sine ring wave">
</p>

## Variations

| | | |
|:-:|:-:|:-:|
| ![](images/torus-classic.png) | ![](images/trefoil-rainbow-zebra.png) | ![](images/knot-2-5.png) |
| Classic torus · 9 tubes · zebra rings | Trefoil · rainbow · zebra rings | (2,5) torus knot |
| ![](images/sine-inout.png) | ![](images/torus-gradient.png) | ![](images/sine-updown-candy.png) |
| Sine wave (in/out) · 5 waves | Torus · 15 tubes · gradient + twisted zebra | Sine wave (up/down) · candy-cane rings |

## 📱 Phone version

[`mobile.html`](https://virtualorganics.github.io/Spiral-Torus-Pocket/) (published separately in the public repo **Spiral-Torus-Pocket**)
is a full-screen, panel-free version made for phones: endless random designs
(shapes included), controlled with gestures only.

| Gesture | Action |
|---|---|
| ⬆️ **Flick up** | new random design (starts in the front view) |
| ⬇️ **Flick down** | previous design |
| ☝️ **Drag** | turn it around |
| 🤏 **Pinch** | zoom |
| 👆 **Tap** | back to the front view |
| ✌️ **Double-tap** | grow show – grows into a loop, new design every cycle (double-tap again to stop) |
| ✋ **Long press** | save / share the image – release to save (share sheet → *Save Image* on phones) |

The view slowly turns by itself. Tip: use *Add to Home Screen* for a full-screen app.

## Grow mode

As in the [original video](https://youtu.be/1lQ67M3dDcQ), the rope can **grow out of
a seed ring**: it starts as a short straight bundle, bends more and more as it gets
longer, and finally closes into the full loop (then repeats).

| | | | |
|:-:|:-:|:-:|:-:|
| ![](images/grow-1.png) | ![](images/grow-2.png) | ![](images/grow-3.png) | ![](images/grow-4.png) |
| start (seed ring on) | straight bundle | bending arc | closed loop |

The torus bends with angle `2π·g²` over length `g·2πR` (`g` = growth 0→1), so at
`g = 1` it is exactly the closed ring. Knots and sine waves grow along their curve.

## Random variations

Press **🎲 New random variation** (or the **R** key) for a new random design:
number of tubes, twist, rope radius, gaps, ring thickness & spacing, colour
palette and mode, zebra / alternate stripes, material and spiral speed.

- **Random each growth** – in grow mode, every new growth cycle starts with a new
  random variation (turning it on switches grow mode on).
- **Include shape** – also randomise the shape: torus, torus knots (any coprime P,Q such as
  trefoil, cinquefoil, (3,7), (5,8)…), figure-eight knot, Lissajous knots and sine waves.
- **Wildness** – from modest (0) to wild (1). The rope is automatically thinned where it
  would pass through itself or fold in tight bends.

| | | |
|:-:|:-:|:-:|
| ![](images/random-1.png) | ![](images/random-2.png) | ![](images/random-3.png) |

## Views

Three camera presets with a smooth transition (buttons or keys **1 / 2 / 3**):

| Normal (3/4) | Front | Side |
|:-:|:-:|:-:|
| ![](images/view-normal.png) | ![](images/view-front.png) | ![](images/view-side.png) |

## How it is constructed

1. **Centre curve** – a closed curve `C(t)`: circle (torus), torus knot `(P,Q)`
   (trefoil = 2,3), or a circle with a sine wave up/down or in/out.
2. **Rope** – `K` strands sit at distance `r` from that curve and wrap `twist`
   times around it per lap. A rotation-minimising (parallel-transport) frame with
   closure correction keeps the strands seamless, even on knots.
3. **Ring-tubes** – every strand is a tube of small tori, each ring perpendicular
   to the strand with its hole facing along it, spaced evenly by arc length.
4. **Animation** – the tubes spiral around their joined axis (the rope rolls),
   optionally rings flow along the tubes or the whole shape spins.

All rings are drawn with a single `InstancedMesh`; the zebra stripes are painted
in a small shader patch.

## Controls

| Section | Settings |
|---|---|
| **Random** | 🎲 new random variation (key R), random each growth, include shape, wildness |
| **Shape** | torus / trefoil & torus knots (P,Q) / figure-eight knot / Lissajous knot / sine wave (up/down) / sine wave (in/out), big radius, knot P & Q & width, number of waves & height, fit to view |
| **View** | Normal (3/4) · Front · Side (keys 1 / 2 / 3) |
| **Grow** | grow mode on/off, growth slider, grow speed, repeat, seed ring, restart |
| **Rope** | rope radius, number of tubes, twist, show core |
| **Rings** | gap between tubes, ring thickness, ring spacing, ring tilt |
| **Colour** | per strand / gradient / along strand / rainbow, zebra stripes (count, width, twist, darkness), alternate light/dark rings, 3 colours, metalness, roughness |
| **Animation** | ⏸ Stop / ▶ Play (or **space**), tubes spiral around axis, rings flow along tubes, whole shape spin |
| | 📷 Save PNG |

Mouse: drag to orbit · scroll to zoom · right-drag to pan.

### URL parameters

Every setting can be passed in the URL, which makes variations easy to share:

```
index.html?shape=trefoil%20knot&strands=8&twist=5&colorMode=rainbow&zebra=1
index.html?shape=sine%20wave%20(in%2Fout)&waveCount=5&waveAmp=0.8
index.html?color1=%23e0245e&color2=%238e2bb8&color3=%233a9bff
index.html?growMode=1&growSpeed=0.08
```

Extra flags: `hideui=1` (clean view), `paused=1`, `view=normal|front|side`, `random=1` (start with a random variation).

## Run / build

`index.html` is fully self-contained (Three.js and lil-gui are bundled in), so just
open it in a browser – no server or internet needed.

To change the code, edit `src/app.js` and rebuild:

```bash
npm install
npm run build   # bundles src/app.js -> index.html (desktop) + mobile.html (phone)
                # and copies mobile.html to ../spiral-torus-pocket/index.html if that repo is next to this one
```

## License

MIT
