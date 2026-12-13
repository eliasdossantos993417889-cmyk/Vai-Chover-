// Local municipality search for Android. Data and MIT license are bundled.
const dataset = require('./assets/municipios-br.json');
const normalize = value => String(value ?? '').normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const index = dataset.cities.map(city => ({
  city, name: normalize(city.name), state: normalize(city.admin1), uf: normalize(city.uf)
}));
const keyOf = p => {
  const name = normalize(p?.name), state = normalize(p?.admin1);
  if (!name || !state) return null;
  const match = index.find(v => v.state === state || v.uf === state);
  return name + '|' + (match?.uf || state);
};
function sameMunicipality(a, b) {
  if (!a || !b) return false;
  if (a.id != null && b.id != null && String(a.id) === String(b.id)) return true;
  const k = keyOf(a);
  return k !== null && k === keyOf(b);
}
function searchMunicipalities(query, limit = 5) {
  const q = normalize(query);
  if (q.length < 2) return [];
  const tokens = q.split(' ');
  const score = v => {
    if (v.name === q) return 0;
    if (q === v.name + ' ' + v.uf || q === v.name + ' ' + v.state) return 0;
    if (v.name.startsWith(q)) return 1;
    if (v.name.split(' ').some(t => t.startsWith(q))) return 2;
    if (v.name.includes(q)) return 3;
    const hay = v.name.split(' ').concat(v.state.split(' '), v.uf);
    return tokens.every(t => hay.some(h => h.startsWith(t))) &&
      tokens.some(t => v.name.split(' ').some(h => h.startsWith(t))) ? 4 : Infinity;
  };
  return index.map(v => ({...v, score: score(v)})).filter(v => Number.isFinite(v.score))
    .sort((a,b) => a.score-b.score || Number(b.city.capital)-Number(a.city.capital) ||
      a.name.localeCompare(b.name) || a.uf.localeCompare(b.uf))
    .slice(0, Math.max(0, Math.min(100, limit))).map(v => v.city);
}
function confirmMunicipality(name, state, latitude, longitude) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  const n = normalize(name), s = normalize(state);
  const distance = c => Math.hypot(c.latitude-latitude, (c.longitude-longitude)*Math.cos(latitude*Math.PI/180));
  const matches = index.filter(v => v.name === n && (v.state === s || v.uf === s))
    .map(v => v.city).sort((a,b) => distance(a)-distance(b));
  // Do not guess a municipality from its centroid alone.
  return matches.length && distance(matches[0]) < 0.5 ? matches[0] : null;
}
module.exports = { searchMunicipalities, confirmMunicipality, sameMunicipality, municipalityLicense: dataset.license };
