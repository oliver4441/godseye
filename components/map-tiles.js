/* KEDIS — Free map tile sources (no API token required)
 * ------------------------------------------------------
 * Replaces the Mapbox-hosted styles (satellite-streets-v12 / dark-v11) that
 * were gated by the public Mapbox token. Mapbox began blocking free tokens
 * (HTTP 403) in 2025/26, which left the aerial + standard views blank.
 *
 * These sources are free, keyless and CORS-enabled:
 *   • aerial   → Esri World Imagery (satellite, global coverage)
 *   • standard → CARTO Dark Matter (dark basemap that matches the KEDIS theme)
 *   • terrain  → AWS Open Data terrarium elevation tiles (encoding: terrarium,
 *                supported by mapbox-gl ≥ 2.9)
 *
 * Both Esri and CARTO project in Web Mercator (EPSG:3857), so KEDIS school
 * lat/lng markers align exactly as they did with Mapbox.
 */
window.KEDIS_TILES = {
  aerial: {
    version: 8,
    sources: {
      'esri-imagery': {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        maxzoom: 19,
        attribution: '© Esri — Source: Esri, Maxar, Earthstar Geographics',
      },
    },
    layers: [
      { id: 'esri-imagery', type: 'raster', source: 'esri-imagery' },
    ],
  },
  standard: {
    version: 8,
    sources: {
      'carto-dark': {
        type: 'raster',
        tiles: ['https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png'],
        tileSize: 256,
        maxzoom: 20,
        attribution: '© OpenStreetMap contributors © CARTO',
      },
    },
    layers: [
      { id: 'carto-dark', type: 'raster', source: 'carto-dark' },
    ],
  },
  terrainDem: {
    type: 'raster-dem',
    tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
    encoding: 'terrarium',
    tileSize: 256,
    maxzoom: 15,
  },
};
