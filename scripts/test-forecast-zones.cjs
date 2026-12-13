const assert=require('node:assert/strict');
const {equivalentForecastZones:equivalent}=require('../forecast-zones');
const {searchMunicipalities}=require('../municipality-search');
const now=Date.parse('2026-12-13T17:30:00Z');
for(const query of ['Cametá','Cameta']){
  const cities=searchMunicipalities(query);
  assert.deepEqual(cities.map(c=>c.id),['ibge:1502103']);
  assert.equal(cities[0].uf,'PA');
  assert.ok(equivalent(cities[0].timezone,'America/Belem',now));
}
assert.ok(equivalent('America/Sao_Paulo','America/Belem',now));
assert.ok(equivalent('America/Belem','America/Belem',now));
assert.ok(!equivalent('America/Belem','America/Manaus',now));
assert.ok(!equivalent('America/Belem','America/Rio_Branco',now));
assert.ok(!equivalent('America/Belem','Invalid/Zone',now));
assert.ok(!equivalent('America/Belem',null,now));
// Matching today is insufficient when a transition falls within the horizon.
assert.ok(!equivalent('Europe/London','Africa/Abidjan',Date.parse('2026-03-25T12:00:00Z')));
console.log('OK: Cameta sem duplicidade e compatibilidade de fusos no horizonte da previsao.');
