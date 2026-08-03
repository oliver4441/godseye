// KEDIS — Shared constituency bound derivation
// ---------------------------------------------------------------------------
// The stored DB bound boxes on `constituencies` are frequently too tight: 60%
// of Kericho's schools (963 of 1,608) render OUTSIDE their own drawn polygon
// and are cut off by fitBounds. This derives each constituency's bounds +
// label/anchor from its ACTUAL school coordinates so every school sits inside
// its region. Padding scales with the point spread so a tightly-clustered ward
// doesn't blow up the county view.
//
// Fallback: when a constituency has no usable school coordinates (empty region,
// or all-zero placeholder coords) it degrades to the stored DB bounds.
export function deriveBoundsFromSchools(schools, storedBounds) {
  const withCoords = (schools || [])
    .filter(s => Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lng)) && Number(s.lat) !== 0 && Number(s.lng) !== 0);

  if (withCoords.length === 0) {
    const [[swLat, swLng], [neLat, neLng]] = storedBounds;
    return {
      bounds: storedBounds,
      center: [(swLat + neLat) / 2, (swLng + neLng) / 2],
      hasDerived: false,
    };
  }

  let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
  for (const s of withCoords) {
    const lat = Number(s.lat), lng = Number(s.lng);
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }

  const latPad = Math.max((maxLat - minLat) * 0.15, 0.015);
  const lngPad = Math.max((maxLng - minLng) * 0.15, 0.015);
  const swLat = minLat - latPad, neLat = maxLat + latPad;
  const swLng = minLng - lngPad, neLng = maxLng + lngPad;

  return {
    sw: [swLat, swLng],
    ne: [neLat, neLng],
    center: [(swLat + neLat) / 2, (swLng + neLng) / 2],
    hasDerived: true,
  };
}