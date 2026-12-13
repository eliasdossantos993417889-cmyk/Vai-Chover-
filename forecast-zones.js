// Compare wall-clock times over the supported forecast horizon, not just IANA names.
// This checks current forecast alignment; it does not establish historical equivalence.
function equivalentForecastZones(a,b,now=Date.now()){
  if(typeof a!=='string'||!a||typeof b!=='string'||!b||!Number.isFinite(now))return false;
  try{
    const options={year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'};
    const x=new Intl.DateTimeFormat('en-CA',{...options,timeZone:a});
    const y=new Intl.DateTimeFormat('en-CA',{...options,timeZone:b});
    if(x.resolvedOptions().timeZone===y.resolvedOptions().timeZone)return true;
    const start=Math.floor(now/3600000)*3600000-3600000;
    // The native provider supplies at most 15 forecast days.
    for(let i=0;i<=16*24+1;i++){
      const t=new Date(start+i*3600000);
      if(x.format(t)!==y.format(t))return false;
    }
    return true;
  }catch(e){return false;}
}
module.exports={equivalentForecastZones};
