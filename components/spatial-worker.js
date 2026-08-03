/**
 * KEDIS Spatial Web Worker
 * Offloads heavy spatial calculations from the main UI thread
 * Communicates via postMessage with request/response pattern
 */

const EARTH_R = 6371008.8; // metres, mean Earth radius

function haversineM(lat1, lng1, lat2, lng2) {
  const dLat = (Number(lat2) - Number(lat1)) * Math.PI / 180;
  const dLng = (Number(lng2) - Number(lng1)) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(Number(lat1) * Math.PI / 180) * Math.cos(Number(lat2) * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_R * Math.asin(Math.sqrt(a));
}

function withinRadius(row, lat, lng, radiusM) {
  return haversineM(row.lat, row.lng, lat, lng) <= radiusM;
}

// Worker message handlers
const handlers = {
  // Find nearby facilities within radius
  nearby_facilities: (data) => {
    const { lat, lng, radiusKm, facilities, type, limit } = data;
    const radiusM = radiusKm * 1000;
    const results = facilities
      .filter(f => withinRadius(f, lat, lng, radiusM))
      .filter(f => !type || (String(f.type || '').toLowerCase().includes(type.toLowerCase()) || String(f.name || '').toLowerCase().includes(type.toLowerCase())))
      .map(f => ({ ...f, dist_m: haversineM(f.lat, f.lng, lat, lng) }))
      .sort((a, b) => a.dist_m - b.dist_m)
      .slice(0, limit);
    return results;
  },

  // Find schools within attachment area
  school_attachment_area: (data) => {
    const { school, radiusKm, schools, facilities } = data;
    const radiusM = radiusKm * 1000;
    const schoolsIn = schools
      .filter(x => x.id !== school.id && withinRadius(x, school.lat, school.lng, radiusM))
      .map(x => ({ ...x, dist_m: haversineM(x.lat, x.lng, school.lat, school.lng) }))
      .sort((a, b) => a.dist_m - b.dist_m);
    const facilitiesIn = facilities
      .filter(f => withinRadius(f, school.lat, school.lng, radiusM))
      .map(f => ({ ...f, dist_m: haversineM(f.lat, f.lng, school.lat, school.lng) }))
      .sort((a, b) => a.dist_m - b.dist_m);
    return { schoolsIn, facilitiesIn };
  },

  // Find underserved areas (schools far from both schools and facilities)
  find_underserved_areas: (data) => {
    const { schools, facilities, radiusKm, minSchoolDistKm } = data;
    const radiusM = radiusKm * 1000;
    const minSchoolDistM = minSchoolDistKm * 1000;

    const rows = schools.map(s => {
      let nearestSchoolM = Infinity;
      for (const o of schools) {
        if (o.id === s.id) continue;
        const d = haversineM(s.lat, s.lng, o.lat, o.lng);
        if (d < nearestSchoolM) nearestSchoolM = d;
      }
      let nearestFacilityM = Infinity;
      for (const f of facilities) {
        const d = haversineM(s.lat, s.lng, f.lat, f.lng);
        if (d < nearestFacilityM) nearestFacilityM = d;
      }
      return { ...s, nearest_school_m: nearestSchoolM === Infinity ? null : nearestSchoolM, nearest_facility_m: nearestFacilityM === Infinity ? null : nearestFacilityM };
    });

    const underserved = rows
      .map(r => ({
        id: r.id, name: r.name, phase: r.phase, subcounty: r.subcounty || null, ward: r.ward || null,
        health: r.health, score: Number(r.score || 0),
        lat: Number(r.lat), lng: Number(r.lng),
        nearestSchoolKm: r.nearest_school_m != null ? Number((r.nearest_school_m / 1000).toFixed(2)) : null,
        nearestFacilityKm: r.nearest_facility_m != null ? Number((r.nearest_facility_m / 1000).toFixed(2)) : null,
      }))
      .filter(r => (r.nearestSchoolKm == null || r.nearestSchoolKm >= minSchoolDistKm) && (r.nearestFacilityKm == null || r.nearestFacilityKm >= minSchoolDistKm))
      .sort((a, b) => (b.nearestFacilityKm ?? Infinity) - (a.nearestFacilityKm ?? Infinity))
      .slice(0, 50);

    return underserved;
  },

  // Batch distance calculations
  batch_distance: (data) => {
    const { points, targetLat, targetLng } = data;
    return points.map(p => ({
      ...p,
      distance_m: haversineM(p.lat, p.lng, targetLat, targetLng)
    }));
  },

  // Coordinate validation
  validate_coordinates: (data) => {
    const { lat, lng } = data;
    const valid = lat >= -2.0 && lat <= 2.0 && lng >= 30.0 && lng <= 42.0;
    const inKericho = lat >= -0.8 && lat <= -0.2 && lng >= 34.8 && lng <= 35.5;
    return { valid, inKericho };
  },

  // Precision normalization
  normalize_coordinates: (data) => {
    const { lat, lng } = data;
    if (lat == null || lng == null) return { lat: null, lng: null };
    return {
      lat: Math.round(lat * 1000000) / 1000000,
      lng: Math.round(lng * 1000000) / 1000000
    };
  }
};

self.onmessage = (event) => {
  const { id, type, data } = event.data;
  const handler = handlers[type];
  
  if (!handler) {
    self.postMessage({ id, error: `Unknown operation: ${type}` });
    return;
  }

  try {
    const result = handler(data);
    self.postMessage({ id, result });
  } catch (err) {
    self.postMessage({ id, error: err.message });
  }
};