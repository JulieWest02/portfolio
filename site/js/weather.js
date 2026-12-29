// Live weather + time of day (Bordeaux or Aspen) -> which lighting preset and which effects.
// Data: Open-Meteo (free, no key, CORS-enabled). Credited, with the links their licences ask for, in the homepage footer.
//
// Preview any combination with URL overrides, e.g.
//   ?time=night&weather=rain     time: night|dawn|day|sunset|dusk
//                                weather: clear|cloudy|overcast|rain|drizzle|fog|snow|storm

import { WEATHER_LABELS, t } from './i18n.js';

export const PLACES = {
  bordeaux: { name: 'Bordeaux', lat: 44.84, lon: -0.58, tz: 'Europe/Paris' },
  aspen: { name: 'Aspen', lat: 39.19, lon: -106.82, tz: 'America/Denver' },
};
export const DEFAULT_PLACE = 'bordeaux';
// the inline script in the homepage's <head> builds the same address: change both together
const apiUrl = (p) => `https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}` +
  '&current=temperature_2m,weather_code,cloud_cover,precipitation,wind_speed_10m,is_day' +
  `&daily=sunrise,sunset&timezone=${encodeURIComponent(p.tz)}&forecast_days=1`;
const CACHE_MS = 10 * 60 * 1000; // radar updates every ~10 min

const LABELS = WEATHER_LABELS; // in the page's language (English or French), see i18n.js
// override name -> a representative WMO weather code
const OVERRIDE_CODES = { clear: 0, cloudy: 2, overcast: 3, fog: 45, drizzle: 53, rain: 63, snow: 73, storm: 95 };
const PHASES = ['night', 'dawn', 'day', 'sunset', 'dusk'];

/** Minutes since midnight in a time zone right now. */
export function localMinutes(tz, date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const get = (t) => +parts.find((p) => p.type === t).value;
  return get('hour') * 60 + get('minute');
}
export function localClock(tz, date = new Date()) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .format(date);
}
const hhmm = (iso) => { const [h, m] = iso.slice(11, 16).split(':'); return +h * 60 + +m; };

function phaseFor(min, rise, set) {
  if (min >= rise - 40 && min < rise + 40) return 'dawn';
  if (min >= rise + 40 && min < set - 75) return 'day';
  if (min >= set - 75 && min < set + 15) return 'sunset';
  if (min >= set + 15 && min < set + 55) return 'dusk';
  return 'night';
}

const cacheKey = (place) => `weather-v3-${place}`;
function readCache(place) {
  try {
    const c = JSON.parse(sessionStorage.getItem(cacheKey(place)));
    if (c && Date.now() - c.t < CACHE_MS) return c.data;
  } catch { /* storage blocked: just fetch */ }
  return null;
}
function writeCache(place, data) {
  try { sessionStorage.setItem(cacheKey(place), JSON.stringify({ t: Date.now(), data })); } catch { /* ignore */ }
}

/**
 * Sunrise/sunset (minutes since local midnight) computed on the device (NOAA
 * approximation, about ±2 min). Used when the weather service can't be reached,
 * so the time of day still follows the selected place.
 */
export function sunTimes(place, date = new Date()) {
  const p = PLACES[place];
  const rad = Math.PI / 180;
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: p.tz }).format(date).split('-').map(Number);
  const dayStart = Date.UTC(ymd[0], ymd[1] - 1, ymd[2]);
  const doy = Math.round((dayStart - Date.UTC(ymd[0], 0, 0)) / 864e5);
  const g = (2 * Math.PI / 365) * (doy - 0.5);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g)
    - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g)
    + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const lat = p.lat * rad;
  const cosHa = Math.cos(90.833 * rad) / (Math.cos(lat) * Math.cos(decl)) - Math.tan(lat) * Math.tan(decl);
  const ha = Math.acos(Math.max(-1, Math.min(1, cosHa))) / rad;
  const toLocal = (utcMin) => localMinutes(p.tz, new Date(dayStart + utcMin * 60000));
  return { rise: toLocal(720 - 4 * (p.lon + ha) - eqt), set: toLocal(720 - 4 * (p.lon - ha) - eqt) };
}

// The homepage's <head> asks for the forecast before any script has loaded (window.__forecast): use that answer once.
async function forecast(url) {
  const early = window.__forecast;
  if (early?.url === url) {
    window.__forecast = null;
    const j = await Promise.race([early.answer, new Promise((r) => setTimeout(r, 8000))]);
    if (j) return j;
  }
  return fetchOnce(url, 8000);
}

