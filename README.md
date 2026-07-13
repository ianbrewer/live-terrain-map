# MONOLITH — interactive 3D topographic map

An interactive, real-time 3D terrain map of **North America** in the style of a vintage USGS topographic sheet, crossed with a sci-fi FUI overlay. Explore the continent at a broad scale, jump into regional views, or enter North American coordinates for a detailed local map. The viewer includes contour lines, hypsometric tinting, survey grids, spot elevations, clickable peak markers, radar scans, and cinematic camera tours.

**Live demo:** https://ianbrewer.github.io/live-terrain-map/

## How to use

| Action | How |
|---|---|
| Look around | Drag to orbit, scroll to zoom, right-drag to pan |
| Inspect a peak / basin | Click a `PK-xx` / `DEP-xx` marker — the camera flies in and a data panel opens |
| Go back | Click ✕ on the panel — the camera returns to where you were |
| Cinematic flyover | Open **Tour**, pick *from* / *to*, press **▶ start tour** (drag to cancel mid-flight) |
| Radar scan | **HUD → trigger scan** — a wave sweeps the terrain and physically lifts the surface |
| Change location | **Terrain source → location** includes North America, Europe, China, Australia, Africa, and regional views; use *Custom* + latitude/longitude for a specific place, then **load location** |
| Save your settings | **copy parameters** puts the full state on your clipboard as JSON |

### Terrain sources

- **real world (DEM)** — starts with a continent-scale North America view and includes preconfigured mosaics for Europe, China, Australia, Africa, the USA, Canada, Alaska, Mexico, the Rockies, and landmark-scale terrain. Spot elevations and peak data show real values.
  - **detail (zoom)** — z4 with a 7×7 tile mosaic shows North America at more than twice the previous source resolution; increasing zoom narrows the mapped area while revealing finer landforms
  - **map width (tiles)** — controls how many source tiles are stitched into the current view; state and regional presets use wider, higher-resolution mosaics automatically
  - **vertical scale** — relief exaggeration; continental views need a much larger value than local views, so presets select an appropriate value automatically
- **procedural noise** — seeded multi-octave simplex terrain with a hovering monolith and an excavated instrument basin. Every knob (octaves, warp, amplitude…) is live.

### Parameter folders

**Map overlay** (hypsometric gradient stops, contour interval/color, survey grid) · **Surface material** (roughness, micro bump) · **Camera & focus** (real depth of field with autofocus) · **Look** (exposure, contrast, grain, fog) · **HUD** (accent/ink colors, scan wave shape + displacement) · **Motion / Tour** (fly-to easing, tour path smoothing, banking, look-ahead) · **Performance** (render scale, static shadows, shadow resolution) · **Light** (sun azimuth/elevation, shadow softness).

## Run locally

```bash
npm install
npm run dev     # http://localhost:5173
npm run build   # static build in dist/
```

No API keys or environment variables needed.

## Deploy

Pushing to `main` auto-deploys to GitHub Pages via the included workflow. Alternatively, any static host works:

```bash
npm run build
npx wrangler deploy   # Cloudflare (uses wrangler.jsonc)
```

## Tech

- [three.js](https://threejs.org) — rendering; terrain map styling (gradient, contours, grid, scan wave) is injected into the standard PBR shader via `onBeforeCompile`
- [postprocessing](https://github.com/pmndrs/postprocessing) — real depth-buffer DOF, ACES tone mapping, grain, vignette, SMAA
- [lil-gui](https://lil-gui.georgealways.com) — parameter panel
- [Vite](https://vitejs.dev) — build; plain JavaScript, no framework
- Hand-rolled seeded simplex noise / FBM / ridged multifractal for procedural terrain
- Tours: Catmull-Rom path sampled by arc length, trapezoidal velocity profile, damped-gimbal rotation controller

## Elevation data & attribution

Real-world mode uses the **[Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)** dataset (Terrarium encoding), publicly hosted through the AWS Open Data program — no key required.

> Terrain tiles by [Mapzen](https://www.mapzen.com/) / [Tilezen](https://github.com/tilezen/joerd), from the AWS Open Data Terrain Tiles dataset. Underlying data sources include SRTM (NASA), USGS 3DEP/NED, ETOPO1 (NOAA) and others — see the [full attribution list](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).

## License

[MIT](LICENSE)
