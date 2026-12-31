# Spiralled Torus · Trefoil · Sine-Ring-Wave

An interactive 3D web app (Three.js) for building **ropes made of ring-tubes**:
tiny tori stacked one behind the other (`00000000`) form tubes, the tubes twist
around each other like the strands of a rope, and the rope closes into a
**torus**, a **trefoil / torus knot** or a **circular sine wave**.

**▶ Live demo:** https://virtualorganics.github.io/Spiralled_Torus_Trefoil_SineRingWave/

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
| **Shape** | torus / trefoil knot / sine wave (up/down) / sine wave (in/out), big radius, knot P & Q & width, number of waves & height, fit to view |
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
```

Extra flags: `hideui=1` (clean view), `paused=1`.

## Run / build

`index.html` is fully self-contained (Three.js and lil-gui are bundled in), so just
open it in a browser – no server or internet needed.

To change the code, edit `src/app.js` and rebuild:

```bash
npm install
npm run build   # bundles src/app.js + src/template.html -> index.html
```

## License

MIT