async function fetchOnce(url, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Is it raining over the place right now? Weather models often miss passing showers, so we
 * also look at live rain radar (RainViewer, free, ~10-minute updates, Europe + North America).
 * Returns the wet share (0..1) of radar pixels within ~3.5 km of the city, or null if unavailable.
 */
async function radarWetness(place) {
  const p = PLACES[place];
  const meta = await fetchOnce('https://api.rainviewer.com/public/weather-maps.json', 6000);
  const frames = meta.radar.past.slice(-2); // the latest two images (~20 min)
  const z = 7, n = 2 ** z, lr = p.lat * Math.PI / 180;
  const fx = (p.lon + 180) / 360 * n;
  const fy = (1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2 * n;
  const tx = Math.floor(fx), ty = Math.floor(fy), px = Math.floor((fx % 1) * 256), py = Math.floor((fy % 1) * 256);
  const R = 4; // pixels (~0.9 km each at zoom 7 and these latitudes)
  const shares = [];
  for (const f of frames) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = `${meta.host}${f.path}/256/${z}/${tx}/${ty}/2/0_0.png`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(Math.max(0, px - R), Math.max(0, py - R), 2 * R + 1, 2 * R + 1).data;
    let wet = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) wet++;
    shares.push(wet / (d.length / 4));
  }
  const [older = 0, latest = 0] = shares.length === 2 ? shares : [0, shares[0]];
  return Math.max(latest, older * 0.6); // a shower that just passed still leaves things wet
}

async function fetchRaw(place, onForecast) {
  const cached = readCache(place);
  if (cached) return cached;
  let j;
  try {
    j = await forecast(apiUrl(PLACES[place]));
  } catch (first) {
    console.warn(`Weather for ${PLACES[place].name}: first try failed (${first.name}: ${first.message}), retrying…`);
    j = await fetchOnce(apiUrl(PLACES[place]), 8000); // a blocker or no network fails again -> caller falls back
  }
  const data = {
    code: j.current.weather_code,
    cloud: j.current.cloud_cover,
    temp: j.current.temperature_2m,
    wind: j.current.wind_speed_10m,
    rise: hhmm(j.daily.sunrise[0]),
    set: hhmm(j.daily.sunset[0]),
  };
  // the forecast alone usually decides the light: say so now, before the slower radar check below
  try { onForecast?.({ ...data }); } catch { /* never let a listener break the weather */ }
  // radar check: if it's actually raining (or snowing) now, trust the radar over the model
  try {
    const wet = await radarWetness(place);
    data.radar = wet;
    const modelSaysDry = !(data.code >= 51 && data.code <= 99) || data.code === 77;
    if (wet >= 0.15 && modelSaysDry) { // showers: even partial radar cover near the city counts
      const cold = data.temp <= 1;
      data.code = cold ? (wet >= 0.5 ? 73 : 71) : (wet >= 0.5 ? 63 : 61);
      data.cloud = Math.max(data.cloud, 85);
    }
  } catch (err) {
    console.info('Rain radar unavailable; using the weather model only.', err);
  }
  writeCache(place, data);
  return data;
}

/** Turn a weather code + time into what the scene should show. */
function describe(code, cloud, phase) {
  const c = code;
  const fog = c === 45 || c === 48;
  const drizzle = c >= 51 && c <= 57;
  const rainLvl = { 61: 0.45, 63: 0.7, 65: 1, 66: 0.6, 67: 0.8, 80: 0.45, 81: 0.7, 82: 1 }[c] || 0;
  const snowLvl = { 71: 0.4, 73: 0.7, 75: 1, 77: 0.3, 85: 0.5, 86: 0.9 }[c] || 0;
  const thunder = c >= 95;
  const overcast = c === 3 || fog || drizzle || rainLvl > 0 || snowLvl > 0 || thunder || cloud > 75;
  const sky = overcast ? 'overcast' : (c === 2 || cloud > 40) ? 'partly' : 'clear';
  let preset = phase;
  if (overcast && (phase === 'day' || phase === 'sunset' || phase === 'dawn')) preset = 'overcast';
  return {
    phase, preset, sky, thunder, fogged: fog,
    rain: thunder ? 1 : rainLvl ? rainLvl : drizzle ? 0.28 : 0,
    snow: snowLvl,
  };
}

