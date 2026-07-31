/* ─── KEDIS MapFooter — Professional Cartographic Footer ─────────────────
 *  Extracted from SpatialView.js. Displays at the bottom-right of the map:
 *  cursor coordinates (decimal degrees), data source attribution,
 *  and optional last-updated timestamp.
 * ───────────────────────────────────────────────────────────────────────*/

function MapFooter({ cursorCoords, lastUpdated, totalSchools }) {
  return (
    <div className="absolute bottom-3 right-3 z-[1000] flex items-center gap-2">
      {cursorCoords && (
        <div className="glass-panel px-2.5 py-1 flex items-center gap-2.5">
          <span className="text-[9px] text-text-muted font-mono">
            Lat: {cursorCoords.lat}
          </span>
          <span className="text-[9px] text-text-muted font-mono">
            Lng: {cursorCoords.lng}
          </span>
          {/* DMS format tooltip */}
          <span className="text-[8px] text-text-muted opacity-50 hidden sm:inline" title="Degrees, Minutes, Seconds">
            {decimalToDMS(parseFloat(cursorCoords.lat), parseFloat(cursorCoords.lng))}
          </span>
        </div>
      )}
      <div className="glass-panel px-2.5 py-1 flex items-center gap-2">
        <span className="text-[9px] text-text-muted">
          KEDIS · MoE Kericho County
        </span>
        {totalSchools !== undefined && (
          <>
            <span className="text-[7px] text-text-muted opacity-30">|</span>
            <span className="text-[8px] text-text-muted opacity-60">
              {totalSchools} schools
            </span>
          </>
        )}
        {lastUpdated && (
          <>
            <span className="text-[7px] text-text-muted opacity-30">|</span>
            <span className="text-[8px] text-text-muted opacity-50">
              Updated: {lastUpdated}
            </span>
          </>
        )}
      </div>
    </div>
  );
}

/* ── Helper: Decimal degrees → DMS string ────────────────────────────── */
function decimalToDMS(lat, lng) {
  const toDMS = (coord, isLat) => {
    const absolute = Math.abs(coord);
    const degrees = Math.floor(absolute);
    const minutes = Math.floor((absolute - degrees) * 60);
    const seconds = ((absolute - degrees - minutes / 60) * 3600).toFixed(1);
    const dir = isLat ? (coord >= 0 ? 'N' : 'S') : (coord >= 0 ? 'E' : 'W');
    return `${degrees}°${minutes}'${seconds}"${dir}`;
  };
  return `${toDMS(lat, true)} ${toDMS(lng, false)}`;
}
