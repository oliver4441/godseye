/* KEDIS Weather Widget — right side floating panel with real Open-Meteo conditions. */
const { useState, useEffect } = React;

const WMO = {
  0: ['Clear', 'icon-sun'], 1: ['Mainly Clear', 'icon-sun'], 2: ['Partly Cloudy', 'icon-cloud-sun'],
  3: ['Overcast', 'icon-cloud'], 45: ['Fog', 'icon-cloud-fog'], 48: ['Rime Fog', 'icon-cloud-fog'],
  51: ['Light Drizzle', 'icon-cloud-drizzle'], 53: ['Drizzle', 'icon-cloud-drizzle'], 55: ['Heavy Drizzle', 'icon-cloud-drizzle'],
  61: ['Light Rain', 'icon-cloud-rain'], 63: ['Rain', 'icon-cloud-rain'], 65: ['Heavy Rain', 'icon-cloud-rain'],
  66: ['Freezing Rain', 'icon-cloud-rain-wind'], 67: ['Freezing Rain', 'icon-cloud-rain-wind'],
  71: ['Light Snow', 'icon-cloud-snow'], 73: ['Snow', 'icon-cloud-snow'], 75: ['Heavy Snow', 'icon-cloud-snow'],
  80: ['Light Showers', 'icon-cloud-rain'], 81: ['Showers', 'icon-cloud-rain'], 82: ['Violent Showers', 'icon-cloud-rain'],
  95: ['Thunderstorm', 'icon-cloud-lightning'], 96: ['Thunderstorm + Hail', 'icon-cloud-lightning'], 99: ['Thunderstorm + Hail', 'icon-cloud-lightning'],
};
function wmoInfo(code) { return WMO[code] || ['Unknown', 'icon-cloud']; }

function WeatherWidget({ schools, context, minimized = false }) {
  const [wx, setWx] = useState(null);
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setErr(null);
    let lat = -0.37, lng = 35.28;
    const sc = schools || [];
    if (context?.level === 'school' && context?.lat != null) { lat = context.lat; lng = context.lng; }
    else if (context?.level === 'subcounty' && context?.center) { lat = context.center[0]; lng = context.center[1]; }
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
      `&timezone=Africa%2FNairobi&forecast_days=5`;
    fetch(url)
      .then(r => { if (!r.ok) throw new Error(`weather ${r.status}`); return r.json(); })
      .then(d => { if (!cancelled) { setWx(d); setErr(null); } })
      .catch(e => { if (!cancelled) setErr(e.message || 'weather unavailable'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [context?.level, context?.lat, context?.lng, context?.center?.[0], context?.center?.[1], schools]);

  if (loading) return <div className="p-4 text-center text-[9px] text-text-muted animate-pulse">Reading live conditions…</div>;
  if (err || !wx?.current) return <div className="p-3 text-[9px] text-text-muted"><i className="icon-cloud-off text-[10px] mr-1"></i>Live weather unavailable{err ? ` (${err})` : ''}.</div>;

  const cur = wx.current;
  const info = wmoInfo(cur.weather_code);
  const days = (wx.daily?.time || []).map((t, i) => ({
    day: new Date(t + 'T12:00:00').toLocaleDateString('en-KE', { weekday: 'short' }),
    max: Math.round(wx.daily.temperature_2m_max[i]), min: Math.round(wx.daily.temperature_2m_min[i]),
    rain: wx.daily.precipitation_probability_max[i], code: wx.daily.weather_code[i],
  }));

  return (
    <FloatingWidget
      id="weather"
      title={context?.level === 'school' ? `Weather · ${context.name}` : 'Weather'}
      icon="icon-cloud-sun"
      accent="text-sky-400"
      zone="right"
      minimized={minimized}
      defaultSize={{ w: 280, h: 380 }}
    >
      <div className="p-2 space-y-2">
        <div className="clay-btn rounded-xl p-2.5 flex items-center gap-3 animate-fade-in">
          <i className={`${info.icon} text-2xl text-cyan-300`}></i>
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-bold text-text-primary">{Math.round(cur.temperature_2m)}°C</div>
            <div className="text-[8px] text-text-muted uppercase tracking-wide">{info.label} · Feels {Math.round(cur.apparent_temperature)}°</div>
          </div>
          <div className="text-right shrink-0 space-y-0.5">
            <div className="text-[8px] text-text-secondary flex items-center gap-0.5"><i className="icon-droplets text-[8px]"></i>{cur.relative_humidity_2m}%</div>
            <div className="text-[8px] text-text-secondary flex items-center gap-0.5"><i className="icon-wind text-[8px]"></i>{Math.round(cur.wind_speed_10m)} km/h</div>
            <div className="text-[8px] text-text-secondary flex items-center gap-0.5"><i className="icon-cloud-rain text-[8px]"></i>{cur.precipitation} mm</div>
          </div>
        </div>
        <div className="grid grid-cols-5 gap-1">
          {days.map(d => (
            <div key={d.day} className="clay-btn rounded-lg px-1 py-1.5 text-center">
              <div className="text-[7px] text-text-muted uppercase">{d.day}</div>
              <i className={`${wmoInfo(d.code).icon} text-[10px] text-cyan-300/80 my-0.5 block`}></i>
              <div className="text-[8px] font-semibold text-text-primary">{d.max}°<span className="text-text-muted">/{d.min}°</span></div>
              {d.rain != null && <div className="text-[7px] text-cyan-400/70">{d.rain}%</div>}
            </div>
          ))}
        </div>
        <div className="pt-1 border-t border-surface-border-divider flex items-center gap-2 text-[8px] text-text-muted">
          <i className="icon-refresh-cw text-[9px]"></i>
          <span>Open-Meteo · Africa/Nairobi</span>
        </div>
      </div>
    </FloatingWidget>
  );
}

window.WeatherWidget = WeatherWidget;