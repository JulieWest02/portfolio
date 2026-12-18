// Shared paths + interface strings for the English (/) and French (/fr/) pages.

/** Site root, resolved from this file's location so pages in /fr/ load the same assets. */
export const ROOT = new URL('../', import.meta.url).href;
export const asset = (path) => `${ROOT}assets/${path}`;

export const LANG = (document.documentElement.lang || 'en').toLowerCase().startsWith('fr') ? 'fr' : 'en';

const STRINGS = {
  en: {
    preview: 'Preview',
    weatherUnavailable: 'Weather unavailable',
    soundOn: 'Ambient sound: on (click to mute)',
    soundOff: 'Ambient sound: off (click to listen)',
    clearNight: 'Clear night',
  },
  fr: {
    preview: 'Aperçu',
    weatherUnavailable: 'Météo indisponible',
    soundOn: 'Ambiance sonore : activée (cliquer pour couper)',
    soundOff: 'Ambiance sonore : coupée (cliquer pour écouter)',
    clearNight: 'Nuit claire',
  },
};
export const t = (key) => STRINGS[LANG][key] ?? STRINGS.en[key];

/** Weather descriptions by WMO code. */
export const WEATHER_LABELS = {
  en: {
    0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Freezing fog',
    51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 56: 'Freezing drizzle', 57: 'Freezing drizzle',
    61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain',
    71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains',
    80: 'Light showers', 81: 'Showers', 82: 'Heavy showers', 85: 'Snow showers', 86: 'Snow showers',
    95: 'Thunderstorm', 96: 'Thunderstorm, hail', 99: 'Thunderstorm, hail',
  },
  fr: {
    0: 'Ciel dégagé', 1: 'Plutôt dégagé', 2: 'Partiellement nuageux', 3: 'Couvert', 45: 'Brouillard', 48: 'Brouillard givrant',
    51: 'Bruine légère', 53: 'Bruine', 55: 'Forte bruine', 56: 'Bruine verglaçante', 57: 'Bruine verglaçante',
    61: 'Pluie faible', 63: 'Pluie', 65: 'Forte pluie', 66: 'Pluie verglaçante', 67: 'Pluie verglaçante',
    71: 'Neige faible', 73: 'Neige', 75: 'Forte neige', 77: 'Grains de neige',
    80: 'Averses faibles', 81: 'Averses', 82: 'Fortes averses', 85: 'Averses de neige', 86: 'Averses de neige',
    95: 'Orage', 96: 'Orage avec grêle', 99: 'Orage avec grêle',
  },
}[LANG];
