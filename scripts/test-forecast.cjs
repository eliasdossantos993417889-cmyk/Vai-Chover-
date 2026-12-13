// Regression tests using synthetic weather records. No external calls or API keys.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
(async () => {
  const source = fs.readFileSync(path.join(__dirname,'../forecast-adapter.js'),'utf8');
  const {toForecast,stateCode} = await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  const now = Date.parse('2026-12-13T17:30:00Z');
  const hour = (utc,data,horario,p,m,u) => ({
    epoch: Date.parse(utc)/1000,data,horario,chance_chuva:p,precipitacao_mm:m,umidade:u
  });
  const a = hour('2026-12-13T18:00:00Z','2026-12-13','15:00:00',77,0,65);
  const b = hour('2026-12-13T19:00:00Z','2026-12-13','16:00:00',36,0.1,56);
  const c = hour('2026-12-13T21:00:00Z','2026-12-13','18:00:00',52,0.04,70);
  const past = hour('2026-12-13T17:00:00Z','2026-12-13','14:00:00',99,1,90);
  const wrong = {...b,horario:'17:00:00',chance_chuva:100};
  const payload = {fuso:'America/Belem',horas:[c,b,past,a,wrong],cache:'HIT',atualizado_em:'2026-12-13T17:20:00Z'};
  const f = toForecast(payload,now), h=f.hourly;
  assert.equal(f.current.time,'2026-12-13T14:30');
  assert.deepEqual(h.time,['2026-12-13T14:00','2026-12-13T15:00','2026-12-13T16:00','2026-12-13T17:00','2026-12-13T18:00']);
  assert.deepEqual(h.precipitation_probability,[null,77,36,null,52]);
  assert.deepEqual(h.precipitation,[null,0,0.1,null,0.04]);
  assert.deepEqual(h.relative_humidity_2m,[null,65,56,null,70]);
  assert.equal(f.updatedAt,payload.atualizado_em);
  assert.equal(f.source,'Visual Crossing Weather');
  assert.throws(()=>toForecast({...payload,cache:'STALE'},now),/desatualizada/);
  assert.throws(()=>toForecast({...payload,desatualizado:true},now),/desatualizada/);
  assert.throws(()=>toForecast({...payload,horas:[past]},now),/indisponível/);
  assert.throws(()=>toForecast({...payload,horas:[{...a,chance_chuva:null}]},now),/indisponível/);
  const invalid=toForecast({...payload,horas:[{...a,precipitacao_mm:-1,umidade:101},b]},now);
  assert.equal(invalid.hourly.precipitation[1],null);
  assert.equal(invalid.hourly.relative_humidity_2m[1],null);
  const midnight=toForecast({fuso:'America/Belem',horas:[hour('2026-12-14T03:00:00Z','2026-12-14','00:00:00',3,0,65)]},Date.parse('2026-12-14T02:30:00Z'));
  assert.deepEqual(midnight.hourly.time,['2026-12-13T23:00','2026-12-14T00:00']);
  const acre=toForecast({fuso:'America/Rio_Branco',horas:[hour('2026-12-13T18:00:00Z','2026-12-13','13:00:00',52,0.2,80)]},now);
  assert.equal(acre.current.time,'2026-12-13T12:30');
  assert.equal(acre.hourly.time[1],'2026-12-13T13:00');
  assert.equal(stateCode('Pará'),'PA');
  assert.equal(stateCode('São Paulo'),'SP');
  console.log('OK: 18 verificacoes do adaptador meteorologico (dados simulados).');
})().catch(e=>{console.error(e);process.exitCode=1});
