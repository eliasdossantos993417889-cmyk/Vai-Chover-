// Adapter for the Android protected forecast. Not yet wired to App.js.
// Visual Crossing hourly accumulation ends at the reported hour; keep gaps as null.
export function stateCode(value){
 const names=['AC:Acre','AL:Alagoas','AP:Amapá','AM:Amazonas','BA:Bahia','CE:Ceará','DF:Distrito Federal','ES:Espírito Santo','GO:Goiás','MA:Maranhão','MT:Mato Grosso','MS:Mato Grosso do Sul','MG:Minas Gerais','PA:Pará','PB:Paraíba','PR:Paraná','PE:Pernambuco','PI:Piauí','RJ:Rio de Janeiro','RN:Rio Grande do Norte','RS:Rio Grande do Sul','RO:Rondônia','RR:Roraima','SC:Santa Catarina','SP:São Paulo','SE:Sergipe','TO:Tocantins'];
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 const key=norm(value);
 return names.map(s=>s.split(':')).find(([uf,name])=>key===norm(uf)||key===norm(name))?.[0]??null;
}

export function toForecast(payload,nowMs=Date.now()){
 if(!payload||!Array.isArray(payload.horas)||!payload.fuso)throw Error('Previsão indisponível.');
 if(payload.desatualizado===true||payload.cache==='STALE')throw Error('Previsão desatualizada. Tente novamente.');
 const zone=payload.fuso;
 const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const local=ms=>{const x=Object.fromEntries(fmt.formatToParts(new Date(ms)).map(p=>[p.type,p.value]));return x.year+'-'+x.month+'-'+x.day+'T'+x.hour+':'+x.minute;};
 const valid=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max?x:null;
 const records=new Map();
 for(const h of payload.horas){
  const ms=h.epoch*1000;
  if(typeof h.epoch!=='number'||!Number.isSafeInteger(h.epoch)||ms<=nowMs||ms>nowMs+16*86400000||local(ms)!==h.data+'T'+String(h.horario).slice(0,5)||!String(h.horario).endsWith(':00:00'))continue;
  records.set(ms,h);
 }
 if(!records.size)throw Error('Previsão indisponível.');
 const ends=[...records.keys()].sort((a,b)=>a-b),hourly={time:[],precipitation_probability:[],precipitation:[],relative_humidity_2m:[]};
 const first=ends[0]-3600000,last=ends[ends.length-1];
 for(let ms=first;ms<=last;ms+=3600000){
  const h=records.get(ms);
  hourly.time.push(local(ms));hourly.precipitation_probability.push(valid(h?.chance_chuva,0,100));hourly.precipitation.push(valid(h?.precipitacao_mm,0,Infinity));hourly.relative_humidity_2m.push(valid(h?.umidade,0,100));
 }
 if(new Set(hourly.time).size!==hourly.time.length)throw Error('Horário local ambíguo.');
 if(!hourly.precipitation_probability.some(x=>x!==null))throw Error('Probabilidade de chuva indisponível.');
 return {timezone:zone,current:{time:local(nowMs)},hourly,source:'Visual Crossing Weather',updatedAt:payload.atualizado_em};
}
