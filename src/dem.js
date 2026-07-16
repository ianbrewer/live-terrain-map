// Real-world elevation via AWS Terrain Tiles (Mapzen/Tilezen "terrarium" PNGs).
// Public S3 bucket, no API key. meters = (R*256 + G + B/256) - 32768
// Attribution: Terrain Tiles / Mapzen / Tilezen — AWS Open Data.

const TILE_URL = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`
const TILE_PX = 256
const DEM_CACHE_DB = 'monolith-terrain'
const DEM_CACHE_STORE = 'dem-v1'
const DEM_CACHE_LIMIT = 4
const memoryCache = new Map()

function openDemCache() {
  if (!('indexedDB' in globalThis)) return Promise.resolve(null)
  return new Promise((resolve) => {
    const request = indexedDB.open(DEM_CACHE_DB, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(DEM_CACHE_STORE, { keyPath: 'key' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => resolve(null)
  })
}

async function readCachedDem(key) {
  if (memoryCache.has(key)) return memoryCache.get(key)
  const db = await openDemCache()
  if (!db) return null
  return new Promise((resolve) => {
    const request = db.transaction(DEM_CACHE_STORE, 'readonly').objectStore(DEM_CACHE_STORE).get(key)
    request.onsuccess = () => {
      const entry = request.result
      if (entry?.dem?.data instanceof Float32Array) {
        memoryCache.set(key, entry.dem)
        resolve(entry.dem)
      }
      else if (entry?.dem?.data) {
        entry.dem.data = new Float32Array(entry.dem.data)
        memoryCache.set(key, entry.dem)
        resolve(entry.dem)
      } else resolve(null)
      db.close()
    }
    request.onerror = () => {
      db.close()
      resolve(null)
    }
  })
}

async function writeCachedDem(key, dem) {
  memoryCache.set(key, dem)
  const db = await openDemCache()
  if (!db) return
  await new Promise((resolve) => {
    const tx = db.transaction(DEM_CACHE_STORE, 'readwrite')
    const store = tx.objectStore(DEM_CACHE_STORE)
    store.put({ key, savedAt: Date.now(), dem })
    const all = store.getAll()
    all.onsuccess = () => {
      const stale = all.result.sort((a, b) => b.savedAt - a.savedAt).slice(DEM_CACHE_LIMIT)
      stale.forEach((entry) => store.delete(entry.key))
    }
    tx.oncomplete = tx.onerror = tx.onabort = () => resolve()
  })
  db.close()
}

export async function loadDem({ lat, lon, zoom, tilesAcross = 3 }) {
  if (tilesAcross < 1 || tilesAcross % 2 === 0) throw new Error('tilesAcross must be a positive odd number')
  const n = 2 ** zoom
  const latRad = (lat * Math.PI) / 180
  const cx = Math.floor(((lon + 180) / 360) * n)
  const cy = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n)
  const cacheKey = `${zoom}/${cx}/${cy}/${tilesAcross}/${lat.toFixed(5)}/${lon.toFixed(5)}`
  const cached = await readCachedDem(cacheKey)
  if (cached) return cached

  const half = Math.floor(tilesAcross / 2)
  const sizePx = tilesAcross * TILE_PX
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = sizePx
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  // Terrarium encoding for 0 m. This also makes out-of-range polar tile rows
  // decode as sea level instead of the format's -32768 m black value.
  ctx.fillStyle = 'rgb(128, 0, 0)'
  ctx.fillRect(0, 0, sizePx, sizePx)

  const jobs = []
  for (let dy = -half; dy <= half; dy++) {
    for (let dx = -half; dx <= half; dx++) {
      const tx = (cx + dx + n) % n
      const ty = cy + dy
      if (ty < 0 || ty >= n) continue
      jobs.push(
        fetch(TILE_URL(zoom, tx, ty))
          .then((r) => {
            if (!r.ok) throw new Error(`elevation tile ${zoom}/${tx}/${ty} → HTTP ${r.status}`)
            return r.blob()
          })
          .then(createImageBitmap)
          .then((img) => {
            ctx.drawImage(img, (dx + half) * TILE_PX, (dy + half) * TILE_PX)
            img.close()
          })
      )
    }
  }
  await Promise.all(jobs)

  const rgba = ctx.getImageData(0, 0, sizePx, sizePx).data
  const data = new Float32Array(sizePx * sizePx)
  let minM = Infinity
  let maxM = -Infinity
  let sum = 0
  for (let i = 0; i < data.length; i++) {
    const m = rgba[i * 4] * 256 + rgba[i * 4 + 1] + rgba[i * 4 + 2] / 256 - 32768
    data[i] = m
    if (m < minM) minM = m
    if (m > maxM) maxM = m
    sum += m
  }

  const metersPerPixel = (156543.03392 * Math.cos(latRad)) / 2 ** zoom
  const dem = {
    data,
    size: sizePx,
    metersPerPixel,
    extentMeters: metersPerPixel * sizePx,
    minM,
    maxM,
    meanM: sum / data.length,
    lat,
    lon,
    zoom,
    tilesAcross,
  }
  // Cache failures (private mode, quota limits) must never block the terrain.
  void writeCachedDem(cacheKey, dem).catch(() => {})
  return dem
}

// bilinear sample of the height grid at fractional pixel coords
export function sampleDem(dem, px, py) {
  const { data, size } = dem
  const x = Math.min(Math.max(px, 0), size - 1.001)
  const y = Math.min(Math.max(py, 0), size - 1.001)
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  const i = y0 * size + x0
  const a = data[i]
  const b = data[i + 1]
  const c = data[i + size]
  const d = data[i + size + 1]
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
}