/** Uniform targets for the shader + particle settings, per state. */
export function effects(s) {
  const night = s.preset === 'night';
  const tone = {
    night: { fog: [0.05, 0.06, 0.09], cloud: [0.06, 0.07, 0.1], smokeWarm: [0.26, 0.32, 0.45], smokeCool: [0.2, 0.22, 0.28] },
    dawn: { fog: [0.82, 0.72, 0.74], cloud: [0.9, 0.7, 0.68], smokeWarm: [0.74, 0.77, 0.88], smokeCool: [0.78, 0.76, 0.82] },
    day: { fog: [0.8, 0.82, 0.86], cloud: [0.92, 0.93, 0.95], smokeWarm: [0.78, 0.8, 0.85], smokeCool: [0.88, 0.89, 0.92] },
    sunset: { fog: [0.78, 0.64, 0.52], cloud: [0.95, 0.72, 0.55], smokeWarm: [0.72, 0.77, 0.88], smokeCool: [0.75, 0.72, 0.76] },
    dusk: { fog: [0.34, 0.37, 0.48], cloud: [0.42, 0.4, 0.5], smokeWarm: [0.6, 0.69, 0.86], smokeCool: [0.66, 0.67, 0.74] },
    overcast: { fog: [0.7, 0.72, 0.75], cloud: [0.74, 0.76, 0.8], smokeWarm: [0.72, 0.75, 0.81], smokeCool: [0.8, 0.81, 0.84] },
  }[s.preset];
  const wet = Math.min(1, s.rain * 1.2);
  return {
    rain: s.rain,
    wet,
    fog: s.fogged ? 0.85 : s.rain ? 0.2 + 0.2 * s.rain : s.snow ? 0.25 : s.sky === 'overcast' ? 0.12 : 0,
    fogCol: tone.fog,
    clouds: s.sky === 'overcast' ? 0.9 : s.sky === 'partly' ? 0.55 : 0.08,
    cloudCol: tone.cloud,
    stars: s.sky === 'clear' ? (night ? 1 : s.preset === 'dusk' ? 0.35 : 0) : s.sky === 'partly' && night ? 0.4 : 0,
    thunder: s.thunder,
    smoke: 1 - 0.5 * s.rain,
    smokeWarm: tone.smokeWarm,
    smokeCool: tone.smokeCool,
    snow: s.snow,
  };
}

/** The place to start with: ?place=, else the visitor's last choice, else Bordeaux. */
export function initialPlace() {
  const q = new URLSearchParams(location.search).get('place');
  if (q in PLACES) return q;
  try { const s = localStorage.getItem('forest-place'); if (s in PLACES) return s; } catch { /* ignore */ }
  return DEFAULT_PLACE;
}
export function rememberPlace(place) {
  try { localStorage.setItem('forest-place', place); } catch { /* ignore */ }
}

/**
 * Current state for a place (or the URL override). Never throws; falls back to dusk.
 * onForecast(state), optional: called early with the state from the forecast alone, before the
 * radar check finishes, so the right lighting image can start loading sooner (js/main.js).
 */
export async function getWeather(place = DEFAULT_PLACE, { onForecast } = {}) {
  const info = PLACES[place] || PLACES[DEFAULT_PLACE];
  const q = new URLSearchParams(location.search);
  const forcedTime = PHASES.includes(q.get('time')) ? q.get('time') : null;
  const forcedWeather = q.get('weather') in OVERRIDE_CODES ? q.get('weather') : null;
  let raw = null;
  if (!(forcedTime && forcedWeather)) {
    const early = onForecast && ((data) => onForecast(stateFor(data, place, forcedTime, forcedWeather)));
    try { raw = await fetchRaw(place, early); } catch (err) {
      console.warn(`Weather for ${info.name} unavailable (${err.name}: ${err.message}). ` +
        'An ad or privacy blocker may be blocking api.open-meteo.com. Showing the local time of day without weather.');
    }
  }
  return stateFor(raw, place, forcedTime, forcedWeather);
}

/** The place's time of day by the clock alone (or ?time=), for when the weather is slow to answer. */
export function clockState(place) {
  const time = new URLSearchParams(location.search).get('time');
  return stateFor(null, place, PHASES.includes(time) ? time : null, null);
}

/** What the scene should show for raw weather data (or none) at a place, honouring the URL overrides. */
function stateFor(raw, place, forcedTime, forcedWeather) {
  const info = PLACES[place] || PLACES[DEFAULT_PLACE];
  const base = { place, name: info.name, tz: info.tz };
  if (!raw && !forcedWeather) {
    // no weather data: still follow the place's time of day, from sunrise/sunset computed here
    const sun = sunTimes(place);
    const phase = forcedTime || phaseFor(localMinutes(info.tz), sun.rise, sun.set);
    return { ...base, ...describe(0, 0, phase), live: false, preview: !!forcedTime };
  }
  const code = forcedWeather ? OVERRIDE_CODES[forcedWeather] : raw ? raw.code : 0;
  const cloud = forcedWeather ? (code === 2 ? 50 : code === 0 ? 0 : 90) : raw ? raw.cloud : 0;
  const phase = forcedTime || (raw ? phaseFor(localMinutes(info.tz), raw.rise, raw.set) : 'dusk');
  const state = describe(code, cloud, phase);
  let text = LABELS[code] || 'Weather';
  if (code <= 1 && phase === 'night') text = t('clearNight');
  return {
    ...base,
    ...state,
    live: true,
    preview: !!(forcedTime || forcedWeather),
    temp: raw && !forcedWeather ? Math.round(raw.temp) : null,
    text,
  };
}
