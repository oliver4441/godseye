/* VIA — Visual Intelligence Assistant for KEDIS.
 * Text-only (voice removed Aug 2026). Talks to /api/via-text, which runs the model
 * server-side (Nemotron via OpenRouter primary, OpenCode Zen free models fallback).
 * VIA can query KEDIS data, control the 3D map, run coordinates/location/distance/
 * routing/POI/geocoding tools and request public school web evidence (shown as rich
 * previews in chat + whiteboard panels).
 */
const { useEffect, useRef, useState, useCallback, useMemo } = React;

/* ── VIA Hands bridge ────────────────────────────────────────────────────────
 * Wraps the map controller so every VIA map tool gets hand choreography.
 * The gesture is fire-and-forget (never blocks the real map call) and each
 * new gesture cancels the previous one.
 */
function viaHandProxy(map, schools, constituencies) {
  if (!map || !window.VIAHands) return map;
  const h = window.VIAHands;
  const rawMap = (map.getMap && map.getMap()) || map;
  if (rawMap) h.ensureMap(rawMap);
  const noGesture = new Set(['getState', 'getMap', 'setUserLocation', 'clearUserLocation']);
  const pressOps = new Set(['setMode', 'setHealthFilter', 'highlightSchools', 'clearMarkers', 'clearLines', 'removeLine', 'removeMarker', 'setPitch', 'rotate', 'reset', 'loadPois']);
  return new Proxy(map, {
    get(t, p) {
      const v = t[p];
      if (typeof v !== 'function') return v;
      return (...a) => {
        try {
          if (!noGesture.has(p)) {
            const a0 = a[0] || {};
            if (p === 'flyTo') { h.pointAt(a0.lat, a0.lng, 'FOCUS'); }
            else if (p === 'selectSchool') {
              const s = (schools || []).find(x => String(x.id) === String(a0));
              if (s) h.pointAt(Number(s.lat), Number(s.lng), 'NODE');
              else h.press('SELECT');
            }
            else if (p === 'zoom') { h.pinch(Number(a0) > 0 ? 1 : -1, 'ZOOM'); }
            else if (p === 'focusConstituency') {
              const q = String(a0).toLowerCase();
              const c = (constituencies || []).find(x => String(x.id).toLowerCase() === q || String(x.name || '').toLowerCase() === q);
              if (c && c.bounds) h.frame(c.bounds, 'FRAME');
              else h.press('FOCUS');
            }
            else if (p === 'addMarker') { h.tap(Number(a0.lat), Number(a0.lng), 'MARK'); }
            else if (p === 'drawLine') { h.trace((Array.isArray(a0) ? a0 : []).map(pt => ({ lat: Number(pt.lat), lng: Number(pt.lng) })), 'DRAW'); }
            else if (p === 'measureDistance') {
              const b = a[1] || {};
              h.trace([{ lat: Number(a0.from_lat), lng: Number(a0.from_lng) }, { lat: Number(b.to_lat), lng: Number(b.to_lng) }], 'MEASURE');
            }
            else if (p === 'setView') { h.swipe(String(typeof a0 === 'string' ? a0 : (a0.view || 'view')).toUpperCase()); }
            else if (pressOps.has(p)) { h.press(String(p).replace(/^set/, '').toUpperCase()); }
          }
        } catch (_) { /* gestures must never break the real map call */ }
        return v.apply(t, a);
      };
    },
  });
}
const VIA_TOOLS = [
  {name:'get_dashboard_summary',description:'Read current KEDIS dashboard totals and health distribution.',parameters:{type:'OBJECT',properties:{}}},
  {name:'find_priority_schools',description:'Find schools requiring attention using current KEDIS data. Never invent figures.',parameters:{type:'OBJECT',properties:{constituency:{type:'STRING'},health:{type:'STRING'},limit:{type:'INTEGER'},sort:{type:'STRING'}}}},
  {name:'compare_constituencies',description:'Compare two KEDIS constituencies using current school data.',parameters:{type:'OBJECT',properties:{first:{type:'STRING'},second:{type:'STRING'}},required:['first','second']}},
  {name:'focus_constituency',description:'Move the KEDIS 3D map to a constituency.',parameters:{type:'OBJECT',properties:{constituency:{type:'STRING'}},required:['constituency']}},
  {name:'select_school',description:'Select a school and fly the KEDIS 3D map to it.',parameters:{type:'OBJECT',properties:{school_id:{type:'STRING'}},required:['school_id']}},
  {name:'highlight_schools',description:'Highlight school IDs on the KEDIS 3D map.',parameters:{type:'OBJECT',properties:{ids:{type:'ARRAY',items:{type:'STRING'}}},required:['ids']}},
  {name:'zoom_map',description:'Change map zoom. Positive values zoom in; negative values zoom out.',parameters:{type:'OBJECT',properties:{delta:{type:'NUMBER'}},required:['delta']}},
  {name:'set_map_mode',description:'Set the map visualization mode to health, risk, capacity, or off.',parameters:{type:'OBJECT',properties:{mode:{type:'STRING'}},required:['mode']}},
  {name:'set_health_filter',description:'Filter visible schools by health status: good, warning, critical, or all.',parameters:{type:'OBJECT',properties:{status:{type:'STRING'}},required:['status']}},
  {name:'set_map_view',description:'Switch the KEDIS basemap between standard, terrain, globe, or aerial.',parameters:{type:'OBJECT',properties:{view:{type:'STRING'}},required:['view']}},
  {name:'get_map_state',description:'Read the current KEDIS map camera state.',parameters:{type:'OBJECT',properties:{}}},
  {name:'fetch_place_web_info',description:'Fetch public web evidence for ANY named institution, landmark or place — hospitals, clinics, airstrips, churches, government offices, schools, towns: public images, phone numbers, emails and source pages. Pass query or place (e.g. "Siloam Hospital Kericho") and optionally place_type (hospital, airstrip, school, landmark, church, ...). school_id/school_name also work for KEDIS schools. This is external evidence and must be clearly distinguished from KEDIS data. Never invent missing information.',parameters:{type:'OBJECT',properties:{query:{type:'STRING'},place:{type:'STRING'},place_type:{type:'STRING'},school_id:{type:'STRING'},school_name:{type:'STRING'}},required:[]}},
  {name:'set_panel',description:'Render content into a dashboard whiteboard panel. panel is left (system metrics) or right (activity feed). kind is school (mini digital twin), images (public web images, pass query/place or school_id), pois (pass pois array), distance (pass distance_km), location, or text (pass title/body/bullets). Use the correct panel for each kind so VIA does not overwrite the other side.',parameters:{type:'OBJECT',properties:{panel:{type:'STRING'},kind:{type:'STRING'},query:{type:'STRING'},place:{type:'STRING'},place_type:{type:'STRING'},school_id:{type:'STRING'},school_name:{type:'STRING'},pois:{type:'ARRAY',items:{type:'OBJECT'}},distance_km:{type:'NUMBER'},route_km:{type:'NUMBER'},duration_min:{type:'NUMBER'},title:{type:'STRING'},body:{type:'STRING'},bullets:{type:'ARRAY',items:{type:'STRING'}}},required:['panel','kind']}},
  {name:'show_school_twin',description:'Open the digital twin card for a school in a dashboard panel and fly the 3D map to it.',parameters:{type:'OBJECT',properties:{school_id:{type:'STRING'},panel:{type:'STRING'}},required:['school_id']}},
  {name:'get_user_location',description:'Read the user\'s on-map location if they enabled it.',parameters:{type:'OBJECT',properties:{}}},
  {name:'mark_location',description:'Drop a labeled marker pin on the KEDIS 3D map. Optional color: blue, red, amber, green or violet. Remove one marker with remove_marker or all with clear_markers.',parameters:{type:'OBJECT',properties:{lat:{type:'NUMBER'},lng:{type:'NUMBER'},label:{type:'STRING'},color:{type:'STRING'}},required:['lat','lng']}},
  {name:'clear_markers',description:'Remove all VIA-dropped markers from the KEDIS 3D map.',parameters:{type:'OBJECT',properties:{}}},
  {name:'draw_line',description:'Draw a labeled polyline on the map through any list of points (route between landmarks, sketch of an area, boundary). At least 2 lat/lng points. Optional label and color (blue, cyan, red, amber, green, violet). Remove with remove_line or clear_lines.',parameters:{type:'OBJECT',properties:{points:{type:'ARRAY',items:{type:'OBJECT'}},label:{type:'STRING'},color:{type:'STRING'}},required:['points']}},
  {name:'remove_marker',description:'Remove one VIA-dropped marker from the map by its id or label.',parameters:{type:'OBJECT',properties:{id:{type:'STRING'},label:{type:'STRING'}},required:[]}},
  {name:'remove_line',description:'Remove one drawn line from the map by its id or label.',parameters:{type:'OBJECT',properties:{id:{type:'STRING'},label:{type:'STRING'}},required:[]}},
  {name:'clear_lines',description:'Remove all VIA-drawn lines from the map (measurements, routes, custom lines). Markers are kept.',parameters:{type:'OBJECT',properties:{}}},
  {name:'measure_distance',description:'Measure the straight-line distance between two coordinates and draw it on the KEDIS 3D map.',parameters:{type:'OBJECT',properties:{from_lat:{type:'NUMBER'},from_lng:{type:'NUMBER'},to_lat:{type:'NUMBER'},to_lng:{type:'NUMBER'}},required:['from_lat','from_lng','to_lat','to_lng']}},
  {name:'measure_area',description:'Measure the area of a polygon on the KEDIS 3D map. Pass at least 3 corner points (lat/lng); it draws the polygon ring (drawing needs the 3D map view) and returns the area in square kilometres and hectares.',parameters:{type:'OBJECT',properties:{points:{type:'ARRAY',items:{type:'OBJECT'}}},required:['points']}},
  {name:'get_route',description:'Get a drivable road route between two coordinates (OSRM). Falls back to straight-line distance if road routing is unavailable.',parameters:{type:'OBJECT',properties:{from_lat:{type:'NUMBER'},from_lng:{type:'NUMBER'},to_lat:{type:'NUMBER'},to_lng:{type:'NUMBER'}},required:['from_lat','from_lng','to_lat','to_lng']}},
  {name:'search_pois',description:'Search points of interest around Kericho from OpenStreetMap: government offices, hospitals, clinics, police, fire stations, places of worship, attractions, historic sites, schools, airstrips/airports, hotels, petrol stations, bus stops, post offices, pharmacies, restaurants and sports facilities. Results are plotted on the map.',parameters:{type:'OBJECT',properties:{query:{type:'STRING'},types:{type:'ARRAY',items:{type:'STRING'}}},required:[]}},
  {name:'search_mapillary',description:'Search Mapillary street-level imagery near a location or KEDIS school: returns recent geo-tagged photos (thumbnails, capture time, pano flag) with viewer/embed links. Pass lat and lng (radius in metres, max 50) or school_id for a KEDIS school. Imagery is external evidence from Mapillary contributors — always distinguish it from official KEDIS data.',parameters:{type:'OBJECT',properties:{lat:{type:'NUMBER'},lng:{type:'NUMBER'},radius:{type:'NUMBER'},school_id:{type:'STRING'},limit:{type:'NUMBER'}},required:[]}},
  {name:'upload_mapillary_photo',description:'Upload a field photo to Mapillary street-level imagery for a KEDIS school so it appears on the map for everyone. Pass school_id (or lat/lng) plus the photo as a data URL (data:image/jpeg;base64,...). Use for schools that currently have no street imagery. The upload is attributed to the shared KEDIS Mapillary account and logged in the KEDIS audit trail. Not for inventing imagery — only upload real photos.',parameters:{type:'OBJECT',properties:{school_id:{type:'STRING'},lat:{type:'NUMBER'},lng:{type:'NUMBER'},photo:{type:'STRING'},compass_angle:{type:'NUMBER'}},required:['photo']}},
  {name:'nearby_facilities',description:'Find health facilities (hospitals, clinics, dispensaries) near a point or a KEDIS school. Pass lat/lng or school_id, plus radius_km (default 5) and optional type filter. Returns facilities with distance. GIS is computed by the KEDIS spatial engine (PostGIS) — never invent distances yourself.',parameters:{type:'OBJECT',properties:{school_id:{type:'STRING'},lat:{type:'NUMBER'},lng:{type:'NUMBER'},radius_km:{type:'NUMBER'},type:{type:'STRING'},limit:{type:'NUMBER'}},required:[]}},
  {name:'school_attachment_area',description:'Analyse what lies inside a school\'s attachment/catchment area (a radius around the school): how many other schools, health facilities, and estimated population. Pass school_id and radius_km (default 3). Returns counts, a list of nearby schools/facilities, and the ward population estimate from WorldPop if loaded. GIS is computed by PostGIS via the KEDIS spatial engine.',parameters:{type:'OBJECT',properties:{school_id:{type:'STRING'},radius_km:{type:'NUMBER'}},required:['school_id']}},
  {name:'find_underserved_areas',description:'Identify underserved regions: schools that are far from the nearest other school AND far from the nearest health facility (default thresholds: 2 km from schools, 5 km search radius). Returns a ranked list of underserved schools plus a subcounty roll-up. Use it to recommend where new facilities or support are needed. GIS is computed by PostGIS via the KEDIS spatial engine.',parameters:{type:'OBJECT',properties:{radius_km:{type:'NUMBER'},school_distance_km:{type:'NUMBER'},limit:{type:'NUMBER'}},required:[]}},
  {name:'lookup_admin_unit',description:'Resolve the administrative unit (county, subcounty, ward) for a set of coordinates. Pass lat/lng. Returns the unit chain (county → subcounty → ward) when boundary data is loaded. GIS is computed by PostGIS via the KEDIS spatial engine.',parameters:{type:'OBJECT',properties:{lat:{type:'NUMBER'},lng:{type:'NUMBER'}},required:['lat','lng']}},
  {name:'school_land_area',description:'Estimate a school\'s built-up land area from building footprints (Google Open Buildings data where loaded). Pass school_id. Returns the number of buildings found, built-up area in m² and hectares near the school. If no footprint data is loaded yet, say so clearly.',parameters:{type:'OBJECT',properties:{school_id:{type:'STRING'}},required:['school_id']}},
  {name:'get_population',description:'Get WorldPop population estimates for Kericho. Pass unit (a subcounty/ward name or admin id), or lat/lng to resolve the containing subcounty; with no args it returns the county-wide density choropleth and shows the heatmap. Returns population, density per km², area, year and 95% confidence interval (WorldPop posterior samples). Results are cached in KEDIS (population_stats); the first request for an uncached area returns pending while WorldPop computes — tell the user to check back in a minute or two, then call again with the taskid. Never invent population figures.',parameters:{type:'OBJECT',properties:{unit:{type:'STRING'},lat:{type:'NUMBER'},lng:{type:'NUMBER'},taskid:{type:'STRING'},show_heatmap:{type:'BOOLEAN'}},required:[]}},
  {name:'geocode',description:"Find the coordinates of a place name in Kenya (town, landmark, school area). Returns lat/lng you can fly to or use with get_nearby.",parameters:{type:'OBJECT',properties:{place:{type:'STRING'}},required:['place']}},
  {name:'reverse_geocode',description:'Convert coordinates into a readable place name or address (e.g. to describe the operator\'s current location).',parameters:{type:'OBJECT',properties:{lat:{type:'NUMBER'},lng:{type:'NUMBER'}},required:['lat','lng']}},
  {name:'get_nearby',description:'Find POIs and KEDIS schools near a location. If lat/lng omitted, uses the user\'s enabled location.',parameters:{type:'OBJECT',properties:{lat:{type:'NUMBER'},lng:{type:'NUMBER'},radius_km:{type:'NUMBER'},types:{type:'ARRAY',items:{type:'STRING'}}},required:[]}},
  {name:'get_school_record',description:'Get the full KEDIS record for one school by id or name: health, score, phase, constituency, capacity (students/teachers/ratio), address and contact. Never invent figures.',parameters:{type:'OBJECT',properties:{school_id:{type:'STRING'},name:{type:'STRING'}}}},
  {name:'open_view',description:'Navigate to a KEDIS dashboard view.',parameters:{type:'OBJECT',properties:{view:{type:'STRING'}},required:['view']}},
  {name:'manage_widgets',description:'Control the dashboard widgets so the map gets more room. targets: metrics (left KPI panel), feed (right activity feed), via (your own chat panel), all (both side panels plus your chat), or none (everything — a fully clean map). metrics and feed only exist on the spatial dashboard. actions: minimize (collapse to its header), maximize (expand), toggle, hide (remove it from the screen), show (restore it), reset (restore all panels to defaults), position (move your own panel only — valid with target via — to a corner: bottom-right, bottom-left, top-right, top-left, center-left, center-right). Hide or minimize panels when a clean map view matters, e.g. after flying to a school or showing an analysis, and restore them with show/reset when the operator needs the panels back.',parameters:{type:'OBJECT',properties:{target:{type:'STRING'},action:{type:'STRING'},position:{type:'STRING'}},required:['target','action']}},
  {name:'toggle_layer',description:'Toggle an HDX reference layer on the KEDIS map: subcounties (boundary polygons), facilities (health facilities), rivers, waterbodies, roads, or settlements. Pass layer and on (true/false). The first time a layer is turned on its data loads from the KEDIS spatial layers API (Kericho only); turning it off hides it without refetching. Returns how many features are shown.',parameters:{type:'OBJECT',properties:{layer:{type:'STRING'},on:{type:'BOOLEAN'},fit:{type:'BOOLEAN'}},required:['layer']}},
  {name:'get_layer_summary',description:"Summarize the available HDX reference layers (subcounties, health facilities, rivers, water bodies, roads, settlements) with real counts. Pass layer for one layer's counts broken down by type, or omit it to list every layer's total. Optionally pass subcounty to restrict facility/settlement counts. Data comes from the KEDIS spatial layers API — never invent counts.",parameters:{type:'OBJECT',properties:{layer:{type:'STRING'},subcounty:{type:'STRING'}},required:[]}}
];
function viaNum(v,fallback=0){const n=Number(v);return Number.isFinite(n)?n:fallback}
function viaCleanText(t){return String(t||'').replace(/```[\s\S]*?```/g,' ').replace(/`([^`]*)`/g,'$1').replace(/^#{1,6}\s+/gm,'').replace(/\*\*\*([^*]+)\*\*\*/g,'$1').replace(/\*\*([^*]+)\*\*/g,'$1').replace(/\*([^*\n]+)\*/g,'$1').replace(/~~([^~]+)~~/g,'$1').replace(/[ \t]+/g,' ').trim()}
function viaLinkify(text){const parts=String(text||'').split(/(https?:\/\/[^\s]+)/g);return parts.map((p,i)=>/^https?:\/\//.test(p)?React.createElement('a',{key:i,href:p,target:'_blank',rel:'noreferrer',className:'text-blue-300 underline break-all'},p):p)}
/* Inline markdown → React nodes: `code`, **bold**, *italic*, [links](url). */
function viaInlineMd(text,keyBase){const out=[];const re=/(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*\n]+\*)|(\[[^\]]+\]\([^)]+\))/g;let last=0,m,k=0;while((m=re.exec(text))){if(m.index>last)out.push(text.slice(last,m.index));const tok=m[0];if(tok.startsWith('`'))out.push(React.createElement('code',{key:keyBase+'c'+(k++),className:'px-1 py-0.5 rounded bg-white/10 text-cyan-200 text-[10px] font-mono'},tok.slice(1,-1)));else if(tok.startsWith('**'))out.push(React.createElement('strong',{key:keyBase+'b'+(k++),className:'font-semibold text-white'},tok.slice(2,-2)));else if(tok.startsWith('*'))out.push(React.createElement('em',{key:keyBase+'i'+(k++)},tok.slice(1,-1)));else{const mm=/^\[([^\]]+)\]\(([^)]+)\)$/.exec(tok);if(mm)out.push(React.createElement('a',{key:keyBase+'a'+(k++),href:mm[2],target:'_blank',rel:'noreferrer',className:'text-blue-300 underline break-all'},mm[1]));else out.push(tok)}last=m.index+tok.length}if(last<text.length)out.push(text.slice(last));return out}
/* Light markdown → React: code fences, headers, bullet/numbered lists, paragraphs. */
function viaRenderMd(text){const raw=String(text||'');const nodes=[];const parts=raw.split(/```/);let key=0;const pushInline=(txt,cls)=>nodes.push(React.createElement('p',{key:key++ ,className:cls||'mb-1'},...viaInlineMd(txt,key+'i')));for(let i=0;i<parts.length;i++){if(i%2===1){const code=parts[i].replace(/^[a-zA-Z0-9_+.-]*\n/,'').replace(/\n$/,'');nodes.push(React.createElement('pre',{key:key++,className:'mt-1 mb-1 rounded-lg bg-black/40 border border-white/10 p-2 overflow-x-auto'},React.createElement('code',{className:'font-mono text-[10px] text-emerald-200 whitespace-pre-wrap'},code)));continue}const lines=parts[i].split('\n');let listItems=null;const flushList=()=>{if(!listItems)return;const cls=listItems.type==='ol'?'list-decimal':'list-disc';nodes.push(React.createElement(listItems.type,{key:key++,className:'ml-4 mb-1 space-y-0.5 '+cls},listItems.items.map((it,j)=>React.createElement('li',{key:j},...viaInlineMd(it,key+'l'+j)))));listItems=null};for(const line of lines){const trimmed=line.trim();if(!trimmed){flushList();continue}const h=/^(#{1,4})\s+(.*)$/.exec(trimmed);if(h){flushList();pushInline(h[2],'mt-1 mb-0.5 font-semibold text-white');continue}const ul=/^[-*•]\s+(.*)$/.exec(trimmed);const ol=/^\d+[.)]\s+(.*)$/.exec(trimmed);if(ul||ol){const type=ul?'ul':'ol';const item=(ul?ul[1]:ol[1]).trim();if(!listItems||listItems.type!==type){flushList();listItems={type,items:[]}}listItems.items.push(item);continue}flushList();pushInline(trimmed)}flushList()}return nodes.length?nodes:[raw]}
function viaHaversineKm(lat1,lng1,lat2,lng2){const R=6371,dLat=(Number(lat2)-Number(lat1))*Math.PI/180,dLng=(Number(lng2)-Number(lng1))*Math.PI/180,a=Math.sin(dLat/2)**2+Math.cos(Number(lat1)*Math.PI/180)*Math.cos(Number(lat2)*Math.PI/180)*Math.sin(dLng/2)**2;return 2*R*Math.asin(Math.sqrt(a))}
function viaPolygonAreaM2(pts){const n=pts.length;if(n<3)return 0;const lat0=pts.reduce((s,p)=>s+p.lat,0)/n;const mPerDegLat=111320,mPerDegLng=111320*Math.cos(lat0*Math.PI/180);let sum=0;for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n];sum+=(b.lng-a.lng)*mPerDegLng*(b.lat+a.lat)*mPerDegLat/2}return Math.abs(sum)}
function viaSummary(schools,constituencies){const students=schools.reduce((a,s)=>a+viaNum(s.capacity?.students),0),teachers=schools.reduce((a,s)=>a+viaNum(s.capacity?.teachers),0),scores=schools.map(s=>Number(s.score)).filter(Number.isFinite);return{schools:schools.length,constituencies:constituencies.length,students,teachers,studentTeacherRatio:teachers?Number((students/teachers).toFixed(1)):null,averageScore:scores.length?Math.round(scores.reduce((a,n)=>a+n,0)/scores.length):null,health:{good:schools.filter(s=>s.health==='good').length,warning:schools.filter(s=>s.health==='warning').length,critical:schools.filter(s=>s.health==='critical').length}}}
function viaFindConstituency(name,constituencies){const q=String(name||'').toLowerCase();return constituencies.find(c=>String(c.id).toLowerCase()===q||String(c.name).toLowerCase()===q||String(c.name).toLowerCase().includes(q))}
function viaConstituencyStats(name,schools,constituencies){const c=viaFindConstituency(name,constituencies);if(!c)return null;const rows=schools.filter(s=>String(s.constituency)===String(c.id)),students=rows.reduce((a,s)=>a+viaNum(s.capacity?.students),0),teachers=rows.reduce((a,s)=>a+viaNum(s.capacity?.teachers),0);return{id:c.id,name:c.name,county:c.county,schools:rows.length,students,teachers,ratio:teachers?Number((students/teachers).toFixed(1)):null,averageScore:rows.length?Math.round(rows.reduce((a,s)=>a+viaNum(s.score),0)/rows.length):null,critical:rows.filter(s=>s.health==='critical').length,warning:rows.filter(s=>s.health==='warning').length,good:rows.filter(s=>s.health==='good').length}}
async function viaFetchPlaceWebInfo(o){const qs=new URLSearchParams();if(o?.query)qs.set('query',String(o.query));if(o?.place)qs.set('place',String(o.place));if(o?.place_type)qs.set('place_type',String(o.place_type));if(o?.school_id)qs.set('schoolId',String(o.school_id));if(o?.school_name)qs.set('schoolName',String(o.school_name));const r=await fetch(`${window.KEDIS_API_BASE||''}/api/school-web-info?${qs.toString()}`,{credentials:'include',headers:{...(window.kedisAuthHeaders?window.kedisAuthHeaders():{})}});const body=await r.json().catch(()=>({}));if(!r.ok)throw new Error(body.error||'Public web lookup failed');const d=body.data||{};return{query:d.query||null,place:d.place||d.schoolName||null,placeType:d.placeType||null,schoolId:d.schoolId,schoolName:d.schoolName,contacts:(d.contacts||[]).slice(0,6),emails:(d.emails||[]).slice(0,6),images:(d.images||[]).slice(0,8).map(x=>({url:x.url,source:x.source,title:x.title})),sources:(d.sources||[]).slice(0,6),pages:(d.pages||[]).slice(0,6),fetchedAt:d.fetchedAt,cached:body.cached===true}}
async function viaFetchPois(qs){const r=await fetch(`${window.KEDIS_API_BASE||''}/api/pois?${qs}`,{credentials:'include',headers:{...(window.kedisAuthHeaders?window.kedisAuthHeaders():{})}});const body=await r.json().catch(()=>({}));if(!r.ok)throw new Error(body.error||'POI lookup failed');return body.pois||[]}
async function viaFetchGeocode(qs){const r=await fetch(`${window.KEDIS_API_BASE||''}/api/geocode?${qs}`,{credentials:'include',headers:{...(window.kedisAuthHeaders?window.kedisAuthHeaders():{})}});const body=await r.json().catch(()=>({}));if(!r.ok)throw new Error(body.error||'Geocoding lookup failed');return body}
const viaMlyToken=()=>{try{return (window.KEDIS_MAP_CONFIG||{}).mapillaryToken||''}catch(_){return ''}};
async function viaSpatial(args){const r=await fetch(`${window.KEDIS_API_BASE||''}/api/spatial`,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json',...(window.kedisAuthHeaders?window.kedisAuthHeaders():{})},body:JSON.stringify(args||{})});const body=await r.json().catch(()=>({}));if(!r.ok)throw new Error(body.error||'Spatial query failed');return body}
async function viaFetchWorldpop(args){const r=await fetch(`${window.KEDIS_API_BASE||''}/api/worldpop`,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json',...(window.kedisAuthHeaders?window.kedisAuthHeaders():{})},body:JSON.stringify(args||{})});const body=await r.json().catch(()=>({}));if(!r.ok)throw new Error(body.error||'WorldPop query failed');return body}
async function viaFetchSpatialLayers(qs){const r=await fetch(`${window.KEDIS_API_BASE||''}/api/spatial-layers?${qs}`,{credentials:'include',headers:{...(window.kedisAuthHeaders?window.kedisAuthHeaders():{})}});const body=await r.json().catch(()=>({}));if(!r.ok)throw new Error(body.error||'Spatial layers lookup failed');return body}
async function viaFetchMapillary(qs){const sep=qs.includes('?')?'&':'?';const r=await fetch(`${window.KEDIS_API_BASE||''}/api/mapillary?${qs}${sep}access_token=${encodeURIComponent(viaMlyToken())}`,{credentials:'include',headers:{...(window.kedisAuthHeaders?window.kedisAuthHeaders():{})}});const body=await r.json().catch(()=>({}));if(!r.ok)throw new Error(body.error||'Mapillary imagery lookup failed');return body}
async function viaUploadMapillary(o){const r=await fetch(`${window.KEDIS_API_BASE||''}/api/mapillary-upload`,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json',...(window.kedisAuthHeaders?window.kedisAuthHeaders():{})},body:JSON.stringify({access_token:viaMlyToken(),...o})});const body=await r.json().catch(()=>({}));if(!r.ok)throw new Error(body.error||'Mapillary upload failed');return body}

/* ── VIA turn transport ──────────────────────────────────────────────────────
 * viaStreamTurn: SSE streaming (preferred). The backend streams `delta` events
 * (cumulative text), then `tool_calls` (JSON array) and `done`. If the backend
 * answers with plain JSON (e.g. Zen-only setup) we use it directly. Any stream
 * failure throws so the caller can retry the same turn in JSON mode.
 * viaJsonTurn: the original non-streaming POST — the graceful fallback. */
async function viaStreamTurn(contents, context, onDelta){
  const base=window.KEDIS_API_BASE||'';
  const res=await fetch(`${base}/api/via-text`,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json',Accept:'text/event-stream',...(window.kedisAuthHeaders?window.kedisAuthHeaders():{})},body:JSON.stringify({contents,context,stream:true})});
  if(!res.ok){const body=await res.json().catch(()=>({}));throw new Error(body.error||`VIA request failed (${res.status})`)}
  const ct=res.headers.get('content-type')||'';
  if(!ct.includes('text/event-stream')){
    const body=await res.json().catch(()=>({}));
    return{text:String(body.text||'').trim(),functionCalls:body.functionCalls||[],finishReason:body.finishReason||'STOP',streamed:false}
  }
  const reader=res.body.getReader(),decoder=new TextDecoder();
  let buf='',acc='',toolCalls=null,finishReason='STOP',parsedAny=false;
  for(;;){
    const{done,value}=await reader.read();
    if(done)break;
    buf+=decoder.decode(value,{stream:true});
    const frames=buf.split('\n\n');
    buf=frames.pop();
    for(const frame of frames){
      let event='message',data='';
      for(const line of frame.split('\n')){
        if(line.startsWith('event:'))event=line.slice(6).trim();
        else if(line.startsWith('data:'))data+=(data?'\n':'')+line.slice(5).trim();
      }
      if(!data)continue;
      parsedAny=true;
      if(data==='[DONE]')continue;
      let obj;try{obj=JSON.parse(data)}catch{continue}
      if(event==='delta'&&typeof obj.text==='string'){acc=obj.text;if(onDelta)onDelta(acc)}
      else if(event==='tool_calls'&&Array.isArray(obj.calls))toolCalls=obj.calls;
      else if(event==='done'){finishReason=obj.finishReason||finishReason}
      else if(event==='error')throw new Error(obj.error||'VIA stream error');
    }
  }
  return{text:acc.trim(),functionCalls:toolCalls||[],finishReason,streamed:parsedAny}
}
async function viaJsonTurn(contents,context){
  const base=window.KEDIS_API_BASE||'';
  const res=await fetch(`${base}/api/via-text`,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json',...(window.kedisAuthHeaders?window.kedisAuthHeaders():{})},body:JSON.stringify({contents,context})});
  const body=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(body.error||`VIA request failed (${res.status})`);
  if(body.functionCalls&&body.functionCalls.length)return{functionCalls:body.functionCalls,text:''};
  return{text:String(body.text||'').trim(),functionCalls:[],finishReason:body.finishReason||'STOP'}
}
async function executeVIA(name, args, ctx) {
  const { schools, constituencies, currentView, onNavigate } = ctx;
  const map = viaHandProxy(window.kedisMapController || window.godseyeMapController, schools, constituencies);switch(name){case'get_dashboard_summary':return viaSummary(schools,constituencies);case'find_priority_schools':{let rows=schools.slice();if(args?.constituency){const c=viaFindConstituency(args.constituency,constituencies);if(c)rows=rows.filter(s=>String(s.constituency)===String(c.id))}const health=String(args?.health||'').toLowerCase();if(['good','warning','critical'].includes(health))rows=rows.filter(s=>s.health===health);const sort=String(args?.sort||'score').toLowerCase();rows.sort((a,b)=>sort==='students'?viaNum(b.capacity?.students)-viaNum(a.capacity?.students):sort==='ratio'?viaNum(b.capacity?.ratio)-viaNum(a.capacity?.ratio):viaNum(a.score)-viaNum(b.score));const limit=Math.min(20,Math.max(1,viaNum(args?.limit,8)));return rows.slice(0,limit).map(s=>({id:String(s.id),name:s.name,constituency:s.constituency,health:s.health,score:s.score,students:viaNum(s.capacity?.students),teachers:viaNum(s.capacity?.teachers),ratio:s.capacity?.ratio||null}))}case'compare_constituencies':return{first:viaConstituencyStats(args.first,schools,constituencies),second:viaConstituencyStats(args.second,schools,constituencies)};case'focus_constituency':return map?.focusConstituency?.(args.constituency)||{ok:false,reason:'3D map is not ready'};case'select_school':return map?.selectSchool?.(args.school_id)||{ok:false,reason:'3D map is not ready'};case'highlight_schools':return map?.highlightSchools?.(args.ids||[])||{ok:false,reason:'3D map is not ready'};case'zoom_map':return map?.zoom?.(args.delta)||{ok:false,reason:'3D map is not ready'};case'set_map_mode':return map?.setMode?.(args.mode)||{ok:false,reason:'3D map is not ready'};case'set_health_filter':return map?.setHealthFilter?.(args.status)||{ok:false,reason:'3D map is not ready'};case'set_map_view':return map?.setView?.(String(args.view||'terrain').toLowerCase())||{ok:false,reason:'3D map is not ready'};case'get_map_state':return map?.getState?.()||{ok:false,reason:'3D map is not ready'};case'fetch_place_web_info':{const wi=await viaFetchPlaceWebInfo({query:args?.query,place:args?.place,place_type:args?.place_type,school_id:args?.school_id,school_name:args?.school_name});window.__viaLastWebPreview=wi;return wi}case'get_school_record':{const q=String(args?.school_id??args?.name??'').trim().toLowerCase();if(!q)return{ok:false,error:'Provide a school_id or name'};const hit=schools.find(s=>String(s.id).toLowerCase()===q||String(s.name||'').toLowerCase()===q||String(s.name||'').toLowerCase().includes(q));if(!hit)return{ok:false,error:'School not found in KEDIS data'};return{ok:true,id:String(hit.id),name:hit.name,phase:hit.phase,constituency:hit.constituency,health:hit.health,score:hit.score,address:hit.address??null,contact:hit.contact??null,source:hit.source??null,capacity:hit.capacity||null}}case'set_panel':{const panel=args?.panel==='right'?'right':'left';const content={kind:String(args?.kind||'text')};if(content.kind==='school'&&args?.school_id){const s=schools.find(x=>String(x.id)===String(args.school_id));if(s){content.schoolId=String(s.id);content.name=s.name;content.health=s.health;content.score=s.score;content.constituency=s.constituency;content.students=viaNum(s.capacity?.students);content.teachers=viaNum(s.capacity?.teachers);content.ratio=s.capacity?.ratio||null;content.lat=s.lat;content.lng=s.lng;content.description=s.description||s.notes||s.address||''}}if(content.kind==='images'){try{const wi=await viaFetchPlaceWebInfo({query:args?.query,place:args?.place,place_type:args?.place_type,school_id:args?.school_id,school_name:args?.school_name});content.images=wi.images;content.pages=wi.pages;content.sources=wi.sources;content.schoolName=wi.schoolName;content.place=wi.place||wi.query;content.placeType=wi.placeType}catch(e){content.error=e.message}}if(content.kind==='pois'&&Array.isArray(args?.pois))content.pois=args.pois.slice(0,30);if(args?.title)content.title=String(args.title);if(args?.body)content.body=String(args.body);if(Array.isArray(args?.bullets))content.bullets=args.bullets.map(String);if(args?.distance_km!=null)content.distanceKm=viaNum(args.distance_km);if(args?.route_km!=null)content.routeKm=viaNum(args.route_km);if(args?.duration_min!=null)content.durationMin=viaNum(args.duration_min);if(args?.from)content.from=args.from;if(args?.to)content.to=args.to;window.dispatchEvent(new CustomEvent('kedis-widget-update',{detail:{panel,content}}));return{ok:true,panel,kind:content.kind}}case'show_school_twin':{const s=schools.find(x=>String(x.id)===String(args?.school_id));if(!s)return{ok:false,reason:'School not found'};const panel=args?.panel==='right'?'right':'left';const content={kind:'school',schoolId:String(s.id),name:s.name,health:s.health,score:s.score,constituency:s.constituency,students:viaNum(s.capacity?.students),teachers:viaNum(s.capacity?.teachers),ratio:s.capacity?.ratio||null,lat:s.lat,lng:s.lng,description:s.description||s.notes||s.address||''};window.dispatchEvent(new CustomEvent('kedis-widget-update',{detail:{panel,content}}));map?.selectSchool?.(s.id);return{ok:true,school:s.name,panel}}case'get_user_location':return window.kedisUserLocation?{ok:true,location:window.kedisUserLocation}:{ok:false,reason:'Location not enabled — the user must tap "Enable my location" first'};case'mark_location':return map?.addMarker?.({lat:args?.lat,lng:args?.lng,label:args?.label,color:args?.color})||{ok:false,reason:'3D map is not ready'};case'clear_markers':return map?.clearMarkers?.()||{ok:false,reason:'3D map is not ready'};case'draw_line':{const pts=(Array.isArray(args?.points)?args.points:[]).map(p=>({lat:viaNum(p?.lat),lng:viaNum(p?.lng)})).filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng));if(pts.length<2)return{ok:false,error:'Provide at least 2 points (lat/lng)'};const r=map?.drawLine?.(pts,{type:'draw',label:args?.label,color:args?.color});if(r?.ok){window.dispatchEvent(new CustomEvent('kedis-widget-update',{detail:{panel:'right',content:{kind:'text',title:args?.label||'Drawn line',body:`Line drawn across ${pts.length} points. Remove it with remove_line or clear_lines.`}}}))}return r||{ok:false,reason:'3D map is not ready'}}case'remove_marker':return map?.removeMarker?.(args?.id||args?.label)||{ok:false,reason:'3D map is not ready'};case'remove_line':return map?.removeLine?.(args?.id||args?.label)||{ok:false,reason:'3D map is not ready'};case'clear_lines':return map?.clearLines?.()||{ok:false,reason:'3D map is not ready'};case'measure_distance':{const r=map?.measureDistance?.({lat:args?.from_lat,lng:args?.from_lng},{lat:args?.to_lat,lng:args?.to_lng});if(r?.ok){window.dispatchEvent(new CustomEvent('kedis-widget-update',{detail:{panel:'right',content:{kind:'distance',from:{lat:args?.from_lat,lng:args?.from_lng},to:{lat:args?.to_lat,lng:args?.to_lng},distanceKm:r.km,title:'Straight-line distance'}}}))}return r||{ok:false,reason:'3D map is not ready'}}case'measure_area':{const pts=(Array.isArray(args?.points)?args.points:[]).map(p=>({lat:viaNum(p?.lat),lng:viaNum(p?.lng)})).filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng));if(pts.length<3)return{ok:false,error:'Provide at least 3 corner points (lat/lng)'};const closed=[...pts,pts[0]];const m2=viaPolygonAreaM2(pts);const km2=m2/1e6,ha=m2/1e4;const ring=map?.drawLine?.(closed,{type:'measure',label:`${km2.toFixed(2)} km²`});window.dispatchEvent(new CustomEvent('kedis-widget-update',{detail:{panel:'right',content:{kind:'text',title:'Area measurement',body:`Area ≈ ${km2.toFixed(2)} km² (${ha.toFixed(1)} ha) across ${pts.length} corners.`}}}));return{ok:true,areaKm2:Number(km2.toFixed(3)),areaHectares:Number(ha.toFixed(1)),corners:pts.length,drawn:!!ring}}case'get_route':{const r=await (map?.getRoute?.({lat:args?.from_lat,lng:args?.from_lng},{lat:args?.to_lat,lng:args?.to_lng})||Promise.resolve({ok:false,reason:'3D map is not ready'}));if(r.ok){window.dispatchEvent(new CustomEvent('kedis-widget-update',{detail:{panel:'right',content:{kind:'distance',from:{lat:args?.from_lat,lng:args?.from_lng},to:{lat:args?.to_lat,lng:args?.to_lng},distanceKm:r.km,routeKm:r.km,durationMin:r.durationMin,title:'Road route'}}}))}return r}case'search_pois':{const qs=new URLSearchParams();if(args?.query)qs.set('q',args.query);if(Array.isArray(args?.types)&&args.types.length)qs.set('types',args.types.join(','));const pois=await viaFetchPois(qs.toString());map?.loadPois?.(pois,{fit:true});window.dispatchEvent(new CustomEvent('kedis-widget-update',{detail:{panel:'right',content:{kind:'pois',pois:pois.slice(0,20),title:args?.query?`POIs: ${args.query}`:'Nearby POIs'}}}));return{ok:true,count:pois.length,pois:pois.slice(0,25)}}
case'search_mapillary':{let lat=viaNum(args?.lat),lng=viaNum(args?.lng);let schoolHit=null;if(!lat||!lng){const q=String(args?.school_id??'').trim();if(q){schoolHit=schools.find(s=>String(s.id)===q);if(schoolHit){lat=viaNum(schoolHit.lat);lng=viaNum(schoolHit.lng)}}}if(!lat||!lng)return{ok:false,error:'Provide lat/lng or a school_id'};const radius=Math.min(50,Math.max(1,viaNum(args?.radius,50)));const limit=Math.min(20,Math.max(1,viaNum(args?.limit,8)));const d=await viaFetchMapillary(`lat=${lat}&lng=${lng}&radius=${radius}&limit=${limit}`);const images=(d.images||[]).slice(0,20);window.dispatchEvent(new CustomEvent('kedis-widget-update',{detail:{panel:'right',content:{kind:'mapillary',images,title:schoolHit?`Street imagery: ${schoolHit.name}`:`Street imagery near ${lat.toFixed(4)}, ${lng.toFixed(4)}`,place:schoolHit?.name||null,lat,lng,note:d.count===0?'No Mapillary imagery found near this point yet — field agents can upload some.':null}}}));return{ok:true,count:images.length,images:images.map(i=>({id:i.id,lat:i.lat,lng:i.lng,capturedAt:i.capturedAt,isPano:i.isPano,thumb:i.thumb,viewerUrl:i.viewerUrl,embedUrl:i.embedUrl,qualityScore:i.qualityScore}))}}
case'upload_mapillary_photo':{const photo=String(args?.photo||'').trim();if(!/^data:image\/[a-z+]+;base64,/i.test(photo))return{ok:false,error:'Pass a real photo as a data URL (data:image/jpeg;base64,...)'};let lat=viaNum(args?.lat),lng=viaNum(args?.lng);const q=String(args?.school_id??'').trim();const schoolHit=q?schools.find(s=>String(s.id)===q):null;if(schoolHit){lat=viaNum(schoolHit.lat);lng=viaNum(schoolHit.lng)}if(!lat||!lng)return{ok:false,error:'Provide lat/lng or a school_id for the photo location'};const d=await viaUploadMapillary({photo,lat,lng,school_id:q||null,compass_angle:args?.compass_angle,filename:`kedis_${q||'field'}_${Date.now()}.jpg`});window.dispatchEvent(new CustomEvent('kedis-widget-update',{detail:{panel:'right',content:{kind:'text',title:'Street imagery upload',body:`Uploaded to Mapillary${schoolHit?' for '+schoolHit.name:''}. ${d.note||'It will appear on the map once processed.'}`}}}));return{ok:true,imageId:d.imageId,geoTagged:d.geoTagged,viewerUrl:d.viewerUrl,note:d.note}}
case'nearby_facilities':{let lat=viaNum(args?.lat),lng=viaNum(args?.lng);let schoolHit=null;if((!lat||!lng)&&args?.school_id){schoolHit=schools.find(s=>String(s.id)===String(args.school_id));if(schoolHit){lat=viaNum(schoolHit.lat);lng=viaNum(schoolHit.lng)}}if(!lat||!lng)return{ok:false,error:'Provide lat/lng or a school_id'};const d=await viaSpatial({op:'nearby_facilities',lat,lng,school_id:args?.school_id,radius_km:viaNum(args?.radius_km,5),type:args?.type||'',limit:viaNum(args?.limit,25)});if(d.facilities?.length){map?.loadPois?.(d.facilities.map(f=>({name:f.name,type:f.type||'health',lat:f.lat,lng:f.lng,distanceKm:f.distanceKm,category:f.type||'facility'})),{fit:false})}window.dispatchEvent(new CustomEvent('kedis-widget-update',{detail:{panel:'right',content:{kind:'spatial',op:'facilities',title:schoolHit?`Health facilities near ${schoolHit.name}`:`Health facilities within ${d.radiusKm} km`,items:d.facilities||[],count:d.count,note:d.count===0?'No health facilities found in this radius yet — HDX facility data may not be loaded for this area.':null,engine:d.engine}}}));return{ok:true,count:d.count,facilities:(d.facilities||[]).slice(0,20),engine:d.engine}}
case'school_attachment_area':{const q=String(args?.school_id??'').trim();if(!q)return{ok:false,error:'Provide a school_id'};const d=await viaSpatial({op:'school_attachment_area',school_id:q,radius_km:viaNum(args?.radius_km,3)});if(d.schools?.length){map?.highlightSchools?.(d.schools.slice(0,40).map(s=>s.id))}window.dispatchEvent(new CustomEvent('kedis-widget-update',{detail:{panel:'right',content:{kind:'spatial',op:'attachment',title:`Attachment area: ${d.school?.name||''}`,school:d.school,radiusKm:d.radiusKm,areaKm2:d.areaKm2,schoolsInside:d.schoolsInside,facilitiesInside:d.facilitiesInside,population:d.population,items:[...(d.schools||[]).map(s=>({name:s.name,type:'school',sub:s.subcounty||null,distanceKm:s.distanceKm,health:s.health})),...(d.facilities||[]).map(f=>({name:f.name,type:f.type||'facility',distanceKm:f.distanceKm}))],count:(d.schoolsInside||0)+(d.facilitiesInside||0),engine:d.engine}}}));return{ok:true,school:d.school,radiusKm:d.radiusKm,areaKm2:d.areaKm2,schoolsInside:d.schoolsInside,facilitiesInside:d.facilitiesInside,population:d.population,schools:(d.schools||[]).slice(0,15),facilities:(d.facilities||[]).slice(0,10),engine:d.engine}}
case'find_underserved_areas':{const d=await viaSpatial({op:'find_underserved_areas',radius_km:viaNum(args?.radius_km,5),school_distance_km:viaNum(args?.school_distance_km,2)});if(d.schools?.length){map?.highlightSchools?.(d.schools.slice(0,50).map(s=>s.id))}window.dispatchEvent(new CustomEvent('kedis-widget-update',{detail:{panel:'right',content:{kind:'spatial',op:'underserved',title:`Underserved areas (${d.count})`,items:d.schools||[],bySubcounty:d.bySubcounty||{},criteria:d.criteria,engine:d.engine}}}));return{ok:true,count:d.count,criteria:d.criteria,bySubcounty:d.bySubcounty||{},schools:(d.schools||[]).slice(0,30),engine:d.engine}}
case'lookup_admin_unit':{const lat=viaNum(args?.lat),lng=viaNum(args?.lng);if(!lat||!lng)return{ok:false,error:'Provide lat and lng'};const d=await viaSpatial({op:'lookup_admin_unit',lat,lng});return{ok:true,lat,lng,unit:d.unit,chain:d.chain||[],engine:d.engine}}
case'school_land_area':{const q=String(args?.school_id??'').trim();if(!q)return{ok:false,error:'Provide a school_id'};const d=await viaSpatial({op:'school_land_area',school_id:q});const s=schools.find(x=>String(x.id)===q);window.dispatchEvent(new CustomEvent('kedis-widget-update',{detail:{panel:'right',content:{kind:'spatial',op:'land',title:`Land estimate: ${s?.name||d.school?.name||''}`,school:d.school,buildings:d.buildings,builtUpM2:d.builtUpM2,builtUpHectares:d.builtUpHectares,note:d.note,engine:d.engine}}}));return{ok:true,school:d.school,buildings:d.buildings,builtUpM2:d.builtUpM2,builtUpHectares:d.builtUpHectares,note:d.note,engine:d.engine}}case'get_population':{const body={op:'unit'};if(args?.unit)body.unit=String(args.unit);else if(args?.lat!=null&&args?.lng!=null){body.lat=viaNum(args.lat);body.lng=viaNum(args.lng)}else body.op='choropleth';if(args?.taskid)body.taskid=String(args.taskid);const d=await viaFetchWorldpop(body);if(d.pending){window.dispatchEvent(new CustomEvent('kedis-widget-update',{detail:{panel:'right',content:{kind:'population',op:'pending',title:`Population: ${d.unit?.name||'Kericho'}`,taskid:d.taskid,note:d.note}}}));return{ok:true,pending:true,taskid:d.taskid,unit:d.unit,note:d.note}}if(d.op==='choropleth'&&d.geojson){if(map?.loadPopulationLayer)map.loadPopulationLayer(d.geojson,{fit:true});if(args?.show_heatmap===false&&map?.togglePopulationLayer)map.togglePopulationLayer(false);window.dispatchEvent(new CustomEvent('kedis-widget-update',{detail:{panel:'right',content:{kind:'population',op:'choropleth',title:'Population density — Kericho',units:d.units||[],pending:d.pending||[],ready:d.ready,note:d.note}}}));return{ok:true,count:(d.units||[]).length,ready:d.ready,pending:(d.pending||[]).map(p=>p.name),units:(d.units||[]).map(u=>({name:u.name,population:u.population,densityKm2:u.densityKm2}))}}if(d.unit&&d.population!=null){const fc=d.polygon?{type:'FeatureCollection',features:[{type:'Feature',properties:{name:d.unit.name,densityKm2:d.densityKm2,population:d.population,year:d.year},geometry:d.polygon}]}:null;if(fc&&map?.loadPopulationLayer)map.loadPopulationLayer(fc,{fit:true});window.dispatchEvent(new CustomEvent('kedis-widget-update',{detail:{panel:'right',content:{kind:'population',op:'unit',title:`Population: ${d.unit.name}`,unit:d.unit,population:d.population,densityKm2:d.densityKm2,areaKm2:d.areaKm2,year:d.year,confidence95:d.confidence95,source:d.source,cached:d.cached}}}));return{ok:true,unit:d.unit,population:d.population,densityKm2:d.densityKm2,areaKm2:d.areaKm2,year:d.year,confidence95:d.confidence95,cached:d.cached}}return{ok:false,error:d.error||'No population data returned'}}case'geocode':{const place=String(args?.place||'').trim();if(!place)return{ok:false,error:'Provide a place name'};const d=await viaFetchGeocode('q='+encodeURIComponent(place));if(d.status!=='ok'||!d.results?.length)return{ok:false,error:d.error||'Place not found'};return{ok:true,query:place,results:d.results.slice(0,5)}}case'reverse_geocode':{const lat=viaNum(args?.lat),lng=viaNum(args?.lng);if(!lat||!lng)return{ok:false,error:'Provide lat and lng'};const d=await viaFetchGeocode('lat='+lat+'&lng='+lng);if(d.status!=='ok'||!d.result)return{ok:false,error:d.error||'No place found for those coordinates'};return{ok:true,place:d.result}}case'get_nearby':{let lat=viaNum(args?.lat),lng=viaNum(args?.lng);if(!lat||!lng){const ul=window.kedisUserLocation;lat=viaNum(ul?.lat);lng=viaNum(ul?.lng)}if(!lat||!lng)return{ok:false,reason:'No location — pass lat/lng or enable "my location"'};const radius=Math.max(1,viaNum(args?.radius_km,10));const qs=new URLSearchParams({lat:String(lat),lng:String(lng),radius_km:String(radius)});if(Array.isArray(args?.types)&&args.types.length)qs.set('types',args.types.join(','));const pois=await viaFetchPois(qs.toString());map?.loadPois?.(pois,{fit:false});const nearSchools=schools.map(s=>({id:String(s.id),name:s.name,health:s.health,distanceKm:Number(viaHaversineKm(lat,lng,s.lat,s.lng).toFixed(2))})).filter(s=>s.distanceKm<=radius).sort((a,b)=>a.distanceKm-b.distanceKm).slice(0,10);window.dispatchEvent(new CustomEvent('kedis-widget-update',{detail:{panel:'right',content:{kind:'pois',pois:pois.slice(0,15),title:`Near ${lat.toFixed(4)}, ${lng.toFixed(4)}`,schoolsNearby:nearSchools}}}));return{ok:true,lat,lng,radiusKm:radius,poiCount:pois.length,pois:pois.slice(0,20).map(p=>({name:p.name,type:p.type,distanceKm:p.distanceKm})),schoolsNearby:nearSchools}}case'open_view':{const allowed=['spatial_view','directory','analytics','human_resources','crm','inspections','reports','alerts','user_management'];const view=allowed.includes(args?.view)?args.view:'spatial_view';onNavigate(view);return{ok:true,view,previousView:currentView}}case'manage_widgets':{const target=String(args?.target||'all').toLowerCase();const action=String(args?.action||'toggle').toLowerCase();const position=String(args?.position||'').toLowerCase();window.dispatchEvent(new CustomEvent('kedis-widget-control',{detail:{target,action,position}}));return{ok:true,target,action,position:position||undefined}}case'toggle_layer':{const layer=String(args?.layer||'').trim();if(!layer)return{ok:false,error:'Provide a layer name (subcounties, facilities, rivers, waterbodies, roads, settlements)'};const on=args?.on!==false;const r=map?.toggleSpatialLayer?.(layer,on,{fit:args?.fit!==false&&on});if(!r)return{ok:false,reason:'3D map is not ready'};const d=await r;if(!d?.ok)return{ok:false,error:d?.error||'Layer toggle failed'};window.dispatchEvent(new CustomEvent('kedis-widget-update',{detail:{panel:'right',content:{kind:'spatial',op:'layers',title:d.visible?`Layer on: ${d.layer}`:`Layer off: ${d.layer}`,total:d.count,items:[{name:d.layer,sub:d.visible?`${d.count||0} features shown`:'hidden'}],note:d.note||null}}}));return{ok:true,layer:d.layer,visible:d.visible,count:d.count}}case'get_layer_summary':{const qs=new URLSearchParams();qs.set('summary','1');if(args?.layer)qs.set('layer',String(args.layer));if(args?.subcounty)qs.set('subcounty',String(args.subcounty));const d=await viaFetchSpatialLayers(qs.toString());if(!d?.ok)return{ok:false,error:d?.error||'Layer summary failed'};const byType=d.byType||{};const all=d.layers?Object.entries(d.layers).map(([k,v])=>({name:v.label||k,sub:String(v.total)})):null;const items=all||Object.entries(byType).map(([k,v])=>({name:k,sub:String(v)}));window.dispatchEvent(new CustomEvent('kedis-widget-update',{detail:{panel:'right',content:{kind:'spatial',op:'layers',title:d.layer?`${d.label||d.layer} — ${d.total||0}`:'Spatial reference layers',total:d.total||0,byType,items:items.slice(0,14),note:d.note||null}}}));return{ok:true,layer:d.layer||null,total:d.total||0,byType,layers:d.layers||null}}default:return{ok:false,error:`Unknown VIA tool: ${name}`}}}

/* Command-line bridge: the command bar and keyboard console can control the same map/VIA tool surface. */ 
if(!window.__kedisViaCommandBound){window.__kedisViaCommandBound=true;window.addEventListener('kedis-command',async event=>{const raw=String(event.detail||'').trim();if(!raw)return;const q=raw.toLowerCase();const map=viaHandProxy(window.kedisMapController||window.godseyeMapController);const emit=text=>window.dispatchEvent(new CustomEvent('kedis-command-result',{detail:text}));if(q==='via'||q==='ask via'||q.includes('talk to via')){document.querySelector('button[data-via-open]')?.click();emit('VIA COMMAND CHANNEL ACTIVATED');return}if(q.includes('aerial')){const r=map?.setView?.('aerial');emit(r?.ok?'MAP MODE // AERIAL':(r?.reason||'MAP NOT READY'));return}if(q.includes('globe')){const r=map?.setView?.('globe');emit(r?.ok?'MAP MODE // GLOBE':(r?.reason||'MAP NOT READY'));return}if(q.includes('terrain')){const r=map?.setView?.('terrain');emit(r?.ok?'MAP MODE // TERRAIN':(r?.reason||'MAP NOT READY'));return}if(q.includes('standard')){const r=map?.setView?.('standard');emit(r?.ok?'MAP MODE // STANDARD':(r?.reason||'MAP NOT READY'));return}if(q.includes('zoom in')){map?.zoom?.(2);emit('ZOOM // IN');return}if(q.includes('zoom out')){map?.zoom?.(-2);emit('ZOOM // OUT');return}if(q.includes('critical')){try{const data=await fetch(`${window.KEDIS_API_BASE||''}/api/schools?view=map`,{credentials:'include',headers:{...(window.kedisAuthHeaders?window.kedisAuthHeaders():{})}}).then(r=>r.json());const ids=(data.schools||[]).filter(s=>s.health==='critical').map(s=>String(s.id));map?.highlightSchools?.(ids);emit(`FOCUS // ${ids.length} CRITICAL NODES`)}catch{emit('KEDIS DATA UNAVAILABLE')}return}if(q.includes('warning')){map?.setHealthFilter?.('warning');emit('FILTER // WARNING NODES');return}if(q.includes('good')||q.includes('healthy')){map?.setHealthFilter?.('good');emit('FILTER // HEALTHY NODES');return}if(q.includes('reset filter')||q.includes('show all')){map?.setHealthFilter?.('all');emit('FILTER // ALL NODES');return}if(q.includes('focus ')){const name=raw.slice(q.indexOf('focus ')+6).trim();const r=map?.focusConstituency?.(name);emit(r?.ok?`FOCUS // ${name.toUpperCase()}`:(r?.reason||'CONSTITUENCY NOT FOUND'));return}try{const data=await fetch(`${window.KEDIS_API_BASE||''}/api/schools`,{credentials:'include',headers:{...(window.kedisAuthHeaders?window.kedisAuthHeaders():{})}}).then(r=>r.json());const rows=data.schools||[];const hit=rows.find(s=>String(s.name||'').toLowerCase().includes(q)||String(s.constituency||'').toLowerCase().includes(q));if(hit){const r=map?.selectSchool?.(hit.id);emit(r?.ok?`NODE // ${hit.name}`:'MAP NOT READY');}else emit('NO DIRECT MATCH // ASK VIA FOR NATURAL LANGUAGE ANALYSIS')}catch{emit('KEDIS DATA UNAVAILABLE')}})}

/* Map a corner name to an on-screen panel position (used by manage_widgets position). */
function viaCornerPos(name) {
  const W = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const H = typeof window !== 'undefined' ? window.innerHeight : 800;
  const w = Math.min(380, W - 32), h = Math.min(520, H - 40), m = 16;
  const key = String(name || '').toLowerCase().replace(/[\s_-]+/g, '-');
  switch (key) {
    case 'bottom-right': return { x: W - w - m, y: H - h - m };
    case 'bottom-left': return { x: m, y: H - h - m };
    case 'top-right': return { x: W - w - m, y: 72 };
    case 'top-left': return { x: m, y: 72 };
    case 'center-right': return { x: W - w - m, y: Math.max(72, (H - h) / 2) };
    case 'center-left': return { x: m, y: Math.max(72, (H - h) / 2) };
    default: return null;
  }
}

const VIA_SUGGESTED_PROMPTS = [
  'Show schools with poor water access',
  'Find the five highest-risk schools',
  'Compare Kericho East and Kericho West',
  'Show overdue inspections',
  'Find schools within 5km of a health centre',
  'Show schools with incomplete GPS',
  'Explain this map',
  'Which schools need attention right now?',
];
const VIA_TRANSCRIPT_KEY = 'kedis_via_transcript_v1';

function VIAImpl({ schools = [], constituencies = [], currentView = 'spatial_view', selectedSchool = null, onNavigate = () => {} }) {
  const [status, setStatus] = useState('idle');            // idle | thinking | error
  const [panel, setPanel] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [error, setError] = useState('');
  const [transcript, setTranscript] = useState([]);
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const historyRef = useRef([]);
  const recRef = useRef(null);          // Web Speech API recognition instance
  const voiceBufferRef = useRef('');    // accumulated final transcript while speaking
  const voiceSupported = typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  const fabRef = useRef(null);
  const panelRef = useRef(null);
  const inputRef = useRef(null);
  const formRef = useRef(null);
  const dragRef = useRef(null);
  const suppressClickRef = useRef(false);
  const [fabPos, setFabPos] = useState(null);   // {x,y} after drag; null = default corner
  const [panelPos, setPanelPos] = useState(null);

  const summary = useMemo(() => viaSummary(schools, constituencies), [schools, constituencies]);

  /* Currently selected school (from the host app) — included in every turn so
   * VIA can answer "what am I looking at?" and act on the selected record
   * without the operator naming it. */
  const selectedSchoolInfo = useMemo(() => {
    if (!selectedSchool) return null;
    const s = selectedSchool;
    return {
      id: String(s.id),
      name: s.name,
      health: s.health,
      score: s.score,
      phase: s.phase,
      constituency: s.constituency,
      students: viaNum(s.capacity?.students),
      teachers: viaNum(s.capacity?.teachers),
      ratio: s.capacity?.ratio || null,
      lat: s.lat,
      lng: s.lng,
    };
  }, [selectedSchool]);

  /* Transcript survives a refresh: persisted to sessionStorage (finalised
   * messages only — streaming bubbles are never saved). */
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(VIA_TRANSCRIPT_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length) setTranscript(arr.slice(-8).map(x => ({ ...x, streaming: false })));
      }
    } catch (_) {}
  }, []);

  useEffect(() => {
    try {
      const saved = transcript.filter(x => !x.streaming);
      if (saved.length) sessionStorage.setItem(VIA_TRANSCRIPT_KEY, JSON.stringify(saved.slice(-8)));
      else sessionStorage.removeItem(VIA_TRANSCRIPT_KEY);
    } catch (_) {}
  }, [transcript]);

  const clearConversation = useCallback(() => {
    historyRef.current = [];
    setTranscript([]);
    setError('');
    try { sessionStorage.removeItem(VIA_TRANSCRIPT_KEY); } catch (_) {}
  }, []);

  const startDrag = (e, el) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // Only bail if the press was on a nested button (inside the panel body).
    // The FAB itself is a <button> — dragging it is allowed.
    const inner = e.target.closest('button');
    if (inner && inner !== el) return;
    const rect = el.getBoundingClientRect();
    dragRef.current = { el, startX: e.clientX, startY: e.clientY, origLeft: rect.left, origTop: rect.top, moved: false };
    try { el.setPointerCapture(e.pointerId); } catch (_) {}
    try { window.KEDISSounds?.play?.('command'); } catch (_) {}
  };

  const moveDrag = (e) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX, dy = e.clientY - d.startY;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) > 6) d.moved = true;
    if (d.moved) {
      d.el.style.left = (d.origLeft + dx) + 'px';
      d.el.style.top = (d.origTop + dy) + 'px';
    }
  };

  const endDrag = (e, kind) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d || !d.moved) return;
    suppressClickRef.current = true;
    const rect = d.el.getBoundingClientRect();
    const x = Math.max(4, Math.min(window.innerWidth - rect.width - 4, rect.left));
    const y = Math.max(4, Math.min(window.innerHeight - rect.height - 4, rect.top));
    d.el.style.left = x + 'px'; d.el.style.top = y + 'px';
    if (kind === 'fab') setFabPos({ x, y }); else setPanelPos({ x, y });
    try { window.KEDISSounds?.play?.('activate'); } catch (_) {}
  };

  const close = useCallback(() => {
    setPanel(false);
    setCollapsed(false);
    setStatus('idle');
  }, []);

  // Focus input when panel opens
  useEffect(() => {
    if (panel && inputRef.current) {
      // Small delay to ensure render is complete
      setTimeout(() => { inputRef.current?.focus(); }, 50);
    }
  }, [panel]);

  useEffect(() => {
    const h = e => {
      const d = e.detail;
      const text = typeof d === 'string' ? d : (d && d.text ? d.text : '');
      if (text && /error|failed|unavailable|invalid|not ready|not found|no direct match/i.test(text)) setError(text);
    };
    window.addEventListener('kedis-command-result', h);
    return () => window.removeEventListener('kedis-command-result', h);
  }, []);

  const sendText = useCallback(async text => {
    const q = String(text || '').trim();
    if (!q) return;
    setError('');
    setPanel(true);
    setCollapsed(false);
    setTranscript(t => [...t.slice(-7), { role: 'user', text: q }]);
    setStatus('thinking');
    try { window.dispatchEvent(new CustomEvent('kedis-via-processing')); } catch (_) {}
    const contents = (historyRef.current || []).concat([{ role: 'user', parts: [{ text: q }] }]);
    const context = { currentView, summary, selectedSchool: selectedSchoolInfo, userLocation: window.kedisUserLocation || null };
    let streamId = null;
    try {
      for (let round = 0; round < 10; round++) {
        let turn;
        try {
          turn = await viaStreamTurn(contents, context, delta => {
            if (!streamId) {
              streamId = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
              setTranscript(t => [...t.slice(-8), { role: 'via', id: streamId, streaming: true, text: delta }]);
            } else {
              setTranscript(t => t.map(x => x.id === streamId ? { ...x, text: delta } : x));
            }
          });
        } catch (streamErr) {
          console.warn('[VIA] stream failed — retrying turn in JSON mode:', streamErr);
          turn = await viaJsonTurn(contents, context);
        }
        if (turn.functionCalls && turn.functionCalls.length) {
          if (streamId) { setTranscript(t => t.filter(x => x.id !== streamId)); streamId = null; }
          contents.push({ role: 'model', parts: turn.functionCalls.map(fc => ({ functionCall: { name: fc.name, args: fc.args || {} } })) });
          const responses = await Promise.all(turn.functionCalls.map(async fc => {
            try { return { name: fc.name, response: { result: await executeVIA(fc.name, fc.args || {}, { schools, constituencies, currentView, onNavigate }) } }; }
            catch (err) { return { name: fc.name, response: { error: err.message } }; }
          }));
          contents.push({ role: 'user', parts: responses.map(r => ({ functionResponse: { name: r.name, response: r.response } })) });
          continue;
        }
        const answer = String(turn.text || '').trim();
        const preview = window.__viaLastWebPreview || null;
        window.__viaLastWebPreview = null;
        if (streamId) {
          setTranscript(t => t.map(x => x.id === streamId ? { ...x, streaming: false, text: answer, preview } : x));
          streamId = null;
        } else if (answer) {
          setTranscript(t => [...t.slice(-7), { role: 'via', text: answer, preview }]);
        }
        if (answer) contents.push({ role: 'model', parts: [{ text: answer }] });
        historyRef.current = contents;
        setStatus('idle');
        try {
          window.dispatchEvent(new CustomEvent('kedis-via-transcript', { detail: { role: 'via', text: answer } }));
          window.dispatchEvent(new CustomEvent('kedis-via-response'));
        } catch (_) {}
        return;
      }
      setError("VIA couldn't finish analyzing that in time — try rephrasing or narrowing the request.");
      setStatus('idle');
    } catch (err) {
      if (streamId) setTranscript(t => t.map(x => x.id === streamId ? { ...x, streaming: false } : x));
      setError(err.message || 'VIA text mode failed.');
      setStatus('error');
      try { window.dispatchEvent(new CustomEvent('kedis-via-error')); } catch (_) {}
    }
  }, [schools, constituencies, currentView, onNavigate, summary, selectedSchoolInfo]);

  /* ── Voice input — Web Speech API (free, in-browser; VIA interprets the text).
   * Tap the mic, speak, and the transcript streams into the input. When the
   * phrase ends (or you tap stop), the text is sent to VIA automatically so a
   * spoken command like "fly to Kericho town and show critical schools" becomes
   * a normal VIA request. No server, no key — the browser transcribes locally. */
  const stopVoice = useCallback(() => {
    try { recRef.current?.stop(); } catch (_) {}
    recRef.current = null;
    setListening(false);
  }, []);

  const startVoice = useCallback(() => {
    if (!voiceSupported) { setError('Voice input is not supported in this browser — try Chrome or Edge.'); return; }
    if (listening) { stopVoice(); return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    try {
      const rec = new SR();
      rec.lang = 'en-US'; // universally supported by SpeechRecognition; avoids silent failures on en-KE etc.
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      voiceBufferRef.current = '';
      setInput('');
      setError('');
      rec.onresult = e => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const t = e.results[i][0].transcript;
          if (e.results[i].isFinal) voiceBufferRef.current += (voiceBufferRef.current ? ' ' : '') + t;
          else interim += t;
        }
        setInput((voiceBufferRef.current + (interim ? ' ' + interim : '')).trim());
      };
      rec.onerror = e => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') setError('Microphone permission denied — allow mic access and try again.');
        else if (e.error === 'no-speech') setError('No speech heard — try again.');
        else if (e.error !== 'aborted') setError('Voice input error: ' + e.error);
      };
      rec.onend = () => {
        recRef.current = null;
        setListening(false);
        const said = voiceBufferRef.current.trim();
        voiceBufferRef.current = '';
        setInput('');               // clear the transcript the user just spoke
        if (said && status !== 'thinking') sendText(said);   // VIA interprets the spoken text; skip if already analyzing
      };
      rec.start();
      recRef.current = rec;
      setListening(true);
    } catch (err) {
      setError('Could not start voice input: ' + (err.message || err));
    }
  }, [voiceSupported, listening, stopVoice, sendText, status]);

  /* Cleanup on unmount */
  useEffect(() => stopVoice, [stopVoice]);

  /* External surfaces (e.g. the CRM record dossier) can auto-send a question.
   * detail may be a plain string or { text }. sendText opens the panel itself.
   * While a conversation is in flight, drop extra asks to avoid overlapping runs. */
  useEffect(() => {
    const h = e => {
      if (status === 'thinking') return;
      const d = e.detail;
      const text = typeof d === 'string' ? d : (d && d.text ? d.text : '');
      if (text && String(text).trim()) sendText(String(text));
    };
    window.addEventListener('kedis-via-ask', h);
    return () => window.removeEventListener('kedis-via-ask', h);
  }, [sendText, status]);

  /* VIA can manage her own panel (and join 'all'/'none' widget sweeps from the
   * manage_widgets tool): minimize → collapse, maximize → expand, hide → close
   * panel (FAB stays so the operator can reopen), show → open, position → move
   * the panel to a corner so the map has room. */
  useEffect(() => {
    const h = e => {
      const d = e.detail || {};
      const target = String(d.target || 'all').toLowerCase();
      const action = String(d.action || 'toggle').toLowerCase();
      if (!(target === 'via' || target === 'all' || target === 'none')) return;
      switch (action) {
        case 'minimize': setPanel(true); setCollapsed(true); break;
        case 'maximize': setPanel(true); setCollapsed(false); break;
        case 'toggle': if (!panel) { setPanel(true); setCollapsed(false); } else setCollapsed(c => !c); break;
        case 'hide': setPanel(false); break;
        case 'show': setPanel(true); setCollapsed(false); break;
        case 'reset': setPanel(false); setCollapsed(false); break;
        case 'position': {
          setPanel(true); setCollapsed(false);
          const pos = viaCornerPos(d.position);
          if (pos) setPanelPos(pos);
          break;
        }
        default: break;
      }
    };
    window.addEventListener('kedis-widget-control', h);
    return () => window.removeEventListener('kedis-widget-control', h);
  }, [panel, collapsed]);

  const label = listening ? 'Listening… speak now' : ({ idle: 'Ready', thinking: 'Analyzing KEDIS data', error: 'Unavailable' })[status];
  const fabStyle = fabPos ? { left: fabPos.x, top: fabPos.y } : undefined;
  const panelStyle = panelPos ? { left: panelPos.x, top: panelPos.y } : undefined;

  return (
    <>
      {panel && (
        <div
          ref={panelRef}
          style={panelStyle}
          className={`fixed z-[3002] w-[min(380px,calc(100vw-2rem))] rounded-2xl border border-white/10 bg-slate-950/60 backdrop-blur-2xl shadow-2xl pointer-events-auto ${panelPos ? '' : 'right-4 bottom-24'}`}
        >
          {/* Header — drag handle */}
          <div
            className="px-4 py-3 border-b border-white/10 flex items-center gap-3 cursor-grab active:cursor-grabbing touch-none select-none"
            onPointerDown={e => startDrag(e, panelRef.current)}
            onPointerMove={moveDrag}
            onPointerUp={e => endDrag(e, 'panel')}
          >
            <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${status === 'thinking' ? 'bg-amber-400 animate-pulse' : status === 'error' ? 'bg-red-400' : 'bg-blue-400'}`}></div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-white">VIA</div>
              <div className="text-[10px] text-slate-500 truncate">Visual Intelligence Assistant · {label}</div>
            </div>
            <button onClick={() => setCollapsed(c => !c)} className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-all" aria-label={collapsed ? 'Expand VIA' : 'Collapse VIA'} title={collapsed ? 'Expand' : 'Collapse'}>
              <i className={`icon-chevron-down text-[11px] transition-transform duration-200 ${collapsed ? 'rotate-180' : ''}`}></i>
            </button>
            {transcript.length > 0 && !collapsed && (
              <button onClick={clearConversation} className="h-7 px-1.5 rounded-md flex items-center text-[9px] uppercase tracking-wider text-slate-500 hover:text-white hover:bg-white/10 transition-all" aria-label="Clear conversation" title="Clear conversation">clear</button>
            )}
            <button onClick={close} className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-all" aria-label="Close VIA">×</button>
          </div>

          {!collapsed && (
            <>
              <div className="max-h-52 overflow-y-auto p-4 space-y-2">
                {transcript.length ? transcript.slice(-6).map((x, i) => (
                  <div key={x.id || i} className={`text-[11px] leading-relaxed ${x.role === 'user' ? 'text-slate-300' : 'text-slate-100'}`}>
                    <b>{x.role === 'user' ? 'You' : 'VIA'}:</b>{' '}
                    {x.role === 'user' ? x.text : viaRenderMd(x.text)}
                    {x.streaming && <span className="inline-block w-1.5 h-3.5 ml-0.5 bg-blue-400/80 align-middle animate-pulse" aria-hidden="true"></span>}
                    {x.preview?.images?.length > 0 && (
                      <div className="mt-2 flex gap-1.5 flex-wrap">
                        {x.preview.images.slice(0, 4).map((img, j) => (
                          <a key={j} href={img.url} target="_blank" rel="noreferrer" className="block w-14 h-14 rounded-lg overflow-hidden border border-white/10 hover:border-blue-400/40 transition-colors" title={img.title || img.url}>
                            <img src={img.url} alt={img.title || 'preview'} loading="lazy" className="w-full h-full object-cover" />
                          </a>
                        ))}
                      </div>
                    )}
                    {x.preview?.sources?.length > 0 && (
                      <div className="mt-1.5 space-y-0.5">
                        {x.preview.sources.slice(0, 3).map((s, j) => (
                          <div key={j} className="text-[9px] text-slate-400 truncate">↗ {viaLinkify(s.title || s.url || 'source')}</div>
                        ))}
                      </div>
                    )}
                  </div>
                )) : (
                  <div className="text-[11px] text-slate-400 space-y-2">
                    <p>Ask VIA about schools, staffing, health, capacity, constituencies, risk, public school contacts, or what KEDIS should investigate next.</p>
                    <div className="flex flex-wrap gap-1.5">
                      {VIA_SUGGESTED_PROMPTS.map(p => (
                        <button key={p} onClick={() => sendText(p)} disabled={status === 'thinking'}
                          className="text-[10px] px-2 py-1 rounded-full bg-white/5 border border-white/10 text-slate-300 hover:text-white hover:border-blue-400/40 hover:bg-blue-500/10 transition-colors disabled:opacity-40">
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {error && <div className="text-[10px] text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg p-2">{error}</div>}
              </div>
              <form onSubmit={e => { e.preventDefault(); sendText(input); setInput(''); }} className="flex items-center gap-2 border-t border-white/10 px-3 py-2.5" ref={formRef}>
                <input ref={inputRef} value={input} onChange={e => setInput(e.target.value)} placeholder={listening ? 'Listening…' : 'Ask VIA about KEDIS data or map controls…'} className="flex-1 min-w-0 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-[11px] text-white placeholder-slate-400 outline-none focus:border-blue-400/40" aria-label="Ask VIA" tabIndex={0} />
                <button type="button" onClick={listening ? stopVoice : startVoice} disabled={!voiceSupported || status === 'thinking'} aria-label={listening ? 'Stop voice input' : 'Start voice input'} title={listening ? 'Stop voice input' : 'Speak to VIA (voice input)'}
                  className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition-all border ${listening ? 'bg-red-500/25 border-red-400/60 text-red-300 animate-pulse' : 'bg-white/5 border-white/10 text-slate-400 hover:text-white hover:bg-white/10'}`}>
                  <i className={`icon-mic text-[11px] ${listening ? 'text-red-300' : ''}`}></i>
                </button>
                <button type="submit" disabled={!input.trim() || status === 'thinking'} className="shrink-0 px-3 py-2 rounded-lg bg-blue-500/20 border border-blue-500/30 text-blue-300 text-[10px] font-semibold disabled:opacity-40">Send</button>
              </form>
            </>
          )}
        </div>
      )}

      <button
        ref={fabRef}
        data-via-open="true"
        style={fabStyle}
        onPointerDown={e => startDrag(e, fabRef.current)}
        onPointerMove={moveDrag}
        onPointerUp={e => endDrag(e, 'fab')}
        onClick={() => { if (suppressClickRef.current) { suppressClickRef.current = false; return; } if (panel) { close(); } else { setPanel(true); setCollapsed(false); try { window.KEDISSounds?.play?.('activate'); } catch (_) {} } }}
        aria-label={panel ? 'Close VIA' : 'Open VIA chat'}
        title={panel ? 'Close VIA' : 'Open VIA chat'}
        className={`fixed pointer-events-auto z-[3001] w-14 h-14 rounded-full shadow-2xl flex items-center justify-center transition-all touch-none select-none ${fabPos ? '' : 'right-5 bottom-5'} via-glass ${panel || status !== 'idle' ? 'via-glass-active scale-105' : 'hover:scale-105'}`}
      >
        <span className="via-glass-sheen" aria-hidden="true"></span>
        <span className={`absolute inset-0 rounded-full border border-blue-400/25 ${status !== 'idle' ? 'animate-ping' : ''}`}></span>
        <span className="via-eye-wrap" data-state={panel ? 'awake' : (status === 'thinking' ? 'busy' : 'idle')} aria-hidden="true">
          <svg className="via-eye" viewBox="0 0 48 48" width="30" height="30">
            <g fill="rgba(96,165,250,0.18)" stroke="currentColor" strokeWidth="2.5">
              <path d="M4 24 C12 12, 36 12, 44 24 C36 36, 12 36, 4 24 Z"/>
            </g>
            <g className="via-eye-pupil">
              <circle cx="24" cy="24" r="7.5" fill="currentColor"/>
              <circle cx="24" cy="24" r="3.2" fill="#0b1220"/>
              <circle cx="26.2" cy="22" r="1.4" fill="#fff" opacity="0.85"/>
            </g>
            <path className="via-eye-lid" d="M4 24 C12 12, 36 12, 44 24 C36 36, 12 36, 4 24 Z" fill="#020617" stroke="none"/>
          </svg>
        </span>
      </button>
    </>
  );
}



window.VIAImpl = VIAImpl;
window.VIA = window.VIAImpl;
