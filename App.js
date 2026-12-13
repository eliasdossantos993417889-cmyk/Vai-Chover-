import React,{useState as S,useEffect as E} from 'react';
import {ScrollView,View,Text,TextInput,TouchableOpacity as T,ActivityIndicator,Animated,Platform,AccessibilityInfo,AppState,Switch,useColorScheme,StatusBar,Linking,Image,Modal} from 'react-native';
import Svg,{Path,Circle,Rect,Line,Defs,LinearGradient,Stop} from 'react-native-svg';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import { fetchProtectedWeather } from './weather-client';
import { stateCode, toForecast } from './forecast-adapter';
import { searchMunicipalities, confirmMunicipality, sameMunicipality, municipalityLicense } from './municipality-search';
const forecastSource=Platform.OS==='android'?'Visual Crossing Weather':'Open-Meteo';
const bg='#100D20',card='#201A36',purple='#C084FC',blue='#818CF8',cyan='#22D3EE',gray='#A09AB5';
const row={flexDirection:'row',alignItems:'center'},mid={alignItems:'center',justifyContent:'center'},box={backgroundColor:card,borderRadius:12,padding:12,marginTop:12};
const text=(v,s={})=><Text style={{color:'#F5F3FF',...s}}>{v}</Text>,small=v=>text(v,{color:gray,fontSize:11}),pct=p=>p==null?'—':p+'%',hour=s=>s.slice(11,16),date=s=>s.slice(8,10)+'/'+s.slice(5,7),color=p=>p<30?'#6EE7B7':p<70?'#FCD34D':'#FB923C';
const button=(v,on,a=false,k=v)=><T key={k} onPress={on} accessibilityRole="button" style={{padding:11,margin:3,borderRadius:9,backgroundColor:a?'#503775':card,borderWidth:1,borderColor:a?purple:'#40335E'}}>{text(v,{textAlign:'center'})}</T>;

const settingsKey='eps.vai-chover.settings.v1';
const defaults={theme:'dark',clock:'24',unit:'mm',motion:true};
// Development-only preview. No billing, paid entitlement or ad SDK is connected.
let demoPremium=false;
const premiumEnabled=()=>Platform.OS==='web'&&demoPremium;
const limits=pro=>({favorites:pro?Infinity:1,active:pro?Infinity:1,history:pro?80:10});
function activeEvent(ev,now=Date.now()){
const end=eventInstant(ev.end,ev.city.timezone);
return !Number.isFinite(end)||end>now;
}
function canSaveEvent(entries,ev,pro,now=Date.now()){
if(pro||!activeEvent(ev,now))return true;
if(entries.some(x=>x.id===ev.id&&activeEvent(x,now)))return true;
return entries.filter(x=>x.id!==ev.id&&activeEvent(x,now)).length<limits(pro).active;
}
const darkPalette={bg:'#100D20',card:'#201A36',purple:'#C084FC',blue:'#818CF8',cyan:'#22D3EE',gray:'#A09AB5',fg:'#F5F3FF',border:'#40335E',selected:'#503775',track:'#302745',secondary:'#6651A3',action:'#7656D6',warn:'#FCD34D',low:'#6EE7B7',high:'#FB923C',white:'#FFFFFF'};
const lightPalette={bg:'#F6F3FF',card:'#FFFFFF',purple:'#6D28D9',blue:'#4338CA',cyan:'#0E7490',gray:'#57516C',fg:'#201A36',border:'#D8CFF0',selected:'#E8DCFF',track:'#E4DDF2',secondary:'#8A75C3',action:'#6844C1',warn:'#925407',low:'#146C48',high:'#B8440B',white:'#FFFFFF'};
const UI=React.createContext(null);
function sanitizeSettings(v){return {theme:['dark','light','system'].includes(v?.theme)?v.theme:defaults.theme,clock:v?.clock==='12'?'12':'24',unit:v?.unit==='in'?'in':'mm',motion:v?.motion!==false}}
function displayHour(stamp,clock){
const h=stamp.slice(11,16);if(clock!=='12')return h;
const n=Number(h.slice(0,2));return (n%12||12)+':'+h.slice(3)+' '+(n<12?'AM':'PM');
}
function displayRain(mm,unit){
if(mm==null||!Number.isFinite(Number(mm)))return '—';
const v=Number(mm);if(v<0)return '—';const inches=unit==='in',amount=inches?v/25.4:v,minimum=inches?0.001:0.01,suffix=inches?' in':' mm';if(amount>0&&amount<minimum)return '< '+minimum.toLocaleString('pt-BR')+suffix;return amount.toLocaleString('pt-BR',{maximumFractionDigits:inches?3:2})+suffix;
}
function createUI(light,prefs,reduceMotion){
const p=light?lightPalette:darkPalette;
const {bg,card,purple,blue,cyan,gray,fg,border,selected,track,secondary,action,warn,low,high,white}=p;
const text=(v,s={})=><Text style={{color:fg,...s}}>{v}</Text>;
const small=v=>text(v,{color:gray,fontSize:11});
const box={backgroundColor:card,borderRadius:14,padding:14,marginTop:12};
const button=(v,on,a=false,k=v)=><T key={k} onPress={on} accessibilityRole="button" accessibilityState={{selected:a}} style={{minHeight:42,justifyContent:'center',padding:11,margin:3,borderRadius:10,backgroundColor:a?selected:card,borderWidth:1,borderColor:a?purple:border}}>{text(v,{textAlign:'center',fontWeight:a?'600':'400'})}</T>;
return {...p,light,prefs,motion:prefs.motion&&!reduceMotion,text,small,box,button,color:n=>n<30?low:n<70?warn:high,showHour:s=>displayHour(s,prefs.clock),rain:mm=>displayRain(mm,prefs.unit),agendaInput:{backgroundColor:bg,borderColor:border,borderWidth:1,borderRadius:10,padding:12,color:fg,fontSize:15,marginTop:6,marginBottom:12}};
}
const useUI=()=>React.useContext(UI);
function WeatherCredit(){const {gray,cyan}=useUI();if(Platform.OS!=='android')return null;return <View style={{marginTop:12,marginBottom:6}}><Text accessibilityRole="link" onPress={()=>Linking.openURL('https://www.visualcrossing.com/').catch(()=>{})} style={{color:cyan,fontSize:12,textDecorationLine:'underline',lineHeight:18}}>Weather Data Provided by Visual Crossing</Text><Text style={{color:gray,fontSize:12,lineHeight:18,marginTop:4}}>Dados sujeitos a erros, atrasos e indisponibilidade. Não substituem avisos oficiais ou orientação meteorológica profissional. Não utilize como única fonte para decisões de segurança ou atividades de alto risco.</Text></View>}

let privacyReset=false,activeWrites=0,cityQueue=Promise.resolve();
function persistCities(v){
if(privacyReset)return Promise.resolve();
const work=cityQueue.catch(()=>{}).then(()=>AsyncStorage.setItem(storageKey,JSON.stringify(v)));
cityQueue=work;return work;
}

const apiCache=new Map(),pendingRequests=new Map();let cacheGeneration=0;
function clearApiCache(){cacheGeneration++;apiCache.clear();pendingRequests.clear()}
async function get(u){
const ttl=u.startsWith('https://geocoding-api.open-meteo.com/v1/search?')?600000:u.startsWith('https://api.open-meteo.com/v1/forecast?')?120000:0;
const cached=apiCache.get(u);
if(ttl&&cached&&cached.until>Date.now())return cached.value;
if(ttl&&pendingRequests.has(u))return pendingRequests.get(u);
const gen=cacheGeneration;
const work=(async()=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),18000);try{let r=await fetch(u,{signal:controller.signal});if(!r.ok)throw Error('Falha na consulta');const value=await r.json();if(ttl&&gen===cacheGeneration&&!privacyReset){apiCache.set(u,{value,until:Date.now()+ttl});while(apiCache.size>64)apiCache.delete(apiCache.keys().next().value)}return value}catch(e){if(e.name==='AbortError')throw Error('Tempo de consulta excedido. Tente novamente.');throw e}finally{clearTimeout(timer)}})();
if(ttl)pendingRequests.set(u,work);
try{return await work}finally{if(pendingRequests.get(u)===work)pendingRequests.delete(u)}
}
function Ring({p}){
const {bg,card,purple,blue,cyan,gray,fg,border,selected,track,secondary,action,warn,low,high,white,text,small,box,button,color,showHour,agendaInput,light,prefs:uiPrefs,motion:uiMotion,rain:showRain}=useUI();
let [a,A]=S(0);E(()=>{if(!uiMotion){A(p);return}A(0);let n=0,id=setInterval(()=>{A(p*++n/20);if(n===20)clearInterval(id)},30);return()=>clearInterval(id)},[p,uiMotion]);return <View style={{...mid,height:240}}>{[220,190,150].map(w=><View key={w} style={{position:'absolute',width:w,height:w,borderRadius:w/2,borderWidth:1,borderColor:border}}/>)}{Array.from({length:60},(_,i)=>{let c='hsl('+(275-i*1.5)+',85%,70%)';return <View key={i} style={{position:'absolute',width:220,height:220,transform:[{rotate:i*6+'deg'}],alignItems:'center'}}><View style={{height:i%5===0?10:5,width:2,backgroundColor:c,opacity:.65}}/><View style={{marginTop:i%5===0?9:14,height:4,width:8,borderRadius:2,backgroundColor:i<a*.6?c:track}}/></View>})}{text(Math.round(a)+'%',{fontSize:49,fontWeight:'bold'})}{small('CHANCE DE CHUVA')}</View>}

function Symbol({kind='logo',size=36,tint}){
const {bg,card,purple,blue,cyan,gray,fg,border,selected,track,secondary,action,warn,low,high,white,text,small,box,button,color,showHour,agendaInput,light,prefs:uiPrefs,motion:uiMotion,rain:showRain}=useUI();

tint=tint||purple;
const paths={logo:'M7 20H5a4 4 0 0 1-.4-8A7 7 0 0 1 18 10a5 5 0 0 1 1 10h-2 M11 17l-3 7 M16 17l-3 7',search:'M10 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16 M16 16l6 6',clock:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20 M12 6v6l4 2',calendar:'M4 5h16v16H4z M4 10h16 M8 2v6 M16 2v6 M8 15l3 3 5-5',pin:'M12 23s8-9 8-14a8 8 0 0 0-16 0c0 5 8 14 8 14z M12 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6',star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',history:'M3 4v6h6 M3 10a9 9 0 1 1 1 8 M12 7v6l4 2',bell:'M5 18h16l-2-3V9a7 7 0 0 0-14 0v6l-2 3h2 M10 22h6',home:'M2 12l11-9 11 9 M5 10v13h6v-7h4v7h6V10',settings:'M11 2h4l1 4 4-1 2 3-3 3v4l3 3-2 3-4-1-1 4h-4l-1-4-4 1-2-3 3-3v-4L4 8l2-3 4 1z M13 9a4 4 0 1 0 0 8 4 4 0 0 0 0-8'};
return <Svg width={size} height={size} viewBox="0 0 26 26"><Defs><LinearGradient id="mark" x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0" stopColor={purple}/><Stop offset="1" stopColor={cyan}/></LinearGradient></Defs><Path d={paths[kind]} fill="none" stroke={kind==='logo'?'url(#mark)':tint} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></Svg>
}

const brandRoot='https://raw.githubusercontent.com/eliasdossantos993417889-cmyk/Vai-Chover-/6fb630873d6a1b7a4eac538ba46e75f2b76f1bae/assets/';
const brandAssets={logo:brandRoot+'logo.jpg',icon:brandRoot+'icon-preview.jpg',city:brandRoot+'city.jpg',splash:brandRoot+'splash.jpg'};
const localBrandAssets={logo:require('./assets/logo.jpg'),icon:require('./assets/icon-preview.jpg'),city:require('./assets/city.jpg'),splash:require('./assets/splash.jpg')};
const brandSource=key=>Platform.OS==='android'?localBrandAssets[key]:{uri:brandAssets[key]};
function BrandHeader(){
const {purple,gray,text,small}=useUI();
const [failed,F]=S(false);
const [frameWidth,setFrameWidth]=S(0);
if(failed)return <View style={{...row,gap:10,paddingVertical:8}}><Symbol size={44}/><View style={{flex:1}}>{text('Vai Chover?',{fontSize:25,color:purple,fontWeight:'bold'})}{small('Planeje seu dia sem surpresas.')}</View></View>;
if(Platform.OS==='android'){
const imageWidth=Math.max(0,Math.min(460,frameWidth-16));
return <View onLayout={e=>setFrameWidth(e.nativeEvent.layout.width)} style={{width:'100%',maxWidth:476,alignSelf:'center',alignItems:'center',justifyContent:'center',backgroundColor:'#0C081A',borderRadius:14,overflow:'hidden',padding:8}}>{imageWidth>0?<Image source={brandSource('logo')} accessibilityLabel="Vai Chover? Planeje seu dia sem surpresas." resizeMode="contain" onError={()=>F(true)} style={{width:imageWidth,height:imageWidth/3,flexGrow:0,flexShrink:0}}/>:<View style={{height:96,width:'100%'}}/>}</View>;
}
return <View style={{alignItems:'center',backgroundColor:'#0C081A',borderRadius:14,overflow:'hidden',padding:8}}><Image source={brandSource('logo')} accessibilityLabel="Vai Chover? Planeje seu dia sem surpresas." resizeMode="contain" onError={()=>F(true)} style={{width:'100%',maxWidth:460,aspectRatio:3}}/></View>
}
function BrandIcon({size=60}){
const [failed,F]=S(false);
return failed?<Symbol size={size}/>:<Image source={brandSource('icon')} accessibilityLabel="Ícone do Vai Chover?" resizeMode="contain" onError={()=>F(true)} style={{width:size,height:size,borderRadius:Math.round(size*.22)}}/>
}
function SplashVisual({loading=false,onClose}){
const [failed,F]=S(false);
const {text}=useUI();
return <View style={{flex:1,backgroundColor:'#0B1024',alignItems:'center',justifyContent:'center'}}>
{failed?<View style={{flex:1,...mid,padding:24}}><BrandIcon size={120}/><Text style={{color:'#F5F3FF',fontSize:28,fontWeight:'bold',marginTop:16}}>Vai Chover?</Text><Text style={{color:'#DDD6FE',marginTop:8}}>Planeje seu dia sem surpresas.</Text></View>:<Image source={brandSource('splash')} accessibilityLabel="Tela de abertura Vai Chover?, cidade chuvosa ao entardecer e assinatura EPS Labs" resizeMode="contain" onError={()=>F(true)} style={{width:'100%',flex:1}}/>}
{loading&&<View accessible accessibilityLabel="Carregando preferências" style={{...row,justifyContent:'center',padding:9,gap:8}}><ActivityIndicator color="#22D3EE" size="small"/><Text style={{color:'#DDD6FE',fontSize:12}}>Carregando…</Text></View>}
{onClose&&<T accessibilityRole="button" onPress={onClose} style={{position:'absolute',top:12,right:12,paddingHorizontal:17,paddingVertical:11,backgroundColor:'#201A36',borderRadius:12,borderWidth:1,borderColor:'#818CF8'}}><Text style={{color:'#F5F3FF',fontWeight:'bold'}}>Fechar</Text></T>}
</View>
}
function CityArt({active}){
const {motion,card,border,small}=useUI();
const [failed,F]=S(false);
const rain=React.useRef(new Animated.Value(0)).current;
E(()=>{if(!motion||!active){rain.setValue(0);return}const anim=Animated.loop(Animated.timing(rain,{toValue:1,duration:1700,useNativeDriver:Platform.OS!=='web',easing:t=>t}));anim.start();return()=>{anim.stop();rain.setValue(0)}},[motion,active,rain]);
return <View accessible accessibilityLabel="Ilustração de uma cidade ribeirinha sob a chuva ao entardecer" style={{aspectRatio:1.85,overflow:'hidden',borderRadius:17,borderWidth:1,borderColor:border,backgroundColor:'#151127',marginTop:15}}>
{failed?<View style={{flex:1,...mid,gap:10}}><Symbol size={64}/><Text style={{color:'#DDD6FE'}}>Aurora Storm</Text></View>:<Image source={brandSource('city')} resizeMode="cover" onError={()=>F(true)} style={{width:'100%',height:'100%'}}/>}
{motion&&active&&<Animated.View pointerEvents="none" style={{position:'absolute',left:0,right:0,top:-70,bottom:0,transform:[{translateY:rain.interpolate({inputRange:[0,1],outputRange:[0,70]})}]}}><Svg width="100%" height="100%" viewBox="0 0 320 286" preserveAspectRatio="xMidYMid slice">{Array.from({length:5},(_,j)=>Array.from({length:16},(_,i)=><Line key={j+'-'+i} x1={i*21+(j%2)*7} y1={j*70+(i*17)%50} x2={i*21+(j%2)*7-6} y2={j*70+(i*17)%50+13} stroke="#C7D2FE" strokeWidth=".65" opacity=".23"/>))}</Svg></Animated.View>}
<View pointerEvents="none" style={{position:'absolute',right:9,bottom:9,backgroundColor:'rgba(12,8,26,0.8)',paddingHorizontal:8,paddingVertical:5,borderRadius:6}}><Text style={{color:'#DDD6FE',fontSize:10,letterSpacing:1}}>AURORA STORM</Text></View>
</View>
}

const labelCity=p=>p.name+' · '+(p.admin1||'Brasil');
const same=(a,b)=>Platform.OS==='android'?sameMunicipality(a,b):a&&b&&String(a.id)===String(b.id);
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const publicCity=p=>({id:p.id,name:p.name,admin1:p.admin1,latitude:p.latitude,longitude:p.longitude,timezone:p.timezone});
async function findCities(query,count=5){
 if(Platform.OS==='android')return {results:searchMunicipalities(query,count)};
 return get('https://geocoding-api.open-meteo.com/v1/search?count='+count+'&language=pt&countryCode=BR&name='+encodeURIComponent(query.trim()));
}
function uniqueCities(items){return items.filter((p,i)=>items.findIndex(x=>same(x,p))===i);}
const {equivalentForecastZones:equivalentZones}=require('./forecast-zones');
function SavedCities({title,items,onPick,onRemove,icon,busy}){
const {bg,card,purple,blue,cyan,gray,fg,border,selected,track,secondary,action,warn,low,high,white,text,small,box,button,color,showHour,agendaInput,light,prefs:uiPrefs,motion:uiMotion,rain:showRain}=useUI();

if(!items.length)return null;
return <View style={{marginTop:15}}><View style={{...row,gap:7}}><Symbol kind={icon} size={20}/>{text(title,{fontSize:15,fontWeight:'bold'})}</View>{items.map(p=><View key={p.id} style={{...box,...row,marginTop:7,padding:8}}><T disabled={busy} style={{flex:1,padding:8}} onPress={()=>onPick(p)} accessibilityRole="button">{text(labelCity(p),{fontSize:13})}</T><T disabled={busy} onPress={()=>onRemove(p)} accessibilityRole="button" accessibilityLabel={'Remover '+p.name+' de '+title} style={{padding:9}}>{text('×',{color:gray,fontSize:21})}</T></View>)}</View>
}
function Home({onCity,onPick,favs,recent,removeFav,removeRecent,busy,active}){
const {bg,card,purple,blue,cyan,gray,fg,border,selected,track,secondary,action,warn,low,high,white,text,small,box,button,color,showHour,agendaInput,light,prefs:uiPrefs,motion:uiMotion,rain:showRain}=useUI();
return <>
<CityArt active={active}/>
<View style={{alignItems:'center',paddingVertical:18,paddingHorizontal:4}}>{text('Seus planos, no seu tempo.',{fontSize:20,fontWeight:'bold',textAlign:'center'})}{text('Descubra quando a chuva pode chegar e encontre o melhor horário para sair.',{fontSize:13,color:gray,textAlign:'center',lineHeight:20,marginTop:7})}</View>
{[['search','Consulte sua cidade','Veja a probabilidade de chuva por hora.',purple],['clock','Compare os horários','Explore a previsão antes e depois do compromisso.',blue],['calendar','Planeje sua saída','Encontre horários próximos com menor chance de chuva.',cyan]].map(([n,t,d,col])=><View key={n} style={{...row,backgroundColor:card,borderRadius:12,padding:12,marginBottom:8,gap:12}}><View style={{...mid,width:42,height:42,borderRadius:10,borderWidth:1,borderColor:col,backgroundColor:bg}}><Symbol kind={n} tint={col} size={25}/></View><View style={{flex:1}}>{text(t,{fontSize:14,fontWeight:'bold'})}{text(d,{color:gray,fontSize:12,lineHeight:17,marginTop:3})}</View></View>)}
<SavedCities title="Cidades favoritas" items={favs} onPick={onPick} onRemove={removeFav} icon="star" busy={busy}/>
<SavedCities title="Pesquisas recentes" items={recent} onPick={onPick} onRemove={removeRecent} icon="history" busy={busy}/>
<View style={{marginTop:15}}>{text('Explore uma cidade',{fontSize:15,fontWeight:'bold'})}{text('Toque para buscar a previsão.',{fontSize:12,color:gray,marginTop:4})}<View style={{flexDirection:'row',flexWrap:'wrap',marginTop:8}}>{['Belém','Fortaleza','São Paulo','Rio de Janeiro'].map(city=>button(city,()=>onCity(city),false,city))}</View></View>
</>}
const storageKey='eps.vai-chover.cities.v1';

const agendaKey='eps.vai-chover.agenda.v1';
const formatDay=s=>s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4);
const localStamp=(s)=>Date.parse(s+'Z');
const localText=n=>new Date(n).toISOString().slice(0,16);
const blankEvent=()=>({id:null,title:'',city:null,query:'',day:'',time:'',duration:'60'});
const validCity=p=>p&&!p.gps&&p.id!=null&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&!!p.name;
const agendaInput={backgroundColor:bg,borderColor:'#40335E',borderWidth:1,borderRadius:10,padding:12,color:'#F5F3FF',fontSize:15,marginTop:6,marginBottom:12};
function cityNow(zone){
if(!zone)return null;
try{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());
const o=Object.fromEntries(parts.map(p=>[p.type,p.value]));
return o.year+'-'+o.month+'-'+o.day+'T'+o.hour+':'+o.minute;
}catch(e){return null}
}
function eventTimes(d){
if(!/^\d{2}\/\d{2}\/\d{4}$/.test(d.day)||!/^\d{2}:\d{2}$/.test(d.time))throw Error('Use DD/MM/AAAA e HH:MM.');
const day=d.day.split('/').reverse().join('-'),start=day+'T'+d.time,ms=localStamp(start),duration=Number(d.duration);
if(!Number.isFinite(ms)||localText(ms)!==start)throw Error('Data ou horário inválido.');
if(!/^\d+$/.test(d.duration)||!Number.isInteger(duration)||duration<15||duration>1440)throw Error('Informe uma duração entre 15 e 1440 minutos.');
return {start,end:localText(ms+duration*60000),duration};
}
function eventForecast(ev,f){
if(!f?.hourly||!f.current?.time)return {status:'missing'};
const start=localStamp(ev.start),end=localStamp(ev.end),now=localStamp(f.current.time);
if(end<=now)return {status:'past'};
const from=Math.max(start,now),h=f.hourly,first=Math.floor(from/3600000)*3600000,last=Math.ceil(end/3600000)*3600000;
const byEnd=new Map(h.time.map((t,i)=>[t,i])),values=[];
for(let t=first;t<last;t+=3600000){
const ix=byEnd.get(localText(t+3600000)),p=ix==null?null:h.precipitation_probability[ix];
if(typeof p==='number'&&Number.isFinite(p))values.push(p);
}
const expected=(last-first)/3600000;
if(!values.length)return {status:'missing',ongoing:start<now};
return {status:values.length===expected?'ok':'partial',max:Math.max(...values),covered:values.length,expected,ongoing:start<now};
}
async function protectedForecast(city){
 const target=city.gps?city.publicCity:city;
 const uf=stateCode(target?.admin1);
 if(!target?.name||!uf)throw Error('Não foi possível confirmar a cidade e o estado. Busque a cidade pelo nome.');
 return toForecast(await fetchProtectedWeather(target.name,uf));
}
async function agendaWeather(city){
 if(Platform.OS==='android'){const f=await protectedForecast(city);if(city.timezone&&!equivalentZones(f.timezone,city.timezone))throw Error('Fuso da cidade divergente. Consulte a cidade novamente.');return f;}
return get('https://api.open-meteo.com/v1/forecast?latitude='+city.latitude+'&longitude='+city.longitude+'&hourly=precipitation_probability&current=temperature_2m&forecast_days=16&timezone=auto');
}

const alertPrefsKey='eps.vai-chover.alerts.prefs.v1';
const alertLogKey='eps.vai-chover.alerts.log.v1';
const alertTask='eps-vai-chover-weather-v1',alertChannel='eps-weather';
const defaultAlerts={enabled:false,threshold:60,lead:24,native:false,reminder:60,background:false};
let N=null,TM=null,BG=null;
if(Platform.OS!=='web'){
try{N=require('expo-notifications');N.setNotificationHandler({handleNotification:async()=>({shouldShowBanner:true,shouldShowList:true,shouldShowAlert:true,shouldPlaySound:true,shouldSetBadge:false})})}catch(e){N=null}
try{TM=require('expo-task-manager');BG=require('expo-background-task')}catch(e){TM=null;BG=null}
}
async function readJSON(key,fallback){const raw=await AsyncStorage.getItem(key);return raw?JSON.parse(raw):fallback}
function effectiveAlerts(p,pro){const v={...defaultAlerts,...p};return pro?v:{...v,threshold:60,lead:24,reminder:60,background:false}}
async function readPrefs(){return effectiveAlerts(await readJSON(alertPrefsKey,{}),premiumEnabled())}
function eventAlertKey(ev,prefs){return [ev.id,ev.city.id,ev.start,ev.end,prefs.threshold].join('|')}
function alertCandidate(ev,f,prefs){
if(!prefs.enabled||!f?.current?.time)return null;
const now=localStamp(f.current.time),start=localStamp(ev.start);
if(!Number.isFinite(now)||!Number.isFinite(start)||start<now||start-now>prefs.lead*3600000)return null;
const w=eventForecast(ev,f);
if(w.status!=='ok'&&w.status!=='partial')return null;
return {key:eventAlertKey(ev,prefs),p:w.max,partial:w.status==='partial',high:w.max>=prefs.threshold};
}
async function notificationPermission(ask=false){
if(!N)return false;
if(ask&&Platform.OS==='android')await N.setNotificationChannelAsync(alertChannel,{name:'Vai Chover? · Alertas',importance:N.AndroidImportance.HIGH,vibrationPattern:[0,200,100,200],lightColor:purple});
let perm=await N.getPermissionsAsync();
if(ask&&!perm.granted&&perm.canAskAgain!==false)perm=await N.requestPermissionsAsync();
return !!perm.granted;
}
// Convert the city's wall-clock time into an instant, without assuming device timezone.
function eventInstant(stamp,zone){
if(!zone)return NaN;
const target=localStamp(stamp);
if(!Number.isFinite(target))return NaN;
try{
const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
let guess=target;
const wall=t=>{const x=Object.fromEntries(fmt.formatToParts(new Date(t)).map(p=>[p.type,p.value]));return x.year+'-'+x.month+'-'+x.day+'T'+x.hour+':'+x.minute};
for(let i=0;i<4;i++){const diff=target-localStamp(wall(guess));if(!diff)break;guess+=diff}
return wall(guess)===stamp?guess:NaN;
}catch(e){return NaN}
}
let reminderQueue=Promise.resolve();
function syncReminders(){
const work=async()=>{
if(!N)return {count:0,skipped:0};
const prefs=await readPrefs(),entries=await readJSON(agendaKey,[]),all=await N.getAllScheduledNotificationsAsync();
const existing=all.filter(x=>x.content?.data?.owner==='eps-vai-chover-reminder');
const allowed=prefs.enabled&&prefs.native&&prefs.reminder>0&&await notificationPermission();
const desired=new Map();let skipped=0;
if(allowed){
for(const ev of entries){
const start=eventInstant(ev.start,ev.city.timezone),at=start-prefs.reminder*60000;
if(!Number.isFinite(start)){skipped++;continue}
if(at<=Date.now()+1000)continue;
const key=[ev.id,at,ev.title,ev.city.name].join('|');
desired.set(key,{ev,at});
}
}
for(const n of existing){const key=n.content.data.key;if(!desired.has(key))await N.cancelScheduledNotificationAsync(n.identifier);else desired.delete(key)}
for(const [key,{ev,at}] of desired){
await N.scheduleNotificationAsync({content:{title:'Seu compromisso está chegando',body:ev.title+' · '+ev.city.name+'. Abra o Vai Chover? para conferir a previsão atualizada.',sound:'default',data:{owner:'eps-vai-chover-reminder',key,eventId:ev.id}},trigger:{type:N.SchedulableTriggerInputTypes.DATE,date:new Date(at),...(Platform.OS==='android'?{channelId:alertChannel}:{})}});
}
const scheduled=await N.getAllScheduledNotificationsAsync();
return {count:scheduled.filter(x=>x.content?.data?.owner==='eps-vai-chover-reminder').length,skipped};
};
const next=reminderQueue.catch(()=>{}).then(work);reminderQueue=next;return next;
}
let alertRun=null;
function runAlerts(){
if(privacyReset)return Promise.resolve({items:[],states:{}});
if(alertRun)return alertRun;
alertRun=(async()=>{
const prefs=await readPrefs();
const old=await readJSON(alertLogKey,{items:[],states:{},last:null});
if(!prefs.enabled)return old;
const entries=await readJSON(agendaKey,[]);
const candidates=entries.filter(ev=>{
if(!validCity(ev.city))return false;
const start=eventInstant(ev.start,ev.city.timezone);
return !Number.isFinite(start)||(start>=Date.now()-60000&&start-Date.now()<=prefs.lead*3600000+60000);
});
const cities=[...new Map(candidates.map(e=>[String(e.city.id),e.city])).values()];
const weather={};let failures=0;
for(let i=0;i<cities.length;i+=4){await Promise.all(cities.slice(i,i+4).map(async city=>{try{weather[String(city.id)]=await agendaWeather(city)}catch(e){failures++}}))}
const latest=await readPrefs();
if(privacyReset||!latest.enabled||latest.threshold!==prefs.threshold||latest.lead!==prefs.lead)return old;
const liveEntries=await readJSON(agendaKey,[]);
const liveKeys=new Set(liveEntries.map(ev=>eventAlertKey(ev,prefs)));
const states=Object.fromEntries(Object.entries(old.states||{}).filter(([key])=>liveKeys.has(key)));
const items=[...(old.items||[])];
for(const ev of candidates){
const a=alertCandidate(ev,weather[String(ev.city.id)],prefs);
if(!a||!liveKeys.has(a.key))continue;
const before=states[a.key];
if(a.high&&!before?.high){
const item={id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),eventId:ev.id,title:ev.title,city:ev.city.name,start:ev.start,p:a.p,partial:a.partial,at:new Date().toISOString(),read:false};
items.unshift(item);
if(N&&latest.native){try{if(await notificationPermission())await N.scheduleNotificationAsync({content:{title:'Previsão de chuva · Vai Chover?',body:ev.title+' · '+ev.city.name+': até '+a.p+'% de probabilidade horária'+(a.partial?' (cobertura parcial)':'')+'. Confira a previsão.',sound:'default',data:{owner:'eps-vai-chover-rain',eventId:ev.id}},trigger:null})}catch(e){failures++}}
}
states[a.key]={high:a.high,p:a.p};
}
if(privacyReset)return old;
const out={items:items.slice(0,80),states,last:new Date().toISOString(),failures,checked:candidates.length};
await AsyncStorage.setItem(alertLogKey,JSON.stringify(out));return out;
})().finally(()=>{alertRun=null});
return alertRun;
}
async function configureBackground(prefs){
if(!TM||!BG)return false;
if(!await TM.isAvailableAsync())return false;
const registered=await TM.isTaskRegisteredAsync(alertTask);
const allowed=!privacyReset&&prefs.enabled&&prefs.native&&prefs.background&&await notificationPermission();
if(!allowed){if(registered)await BG.unregisterTaskAsync(alertTask);return false}
if(await BG.getStatusAsync()!==BG.BackgroundTaskStatus.Available)return false;
if(!registered)await BG.registerTaskAsync(alertTask,{minimumInterval:60});
return true;
}
if(TM&&BG){
try{if(!TM.isTaskDefined(alertTask))TM.defineTask(alertTask,async()=>{try{await runAlerts();return BG.BackgroundTaskResult.Success}catch(e){return BG.BackgroundTaskResult.Failed}})}catch(e){}
}
function Alerts({active,revision,onUnread,pro,onUpgrade}){
const {bg,card,purple,blue,cyan,gray,fg,border,selected,track,secondary,action,warn,low,high,white,text,small,box,button,color,showHour,agendaInput,light,prefs:uiPrefs,motion:uiMotion,rain:showRain}=useUI();

const [prefs,P]=S(defaultAlerts),[log,L]=S({items:[]}),[ready,R]=S(false),[busy,B]=S(false),[msg,M]=S(''),[bgOk,BGOK]=S(false),[reminders,REM]=S(null),[nativeGranted,NG]=S(false);
const lock=React.useRef(false),current=React.useRef(defaultAlerts);
function showLog(v){L(v);onUnread((v.items||[]).slice(0,limits(pro).history).filter(x=>!x.read).length)}
async function check(){
if(privacyReset||lock.current)return;lock.current=true;activeWrites++;B(true);
try{showLog(await runAlerts());if(current.current.enabled&&current.current.native&&N){try{NG(await notificationPermission());REM(await syncReminders());BGOK(await configureBackground(current.current))}catch(e){M('Não foi possível atualizar os lembretes nativos. Confira as permissões.')}}}catch(e){M('Não foi possível consultar os alertas. Tente novamente.')}finally{lock.current=false;activeWrites--;B(false)}
}
E(()=>{let live=true;(async()=>{try{const p=await readPrefs(),v=await readJSON(alertLogKey,{items:[]});if(!live)return;current.current=p;P(p);showLog(v);R(true)}catch(e){if(live)M('Não foi possível ler as preferências. Reabra o aplicativo.')}})();return()=>{live=false}},[]);
E(()=>{if(!ready)return;check();const timer=setInterval(()=>{if(AppState.currentState==='active'&&current.current.enabled)check()},15*60000);const sub=AppState.addEventListener('change',state=>{if(state==='active')check()});return()=>{clearInterval(timer);sub.remove()}},[ready,revision,pro]);
E(()=>{if(ready&&active)check()},[active,ready]);
E(()=>{if(!ready)return;let live=true;readPrefs().then(p=>{if(live){current.current=p;P(p)}}).catch(()=>{});return()=>{live=false}},[pro,ready]);
async function change(patch){
if(privacyReset||lock.current)return;lock.current=true;activeWrites++;B(true);M('');
if(!pro&&Object.keys(patch).some(k=>['threshold','lead','reminder','background'].includes(k))){lock.current=false;activeWrites--;B(false);onUpgrade();return}
let next=effectiveAlerts({...current.current,...patch},pro);
try{
if(patch.native===true){if(!N||!await notificationPermission(true)){M('Permissão não concedida. Os alertas internos continuam disponíveis.');return}}
const stored=await readJSON(alertPrefsKey,{});await AsyncStorage.setItem(alertPrefsKey,JSON.stringify({...stored,...patch}));current.current=next;P(next);
if(N){try{NG(next.native&&await notificationPermission());REM(await syncReminders());const ok=await configureBackground(next);BGOK(ok);if(next.background&&!ok)M('Monitoramento em segundo plano indisponível neste ambiente. Requer uma versão Android própria.')}catch(e){M('Preferências salvas, mas não foi possível configurar todos os recursos nativos.')}}
if(next.enabled)showLog(await runAlerts());
}catch(e){M('Não foi possível concluir a alteração. Tente novamente.')}finally{lock.current=false;activeWrites--;B(false)}
}
async function markRead(){
if(privacyReset||lock.current)return;lock.current=true;activeWrites++;B(true);
try{if(alertRun)await alertRun;const v=await readJSON(alertLogKey,{items:[],states:{}});const next={...v,items:(v.items||[]).map(x=>({...x,read:true}))};await AsyncStorage.setItem(alertLogKey,JSON.stringify(next));showLog(next)}catch(e){M('Não foi possível marcar os alertas como lidos.')}finally{lock.current=false;activeWrites--;B(false)}
}
async function testNotification(){
if(privacyReset||lock.current||!N)return;lock.current=true;activeWrites++;B(true);M('');
try{if(!await notificationPermission(true))throw Error('Permissão não concedida.');
await N.scheduleNotificationAsync({content:{title:'Vai Chover? · Teste',body:'Este é um aviso de teste, não uma previsão meteorológica.',sound:'default',data:{owner:'eps-vai-chover-test'}},trigger:{type:N.SchedulableTriggerInputTypes.TIME_INTERVAL,seconds:5,repeats:false,...(Platform.OS==='android'?{channelId:alertChannel}:{})}});M('Notificação de teste agendada para daqui a 5 segundos.')}catch(e){M(e.message||'Falha no teste.')}finally{lock.current=false;activeWrites--;B(false)}
}
const toggle=(label,desc,val,on,disabled=false)=><View style={{...row,gap:10,marginTop:12}}><View style={{flex:1}}>{text(label,{fontSize:14,fontWeight:'bold'})}{text(desc,{fontSize:11,color:gray,lineHeight:16,marginTop:3})}</View><Switch value={val} onValueChange={on} disabled={busy||disabled} trackColor={{false:border,true:action}} thumbColor={val?purple:gray}/></View>;
return <View>
<View style={{...row,gap:10,marginTop:18}}><Symbol kind="bell" size={32}/><View style={{flex:1}}>{text('Alertas de chuva',{fontSize:22,fontWeight:'bold'})}{small('Acompanhe a previsão dos seus compromissos.')}</View></View>
{!ready&&<ActivityIndicator color={purple} style={{margin:16}}/>}
{!!msg&&<View style={box}>{text(msg,{color:warn,fontSize:12,lineHeight:18})}</View>}
{ready&&<><View style={box}>
{toggle('Ativar alertas','Verifica compromissos da agenda e avisa quando a previsão alcança o limite escolhido.',prefs.enabled,v=>change({enabled:v}))}
{text('LIMITE DE PROBABILIDADE HORÁRIA',{color:gray,fontSize:11,marginTop:18})}
<View style={{flexDirection:'row',flexWrap:'wrap'}}>{[30,50,60,70,80,90].map(v=>button(v+'%',()=>pro?change({threshold:v}):onUpgrade(),prefs.threshold===v,v))}</View>
{text('ANTECEDÊNCIA DA VERIFICAÇÃO',{color:gray,fontSize:11,marginTop:14})}
<View style={{flexDirection:'row',flexWrap:'wrap'}}>{[3,6,12,24,48].map(v=>button(v+' h',()=>pro?change({lead:v}):onUpgrade(),prefs.lead===v,v))}</View>
{!pro&&<View style={{marginTop:8}}>{small('Gratuito: alertas a partir de 60%, com 24 horas de antecedência. Personalize com o Premium.')}{button('Conhecer Premium',onUpgrade)}</View>}
{small('Um novo aviso é criado ao atingir o limite, ou ao voltar a atingi-lo depois de cair abaixo dele. A previsão não é um aviso oficial de emergência.')}
</View><View style={box}>{text('Notificações do dispositivo',{fontSize:16,fontWeight:'bold'})}
{Platform.OS==='web'?text('Na prévia Web, os avisos aparecem nesta central. Para testar notificações do sistema, abra no Android.',{fontSize:12,color:gray,lineHeight:18,marginTop:8}):<>
{toggle('Receber notificações','Solicita autorização do sistema. O conteúdo pode aparecer na tela bloqueada.',prefs.native,v=>change({native:v}),!prefs.enabled)}
{prefs.native&&!nativeGranted&&small('Permissão nativa ainda não confirmada.')}
{prefs.native&&<>{text('LEMBRETE ANTES DO COMPROMISSO',{fontSize:11,color:gray,marginTop:14})}<View style={{flexDirection:'row',flexWrap:'wrap'}}>{[0,30,60,120,1440].map(v=>button(v===0?'Desligado':v===1440?'1 dia':v+' min',()=>pro?change({reminder:v}):onUpgrade(),prefs.reminder===v,v))}</View>{reminders&&small(reminders.count+' lembrete(s) programado(s).'+(reminders.skipped?' '+reminders.skipped+' sem fuso horário confirmado.':''))}
{toggle('Monitorar em segundo plano','Experimental. O Android decide quando executar; os avisos podem atrasar.',prefs.background,v=>pro?change({background:v}):onUpgrade(),!prefs.enabled)}
{prefs.background&&small(bgOk?'Tarefa registrada; execução depende do sistema.':'Indisponível neste ambiente; requer build nativa compatível.')}
{button('Enviar notificação de teste',testNotification)}
</>}</>}
</View>
<View style={{...row,justifyContent:'space-between',marginTop:17,gap:5}}><View style={{flex:1}}>{text('Central de alertas',{fontSize:17,fontWeight:'bold'})}{small(busy?'Verificando…':log.last?'Última verificação: '+new Date(log.last).toLocaleString('pt-BR'):'Nenhuma verificação realizada')}</View>{button('Verificar agora',check,true)}</View>
{log.failures>0&&text('Algumas consultas ou notificações falharam. Tente atualizar novamente.',{fontSize:12,color:warn,marginTop:8})}
{(log.items||[]).length>0? <>{button('Marcar todos como lidos',markRead)}{log.items.slice(0,limits(pro).history).map(item=><View key={item.id} style={{...box,borderWidth:1,borderColor:item.read?border:purple}}><View style={{...row,gap:9}}><Symbol kind="bell" size={25} tint={color(item.p)}/><View style={{flex:1}}>{text(item.title,{fontSize:15,fontWeight:'bold'})}{small(item.city+' · '+formatDay(item.start)+' às '+showHour(item.start))}</View>{text(pct(item.p),{fontSize:25,color:color(item.p),fontWeight:'bold'})}</View>{text('Maior probabilidade horária prevista'+(item.partial?' (cobertura parcial)':'')+'.',{fontSize:12,marginTop:8})}{small('Registrado em '+new Date(item.at).toLocaleString('pt-BR')+(item.read?' · Lido':' · Novo'))}</View>)}</>:<View style={{...box,alignItems:'center',padding:24}}><Symbol kind="bell" size={40} tint={gray}/>{text('Nenhum alerta registrado',{fontSize:16,fontWeight:'bold',marginTop:10})}{text(prefs.enabled?'Cadastre compromissos futuros na agenda. Os avisos aparecem quando a previsão alcançar o limite.':'Ative os alertas para começar a acompanhar os compromissos.',{color:gray,fontSize:12,textAlign:'center',marginTop:8})}</View>}
<WeatherCredit/>{text('Dados da previsão: '+forecastSource+'. O plano gratuito mostra os 10 avisos mais recentes; o Premium mostra até 80. Não há garantia de aviso em tempo real.',{color:gray,fontSize:11,textAlign:'center',lineHeight:16,marginTop:16})}
</>}
</View>
}

function Agenda({active,seed,favs,recent,onChanged,pro,onUpgrade}){
const {bg,card,purple,blue,cyan,gray,fg,border,selected,track,secondary,action,warn,low,high,white,text,small,box,button,color,showHour,agendaInput,light,prefs:uiPrefs,motion:uiMotion,rain:showRain}=useUI();

const [entries,A]=S([]),[loaded,K]=S(false),[storeFail,SF]=S(false),[draft,G]=S(null),[results,U]=S([]),[searching,SS]=S(false),[err,ER]=S(''),[searchErr,ES]=S(''),[saving,SV]=S(false),[remove,RM]=S(null),[forecasts,W]=S({}),[refresh,R]=S(0),[loading,LD]=S(false),[updated,UP]=S('');
const savingRef=React.useRef(false);
E(()=>{let live=true;AsyncStorage.getItem(agendaKey).then(raw=>{if(!live)return;const arr=raw?JSON.parse(raw):[];if(!Array.isArray(arr))throw Error('Agenda inválida');A(arr.filter(v=>validCity(v.city)&&typeof v.start==='string'&&typeof v.end==='string'&&typeof v.title==='string'))}).catch(()=>{if(live)SF(true)}).finally(()=>{if(live)K(true)});return()=>{live=false}},[]);
E(()=>{if(seed){G({...blankEvent(),city:seed.city,query:seed.city.name,day:formatDay(seed.start),time:hour(seed.start)});ER('');U([]);RM(null)}},[seed]);
const query=draft?.query||'',chosen=draft?.city;
E(()=>{U([]);ES('');if(!active||!draft||chosen||query.trim().length<2){SS(false);return}
let live=true;SS(true);const timer=setTimeout(async()=>{try{const r=await findCities(query);if(live){U(r.results||[]);if(!r.results?.length)ES('Cidade não encontrada.')}}catch(e){if(live)ES('Não foi possível buscar cidades.')}finally{if(live)SS(false)}},400);
return()=>{live=false;clearTimeout(timer)}},[active,query,chosen,!!draft]);
E(()=>{if(!active||!loaded)return;let live=true;const cities=[...new Map(entries.map(e=>[String(e.city.id),e.city])).values()];if(!cities.length){W({});LD(false);UP('');return}
LD(true);
(async()=>{const out={};for(let i=0;i<cities.length;i+=4){await Promise.all(cities.slice(i,i+4).map(async city=>{try{out[String(city.id)]=await agendaWeather(city)}catch(e){out[String(city.id)]={failed:true}}}));if(!live)return}if(live){W(out);LD(false);UP(new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}))}})();
return()=>{live=false}},[active,loaded,entries,refresh]);
function change(p){G(d=>d?{...d,...p}:d);ER('')}
function pick(city){if(validCity(city)){change({city:publicCity(city),query:city.name});U([])}}
function newEvent(){if(!pro&&entries.filter(v=>activeEvent(v)).length>=1){ER('O plano gratuito permite apenas 1 compromisso ativo. Encerre ou exclua o anterior para criar outro.');return}G(blankEvent());ER('');RM(null)}
function edit(ev){G({id:ev.id,title:ev.title,city:ev.city,query:ev.city.name,day:formatDay(ev.start),time:hour(ev.start),duration:String(ev.duration)});ER('');RM(null)}
async function persist(next){
if(privacyReset||savingRef.current||!loaded||storeFail)return false;
savingRef.current=true;activeWrites++;SV(true);ER('');
try{await AsyncStorage.setItem(agendaKey,JSON.stringify(next));A(next);onChanged();return true}catch(e){ER('Não foi possível salvar no dispositivo. Tente novamente.');return false}finally{savingRef.current=false;activeWrites--;SV(false)}
}
async function save(){
if(!draft||savingRef.current||!loaded||storeFail)return;
try{
const title=draft.title.trim();
if(!title)throw Error('Informe o nome do compromisso.');
if(!validCity(draft.city))throw Error('Selecione uma cidade na lista.');
const times=eventTimes(draft);
const zone=draft.city.timezone||forecasts[String(draft.city.id)]?.timezone;
const now=cityNow(zone);
if(now&&times.start<now)throw Error('Escolha um horário que ainda não passou na cidade.');
const ev={id:draft.id||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9),title,city:publicCity({...draft.city,timezone:zone}),...times};
if(!canSaveEvent(entries,ev,pro))throw Error('Limite gratuito: 1 compromisso ativo. Conheça o Premium para adicionar outros.');
const next=[...entries.filter(x=>x.id!==ev.id),ev];
if(await persist(next)){G(null);U([])}
}catch(e){ER(e.message)}
}
async function deleteEvent(){if(await persist(entries.filter(x=>x.id!==remove)))RM(null)}
const shortcuts=uniqueCities([...favs,...recent].filter(validCity)).slice(0,6);
const ordered=[...entries].sort((a,b)=>{const ap=localStamp(a.end)<=localStamp(cityNow(a.city.timezone)||'0001-01-01T00:00'),bp=localStamp(b.end)<=localStamp(cityNow(b.city.timezone)||'0001-01-01T00:00');return Number(ap)-Number(bp)||a.start.localeCompare(b.start)});
return <View>
<View style={{...row,justifyContent:'space-between',marginTop:17,gap:6}}><View style={{flex:1}}>{text('Meus compromissos',{fontSize:22,fontWeight:'bold'})}{small('Planeje seus horários com a previsão de chuva.')}</View>{loaded&&!storeFail&&button('+ Novo',newEvent,true)}</View>
{loaded&&!pro&&<View style={box}>{text(entries.filter(v=>activeEvent(v)).length+' / 1 compromisso ativo · Gratuito',{color:purple,fontWeight:'bold'})}{small('Compromissos encerrados não ocupam a vaga. Seus registros anteriores são preservados.')}{button('Conhecer Premium',onUpgrade)}</View>}
{!loaded&&<ActivityIndicator color={purple} style={{margin:20}}/>}
{storeFail&&<View style={box}>{text('Não foi possível ler a agenda do dispositivo. Reabra o aplicativo antes de criar compromissos.',{color:warn,fontSize:13})}</View>}
{!!err&&<View style={box}>{text(err,{color:warn,fontSize:13})}</View>}
{draft&&<View style={{...box,borderWidth:1,borderColor:secondary}}>
{text(draft.id?'Editar compromisso':'Novo compromisso',{fontSize:18,fontWeight:'bold',color:purple})}
<View style={{marginTop:14}}>{small('NOME DO COMPROMISSO')}<TextInput value={draft.title} editable={!saving} onChangeText={v=>change({title:v})} placeholder="Ex.: Ir à faculdade" placeholderTextColor={gray} maxLength={80} style={agendaInput}/></View>
{small('CIDADE')}<TextInput value={draft.query} editable={!saving} onChangeText={v=>change({query:v,city:null})} placeholder="Busque uma cidade" placeholderTextColor={gray} style={agendaInput}/>
{chosen?text('✓ '+labelCity(chosen),{color:cyan,fontSize:12,marginBottom:10}):<>{searching&&<ActivityIndicator color={purple}/>} {!!searchErr&&small(searchErr)}{results.map(p=>button(labelCity(p),()=>pick(p),false,p.id))}{!query.trim()&&shortcuts.length>0&&<View style={{marginBottom:10}}>{small('Cidades recentes e favoritas')}<View style={{flexDirection:'row',flexWrap:'wrap'}}>{shortcuts.map(p=>button(labelCity(p),()=>pick(p),false,p.id))}</View></View>}</>}
<View style={{...row,gap:10,alignItems:'flex-start'}}><View style={{flex:1}}>{small('DATA')}<TextInput editable={!saving} value={draft.day} onChangeText={v=>{const x=v.replace(/\D/g,'').slice(0,8);change({day:x.replace(/^(\d{2})(\d)/,'$1/$2').replace(/^(\d{2}\/\d{2})(\d)/,'$1/$2')})}} placeholder="DD/MM/AAAA" placeholderTextColor={gray} keyboardType="numeric" style={agendaInput}/></View><View style={{flex:1}}>{small('HORÁRIO LOCAL (24H)')}<TextInput editable={!saving} value={draft.time} onChangeText={v=>{const x=v.replace(/\D/g,'').slice(0,4);change({time:x.replace(/^(\d{2})(\d)/,'$1:$2')})}} placeholder="HH:MM" placeholderTextColor={gray} keyboardType="numeric" style={agendaInput}/></View></View>
{small('DURAÇÃO (MINUTOS)')}<View style={{flexDirection:'row',flexWrap:'wrap',marginTop:5}}>{[30,60,90,120,180,240].map(n=>button(n+' min',()=>change({duration:String(n)}),Number(draft.duration)===n,n))}</View><TextInput editable={!saving} value={draft.duration} onChangeText={v=>change({duration:v.replace(/\D/g,'').slice(0,4)})} keyboardType="numeric" placeholder="Duração personalizada" placeholderTextColor={gray} style={agendaInput}/>
{small('A previsão é consultada para as horas que coincidem com a atividade. Compromissos distantes podem ainda não ter previsão.')}
<T onPress={save} disabled={saving||storeFail} accessibilityRole="button" style={{...mid,backgroundColor:action,padding:14,borderRadius:10,marginTop:14,opacity:saving?.6:1}}>{saving?<ActivityIndicator color={white}/>:text('Salvar compromisso',{fontWeight:'bold',color:white})}</T>
{button('Cancelar',()=>{if(!saving){G(null);ER('');U([])}})}
</View>}
{loaded&&!entries.length&&!draft&&!storeFail&&<View style={{...box,alignItems:'center',padding:26}}><Symbol kind="calendar" size={48} tint={cyan}/>{text('Sua agenda está vazia',{fontSize:18,fontWeight:'bold',marginTop:12})}{text('Cadastre uma atividade e acompanhe a previsão antes de sair.',{color:gray,fontSize:13,textAlign:'center',marginTop:8})}{button('Criar primeiro compromisso',newEvent,true)}</View>}
{entries.length>0&&<><View style={{...row,justifyContent:'space-between',marginTop:14}}><View style={{flex:1}}>{small(loading?'Atualizando previsões…':updated?'Consulta às '+updated:'Previsões da agenda')}</View>{!loading&&button('Atualizar',()=>R(v=>v+1))}</View>{ordered.map(ev=>{
const f=forecasts[String(ev.city.id)],w=f?.failed?{status:'error'}:eventForecast(ev,f),endLabel=ev.end.slice(0,10)===ev.start.slice(0,10)?showHour(ev.end):formatDay(ev.end)+' '+showHour(ev.end);
return <View key={ev.id} style={{...box,borderWidth:1,borderColor:border}}>
<View style={{...row,gap:10}}><Symbol kind="calendar" size={26}/><View style={{flex:1}}>{text(ev.title,{fontSize:18,fontWeight:'bold'})}{small(labelCity(ev.city))}</View></View>
{text(formatDay(ev.start)+' · '+showHour(ev.start)+' – '+endLabel,{fontSize:13,marginTop:10})}{small(ev.duration+' min · Horário local')}
<View style={{backgroundColor:bg,borderRadius:10,padding:12,marginTop:12}}>
{w.status==='ok'||w.status==='partial'?<>{text(pct(w.max),{fontSize:32,fontWeight:'bold',color:color(w.max)})}{small('Maior probabilidade horária '+(w.ongoing?'no restante':'durante a atividade'))}{w.status==='partial'&&text('Cobertura parcial: '+w.covered+' de '+w.expected+' horas.',{fontSize:11,color:warn,marginTop:4})}</>:text(w.status==='past'?'Compromisso encerrado':loading?'Consultando previsão…':w.status==='error'?'Falha na consulta. Atualize para tentar novamente.':'Previsão ainda indisponível para este período.',{color:gray,fontSize:13})}
</View>
{remove===ev.id?<View style={{marginTop:8}}>{text('Excluir este compromisso?',{color:warn,fontSize:13})}<View style={row}>{button('Confirmar exclusão',deleteEvent)}{button('Cancelar',()=>RM(null))}</View></View>:<View style={{...row,marginTop:7}}>{button('Editar',()=>{if(!saving)edit(ev)})}{button('Excluir',()=>{if(!saving)RM(ev.id)})}</View>}
</View>})}</>}
{entries.length>0&&<WeatherCredit/>}{text('Agenda salva neste dispositivo. Configure os avisos na aba Alertas.',{color:gray,fontSize:11,textAlign:'center',marginTop:20,lineHeight:16})}
</View>
}


function Settings({onChange,onWipe,onClear,favs,recent,working,notice,pro,onUpgrade,onPreview}){
const {bg,card,purple,cyan,gray,fg,border,selected,action,warn,white,text,small,box,button,prefs,showHour,rain}=useUI();
const [confirm,C]=S(''),[splashPreview,SP]=S(false);
const sections=[{label:'Tema do aplicativo',description:'Aurora Storm em três modos.',key:'theme',options:[['dark','Escuro'],['light','Claro'],['system','Automático']]},{label:'Formato de horário',description:'Apresentação da previsão e da agenda. O cadastro usa 24 horas.',key:'clock',options:[['24','24 horas'],['12','12 horas']]},{label:'Unidade de precipitação',description:'O valor da previsão é convertido apenas para exibição.',key:'unit',options:[['mm','Milímetros'],['in','Polegadas']]}];
async function confirmClear(){
if(working)return;
const ok=confirm==='all'?await onWipe():await onClear(confirm);
if(ok)C('');
}
return <View>
<View style={{...row,gap:10,marginTop:18}}><Symbol kind="settings" size={32}/><View style={{flex:1}}>{text('Configurações',{fontSize:22,fontWeight:'bold'})}{small('Personalize o Vai Chover?')}</View></View>
<View style={{...box,borderWidth:1,borderColor:purple}}>{text(pro?'Premium · demonstração':'Vai Chover? Premium',{fontSize:18,fontWeight:'bold',color:purple})}{small(pro?'Modo de teste temporário, sem cobrança.':'Mais possibilidades para planejar seu dia.')}{button('Ver planos e benefícios',onUpgrade,true)}{pro&&button('Voltar ao modo gratuito',()=>onPreview(false))}</View>
{notice?<View style={box}>{text(notice,{fontSize:13,color:cyan,lineHeight:19})}</View>:null}
<View style={box}>{text('Aparência e preferências',{fontSize:17,fontWeight:'bold'})}
{!pro&&<View style={{marginTop:10}}>{text('Recurso Premium',{fontWeight:'bold',color:purple})}{small('Desbloqueie temas, unidades e formato de horário.')}{button('Conhecer Premium',onUpgrade,true)}</View>}
{sections.map(s=><View key={s.key} style={{marginTop:16}}>{text(s.label,{fontSize:14,fontWeight:'bold'})}{small(s.description)}<View style={{flexDirection:'row',flexWrap:'wrap',marginTop:5}}>{s.options.map(([value,label])=>button(label,()=>{if(!working){if(pro)onChange({[s.key]:value});else onUpgrade()}},prefs[s.key]===value,value))}</View></View>)}
<View style={{...row,marginTop:18,gap:8}}><View style={{flex:1}}>{text('Animações',{fontSize:14,fontWeight:'bold'})}{small('Chuva ilustrada e indicador animado. Respeita a redução de movimento do sistema.')}</View><Switch value={prefs.motion} onValueChange={v=>pro?onChange({motion:v}):onUpgrade()} disabled={working} trackColor={{false:border,true:action}} thumbColor={prefs.motion?purple:gray}/></View>
<View style={{backgroundColor:bg,borderRadius:10,padding:12,marginTop:16}}>{small('Exemplo de exibição')}{text(showHour('2026-12-12T15:00')+' · '+rain(2.54),{fontWeight:'bold',color:purple,fontSize:16,marginTop:4})}</View>
</View>
<View style={box}>{text('Privacidade e dados',{fontSize:17,fontWeight:'bold'})}
{text('Favoritos, pesquisas, compromissos e preferências ficam armazenados neste dispositivo. A previsão usa a cidade consultada; a localização só é solicitada quando você usa o botão correspondente.',{fontSize:12,color:gray,lineHeight:19,marginTop:8})}
{button('Limpar pesquisas recentes ('+recent.length+')',()=>C('recent'))}
{button('Limpar cidades favoritas ('+favs.length+')',()=>C('favs'))}
<T disabled={working} onPress={()=>C('all')} accessibilityRole="button" style={{borderWidth:1,borderColor:warn,borderRadius:10,padding:12,margin:3}}>{text('Apagar todos os dados locais',{color:warn,fontWeight:'bold',textAlign:'center'})}</T>
{confirm!==''&&<View style={{backgroundColor:bg,borderRadius:10,padding:12,marginTop:10,borderWidth:1,borderColor:warn}}>{text('Confirmar exclusão?',{color:warn,fontWeight:'bold'})}{text(confirm==='all'?'Isso apagará favoritos, pesquisas, compromissos, alertas e preferências locais e tentará cancelar os lembretes do aplicativo. Não pode ser desfeito.':confirm==='recent'?'Isso apagará o histórico de cidades consultadas. Seus favoritos e compromissos serão preservados.':'Isso apagará os favoritos. Seu histórico e compromissos serão preservados.',{fontSize:12,lineHeight:18,marginTop:6})}<View style={{...row,flexWrap:'wrap'}}>{button(working?'Aguarde…':'Confirmar exclusão',confirmClear)}{button('Cancelar',()=>{if(!working)C('')})}</View></View>}
{text('As permissões do sistema devem ser gerenciadas nas configurações do dispositivo. A exclusão local não apaga dados já enviados a serviços externos.',{fontSize:11,color:gray,lineHeight:17,marginTop:12})}
{Platform.OS!=='web'&&button('Abrir permissões do dispositivo',()=>Linking.openSettings().catch(()=>{}))}
</View>
<View style={box}><View style={{...row,gap:12}}><BrandIcon size={72}/><View style={{flex:1}}>{text('Vai Chover?',{fontSize:18,fontWeight:'bold',color:purple})}{small('EPS Labs · Aurora Storm · Versão 0.9.3')}</View></View>{button('Visualizar tela de abertura',()=>SP(true))}<Modal visible={splashPreview} animationType="none" onRequestClose={()=>SP(false)}><SafeAreaView style={{flex:1,backgroundColor:'#0B1024'}}><SplashVisual onClose={()=>SP(false)}/></SafeAreaView></Modal>
{text('Planeje compromissos com previsões horárias de precipitação. As probabilidades podem mudar e não substituem alertas oficiais.',{fontSize:12,color:gray,lineHeight:19,marginTop:12})}
{button('Dados meteorológicos · '+forecastSource,()=>Linking.openURL(Platform.OS==='android'?'https://www.visualcrossing.com/':'https://open-meteo.com/').catch(()=>{}))}
{Platform.OS==='android'?<>{button('Base de municípios · origem dos dados',()=>Linking.openURL('https://github.com/kelvins/municipios-brasileiros').catch(()=>{}))}{small(municipalityLicense)}</>:button('Geocodificação Web · BigDataCloud',()=>Linking.openURL('https://www.bigdatacloud.com/').catch(()=>{}))}
{small('Protótipo em desenvolvimento. Licenciamento comercial e política de privacidade de publicação ainda serão definidos.')}
</View></View>
}
function BottomNav({tab,onChange,unread}){
const {card,purple,gray,border,selected,text}=useUI();
return <View style={{backgroundColor:card,borderTopWidth:1,borderColor:border,paddingHorizontal:8,paddingTop:7,paddingBottom:5,...row}}>
{[['home','Início','home'],['agenda','Agenda','calendar'],['alerts','Alertas','bell'],['settings','Ajustes','settings']].map(([id,label,icon])=><T key={id} accessibilityRole="button" accessibilityState={{selected:tab===id}} accessibilityLabel={label+(id==='alerts'&&unread?', '+unread+' não lidos':'')} onPress={()=>onChange(id)} style={{flex:1,minHeight:52,alignItems:'center',justifyContent:'center',gap:3}}>
<View style={{...mid,width:53,height:31,borderRadius:15,backgroundColor:tab===id?selected:'transparent'}}><Symbol kind={icon} size={23} tint={tab===id?purple:gray}/>{id==='alerts'&&unread>0&&<View style={{position:'absolute',top:-3,right:0,minWidth:18,height:18,paddingHorizontal:3,borderRadius:10,backgroundColor:purple,...mid}}><Text style={{color:card,fontSize:9,fontWeight:'bold'}}>{Math.min(unread,99)}</Text></View>}</View>
{text(label,{fontSize:11,fontWeight:tab===id?'bold':'400',color:tab===id?purple:gray})}
</T>)}</View>
}
async function eraseLocalData(){
clearApiCache();
await AsyncStorage.setItem(alertPrefsKey,JSON.stringify(defaultAlerts));
if(alertRun)await alertRun.catch(()=>{});
await cityQueue.catch(()=>{});await reminderQueue.catch(()=>{});
if(TM&&BG&&await TM.isTaskRegisteredAsync(alertTask))await BG.unregisterTaskAsync(alertTask);
if(N){const all=await N.getAllScheduledNotificationsAsync();for(const n of all){if(String(n.content?.data?.owner||'').startsWith('eps-vai-chover-'))await N.cancelScheduledNotificationAsync(n.identifier)}
if(N.getPresentedNotificationsAsync&&N.dismissNotificationAsync){const shown=await N.getPresentedNotificationsAsync();for(const n of shown){if(String(n.request?.content?.data?.owner||'').startsWith('eps-vai-chover-'))await N.dismissNotificationAsync(n.request.identifier)}}
}
await AsyncStorage.multiRemove([storageKey,agendaKey,alertPrefsKey,alertLogKey,settingsKey]);
}
export default function App(){
const system=useColorScheme();
const [prefs,P]=S(defaults),[loaded,L]=S(false),[working,W]=S(false),[notice,M]=S(''),[epoch,EP]=S(0),[reduce,R]=S(false),[pro,PRO]=S(false);
const preferenceQueue=React.useRef(Promise.resolve());
const busyRef=React.useRef(false),current=React.useRef(defaults);
E(()=>{let live=true;readJSON(settingsKey,defaults).then(v=>{if(live){const p=sanitizeSettings(v);current.current=p;P(p)}}).catch(()=>{if(live)M('Não foi possível ler as preferências. Usando os padrões.')}).finally(()=>{if(live)L(true)});return()=>{live=false}},[]);
E(()=>{let live=true;AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(live)R(v)}).catch(()=>{});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',R);return()=>{live=false;sub.remove()}},[]);
const effective=pro?prefs:defaults;
const light=effective.theme==='light'||(effective.theme==='system'&&system==='light');
const ui=React.useMemo(()=>createUI(light,effective,reduce),[light,effective,reduce]);
function preview(v){if(Platform.OS!=='web'||busyRef.current)return;demoPremium=!!v;PRO(!!v)}
async function change(patch){
if(busyRef.current||!pro)return;
const next=sanitizeSettings({...current.current,...patch});current.current=next;P(next);M('');
preferenceQueue.current=preferenceQueue.current.catch(()=>{}).then(()=>AsyncStorage.setItem(settingsKey,JSON.stringify(next)));
try{await preferenceQueue.current}catch(e){M('Preferência aplicada nesta sessão, mas não foi possível salvá-la.')}
}
async function wipe(){
if(busyRef.current)return false;
if(activeWrites>0){M('Há uma atualização em andamento. Tente excluir novamente quando ela terminar.');return false}
busyRef.current=true;privacyReset=true;W(true);M('');
try{
await preferenceQueue.current.catch(()=>{});
await eraseLocalData();
current.current=defaults;P(defaults);demoPremium=false;PRO(false);EP(v=>v+1);M('Dados locais apagados. As preferências foram restauradas.');return true
}catch(e){M('Não foi possível concluir toda a exclusão. Os alertas podem ter sido desativados; tente novamente.');EP(v=>v+1);return false}
finally{privacyReset=false;busyRef.current=false;W(false)}
}
return <SafeAreaProvider><UI.Provider value={ui}><SafeAreaView edges={['top','bottom','left','right']} style={{flex:1,backgroundColor:ui.bg}}><StatusBar barStyle={light?'dark-content':'light-content'} backgroundColor={ui.bg}/>
{working?<View style={{flex:1,...mid}}><ActivityIndicator color={ui.purple}/>{ui.text('Apagando dados locais…',{marginTop:10})}</View>:!loaded?<SplashVisual loading/>:<Main key={epoch} onChangeSettings={change} onWipe={wipe} working={working} notice={notice} initialTab={epoch?'settings':'home'} pro={pro} onPreview={preview}/>}
</SafeAreaView></UI.Provider></SafeAreaProvider>
}


function PremiumScreen({pro,onPreview,onClose}){
const {bg,card,purple,cyan,gray,border,action,white,text,small,box,button}=useUI();
return <View style={{flex:1,backgroundColor:bg}}>
<ScrollView contentContainerStyle={{padding:20,paddingBottom:30}}>
<View style={{...row,justifyContent:'space-between'}}>{text('EPS LABS / PREMIUM',{color:purple,fontWeight:'bold',letterSpacing:1})}{button('Fechar',onClose)}</View>
<View style={{...mid,paddingVertical:24}}><Symbol size={62}/>{text('Vai Chover? Premium',{fontSize:27,fontWeight:'bold',color:purple,marginTop:15,textAlign:'center'})}{text('Mais liberdade para planejar seus compromissos.',{color:gray,fontSize:14,textAlign:'center',marginTop:7})}</View>
<View style={{...box,borderWidth:1,borderColor:border}}>{[['Personalização completa','Temas claro, escuro e automático; formatos e unidades.'],['Cidades favoritas sem limite de plano','Salve suas cidades sem limite de quantidade imposto pelo plano.'],['Compromissos sem limite de plano','Sujeito aos limites técnicos do serviço.'],['Alertas avançados','Limite e antecedência ajustáveis; monitoramento experimental no Android.'],['Histórico ampliado','Até 80 avisos, em vez de 10.'],['Sem anúncios','Experiência sem publicidade.']].map(([title,desc])=><View key={title} style={{...row,gap:12,marginBottom:13}}>{text('✓',{fontSize:19,color:cyan,fontWeight:'bold'})}<View style={{flex:1}}>{text(title,{fontSize:14,fontWeight:'bold'})}{small(desc)}</View></View>)}</View>
<View style={{...box,borderWidth:1,borderColor:border}}>{small('MENSAL · PREÇO PREVISTO')}{text('R$ 4,99 / mês',{fontSize:25,color:purple,fontWeight:'bold',marginTop:5})}</View>
<View style={{...box,borderWidth:1,borderColor:purple}}>{small('ANUAL · PREÇO PREVISTO')}{text('R$ 29,99 / ano',{fontSize:25,color:purple,fontWeight:'bold',marginTop:5})}{small('Economia de aproximadamente 50% sobre 12 mensalidades.')}</View>
<View style={{...box}}>{text('Demonstração de desenvolvimento',{fontWeight:'bold'})}{text('Nenhuma assinatura ou cobrança está disponível nesta versão. Os valores são propostas; a compra e a restauração serão conectadas à Google Play após a licença comercial.',{color:gray,fontSize:12,lineHeight:19,marginTop:6})}{Platform.OS==='web'&&<T accessibilityRole="button" onPress={()=>{onPreview(!pro);onClose()}} style={{...mid,backgroundColor:action,borderRadius:10,padding:14,marginTop:12}}>{text(pro?'Desativar teste Premium':'Experimentar Premium (sem cobrança)',{color:white,fontWeight:'bold',textAlign:'center'})}</T>}</View>
{button('Continuar no aplicativo',onClose)}
</ScrollView></View>
}
function AdPreview(){
const {gray,border,card,small}=useUI();
return <View style={{backgroundColor:card,borderWidth:1,borderColor:border,borderRadius:10,marginTop:18,padding:11,alignItems:'center'}}>{small('PUBLICIDADE · ESPAÇO DE TESTE')}{small('Nenhum anúncio real é exibido nesta versão.')}</View>
}

function Main({onChangeSettings,onWipe,working,notice,initialTab,pro,onPreview}){
const {bg,card,purple,blue,cyan,gray,fg,border,selected,track,secondary,action,warn,low,high,white,text,small,box,button,color,showHour,agendaInput,light,prefs:uiPrefs,motion:uiMotion,rain:showRain}=useUI();
let [q,Q]=S(''),[places,P]=S([]),[loc,L]=S(null),[data,D]=S([]),[sel,I]=S(null),[busy,B]=S(false),[err,X]=S(''),[favs,F]=S([]),[recent,H]=S([]),[ready,J]=S(false),[storageError,SE]=S(false),[tab,Tab]=S(initialTab),[seed,Seed]=S(null),[revision,Rev]=S(0),[unread,Unread]=S(0),[privacyNotice,PN]=S(''),[clearing,CL]=S(false),[paywall,PW]=S(false);
const scroll=React.useRef(null),clearLock=React.useRef(false);
function goTab(id){Tab(id);scroll.current?.scrollTo({y:0,animated:false})}
async function clearCities(kind){if(clearLock.current||busy||!ready||storageError)return false;clearLock.current=true;CL(true);PN('');try{const next={favs:kind==='favs'?[]:favs,recent:kind==='recent'?[]:recent};await persistCities(next);F(next.favs);H(next.recent);PN(kind==='favs'?'Favoritos apagados.':'Histórico de pesquisas apagado.');return true}catch(e){PN('Não foi possível excluir os dados. Tente novamente.');return false}finally{clearLock.current=false;CL(false)}}
E(()=>{let alive=true;AsyncStorage.getItem(storageKey).then(raw=>{if(!alive)return;const v=raw?JSON.parse(raw):{};F(Array.isArray(v.favs)?uniqueCities(v.favs.filter(validCity)):[]);H(Array.isArray(v.recent)?uniqueCities(v.recent.filter(validCity)):[])}).catch(()=>{if(alive)SE(true)}).finally(()=>{if(alive)J(true)});return()=>{alive=false}},[]);
E(()=>{if(ready&&!storageError&&!privacyReset)persistCities({favs,recent}).catch(()=>SE(true))},[favs,recent,ready,storageError]);
function removeFav(p){F(items=>items.filter(x=>!same(x,p)))}
function removeRecent(p){H(items=>items.filter(x=>!same(x,p)))}
async function toggleFav(p){
if(!ready||busy)return;X('');
let city=p.gps?p.publicCity:p;
if(!city){X('Não foi possível confirmar a cidade. Busque pelo nome para favoritar.');return;}
city=publicCity(city);
if(!favs.some(x=>same(x,city))&&favs.length>=limits(pro).favorites){X('O plano gratuito permite apenas 1 cidade favorita. Remova a atual ou conheça o Premium.');PW(true);return}
F(items=>items.some(x=>same(x,city))?items.filter(x=>!same(x,city)):items.length>=limits(pro).favorites?items:[city,...items]);
}
async function useLocation(){
if(busy)return;B(true);X('');P([]);L(null);Q('');D([]);I(null);
try{
let coords;
if(Platform.OS==='web'){
if(typeof navigator==='undefined'||!navigator.geolocation)throw Error('Localização indisponível neste navegador.');
coords=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(v=>resolve(v.coords),()=>reject(Error('Localização não autorizada ou indisponível. Busque a cidade manualmente.')),{enableHighAccuracy:false,timeout:15000,maximumAge:0}));
}else{
const perm=await Location.requestForegroundPermissionsAsync();if(!perm.granted)throw Error('Localização não autorizada. Busque a cidade manualmente.');
coords=(await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced})).coords;
}
const {latitude,longitude}=coords;
let name='Minha localização',admin1='Localização aproximada';
try{
if(Platform.OS==='web'){const v=await get('https://api.bigdatacloud.net/data/reverse-geocode-client?latitude='+latitude+'&longitude='+longitude+'&localityLanguage=pt');name=v.city||v.locality||name;admin1=v.principalSubdivision||admin1}
else{const [v]=await Location.reverseGeocodeAsync({latitude,longitude});if(v){name=v.city||v.subregion||name;admin1=v.region||admin1}}
}catch(e){}
let confirmed=null;
if(name!=='Minha localização'){
try{if(Platform.OS==='android'){const match=confirmMunicipality(name,admin1,latitude,longitude);if(match)confirmed=publicCity(match);}else{const g=await findCities(name,20);
const matches=(g.results||[]).filter(v=>norm(v.name)===norm(name)&&norm(v.admin1)===norm(admin1)&&Number.isFinite(v.latitude)&&Number.isFinite(v.longitude));
const distance=v=>Math.hypot(v.latitude-latitude,(v.longitude-longitude)*Math.cos(latitude*Math.PI/180));
matches.sort((a,b)=>distance(a)-distance(b));
if(matches.length&&distance(matches[0])<0.5)confirmed=publicCity(matches[0]);}
}catch(e){}
}
await choose({id:'gps',name,admin1,latitude:Math.round(latitude*100)/100,longitude:Math.round(longitude*100)/100,gps:true,publicCity:confirmed});
}catch(e){X(e.message||'Não foi possível acessar sua localização.')}finally{B(false)}
}
E(()=>{if(loc||q.trim().length<2)return;let live=true,id=setTimeout(async()=>{try{let g=await findCities(q);if(live){P(g.results||[]);X(g.results?.length?'':'Cidade não encontrada')}}catch(e){if(live)X(e.message)}},450);return()=>{live=false;clearTimeout(id)}},[q,loc]);
async function choose(p){L(p);Q(p.name);P([]);D([]);I(null);X('');B(true);try{let f=Platform.OS==='android'?await protectedForecast(p):await get('https://api.open-meteo.com/v1/forecast?latitude='+p.latitude+'&longitude='+p.longitude+'&hourly=precipitation_probability,precipitation,relative_humidity_2m&current=temperature_2m&forecast_days=16&timezone=auto'),h=f.hourly,r=h.time.slice(1).map((e,i)=>({s:h.time[i],e,p:h.precipitation_probability[i+1],m:h.precipitation[i+1],u:h.relative_humidity_2m[Platform.OS==='android'?i+1:i]})).filter(v=>v.e>f.current.time&&v.p!=null&&v.m!=null);if(!r.length)throw Error('Previsão indisponível');D(r);I(r[0]);L({...p,timezone:f.timezone||p.timezone});if(!p.gps)H(items=>[p,...items.filter(x=>!same(x,p))].slice(0,6))}catch(e){X(e.message)}finally{B(false)}}
let days=[...new Set(data.map(v=>v.s.slice(0,10)))],hours=sel?data.filter(v=>v.s.slice(0,10)===sel.s.slice(0,10)):[],i=data.indexOf(sel),near=i<0?[]:data.slice(Math.max(0,i-3),i+4).filter(v=>Math.abs(Date.parse(v.s+'Z')-Date.parse(sel.s+'Z'))<=10800000),best=near.filter(v=>sel&&v.p<sel.p).sort((a,b)=>a.p-b.p||a.m-b.m)[0];
const favoriteCity=loc?.gps?loc.publicCity:loc,favorited=!!favoriteCity&&favs.some(p=>same(p,favoriteCity));
function reset(v=''){Q(v);L(null);P([]);D([]);I(null);X('')}
return <View style={{flex:1,backgroundColor:bg}}>{paywall&&<View style={{position:'absolute',top:0,bottom:0,left:0,right:0,zIndex:100,backgroundColor:bg}}><PremiumScreen pro={pro} onPreview={onPreview} onClose={()=>PW(false)}/></View>}<ScrollView ref={scroll} style={{flex:1,backgroundColor:bg}} contentContainerStyle={{padding:17,paddingTop:12,paddingBottom:24}} keyboardShouldPersistTaps="handled"><BrandHeader/><View style={{display:tab==='home'?'flex':'none'}}><View style={box}>{small('LOCALIZAÇÃO')}<View style={{...row}}><TextInput value={q} editable={!busy} onChangeText={reset} accessibilityLabel="Buscar cidade" placeholder="Busque sua cidade" placeholderTextColor={gray} style={{flex:1,color:fg,fontSize:17,padding:10}}/>{loc&&sel&&ready&&!busy&&<T onPress={()=>toggleFav(loc)} accessibilityRole="button" accessibilityLabel={favorited?'Remover dos favoritos':'Adicionar aos favoritos'} accessibilityState={{selected:favorited}} style={{...mid,width:44,height:44,borderRadius:10,backgroundColor:favorited?selected:'transparent'}}>{text(favorited?'★':'☆',{fontSize:28,color:purple})}</T>}</View>{loc&&sel&&ready&&!busy&&text(favorited?'Cidade favorita':loc.gps&&!favoriteCity?'Busque a cidade pelo nome para salvá-la.':'Toque na estrela para favoritar',{fontSize:11,color:gray,paddingHorizontal:10,marginBottom:4})}{places.map(p=>button(p.name+' - '+(p.admin1||'Brasil'),()=>choose(p),false,p.id))}{loc&&!busy&&button('Atualizar · '+(loc.admin1||'Brasil'),()=>choose(loc))}{!loc&&!busy&&<><T accessibilityRole="button" onPress={useLocation} style={{...row,padding:10,gap:8,borderTopWidth:1,borderColor:border}}><Symbol kind="pin" size={23} tint={cyan}/>{text('Usar minha localização',{color:cyan,fontWeight:'bold',fontSize:13})}</T>{text(Platform.OS==='android'?'Opcional. Identifica a cidade a partir da localização e consulta a previsão municipal pelo servidor EPS Labs, com verificação de integridade do Google Play. Não salva sua posição no histórico.':'Opcional. No navegador, envia sua posição ao BigDataCloud para identificar a cidade e uma posição aproximada ao Open-Meteo para a previsão. Não salva sua posição no histórico. Favoritos guardam apenas a cidade confirmada.',{fontSize:10,color:gray,lineHeight:15,paddingHorizontal:10})}</>}</View>{busy&&<ActivityIndicator color={purple} style={{margin:20}}/>}{!!err&&text(err,{color:warn,marginTop:10})}{!sel&&!busy&&<Home onCity={reset} onPick={choose} favs={favs} recent={recent} removeFav={removeFav} removeRecent={removeRecent} busy={busy} active={tab==='home'}/>} {sel&&<><View style={box}>{small('DATA DO COMPROMISSO')}<ScrollView horizontal>{days.map(d=>button(date(d),()=>I(data.find(v=>v.s.startsWith(d)&&hour(v.s)===hour(sel.s))||data.find(v=>v.s.startsWith(d))),sel.s.startsWith(d)))}</ScrollView>{small('HORÁRIO LOCAL')}<ScrollView horizontal>{hours.map(v=>button(showHour(v.s),()=>I(v),v===sel))}</ScrollView></View><Ring p={sel.p}/><View style={mid}>{small(date(sel.s)+'/'+sel.s.slice(0,4)+' · '+showHour(sel.s)+' – '+showHour(sel.e))}{text((sel.p<30?'Baixa':sel.p<70?'Moderada':'Alta')+' probabilidade de chuva',{color:color(sel.p),fontWeight:'bold',marginTop:7})}</View><View style={{...row,gap:8}}>{[['PRECIPITAÇÃO PREVISTA',showRain(sel.m),purple],['UMIDADE',pct(sel.u),cyan]].map(([l,v,c])=><View key={l} style={{...box,flex:1}}>{small(l)}{text(v,{fontSize:23,color:c,fontWeight:'bold'})}</View>)}</View><WeatherCredit/><View style={box}>{text('Entenda a previsão',{fontWeight:'bold'})}{text('A chance de chuva indica a probabilidade de precipitação; o volume previsto é uma estimativa separada. As duas medidas não precisam variar juntas.',{color:gray,fontSize:12,lineHeight:18,marginTop:6})}{text('Quanto mais distante a data, maior a incerteza. Consulte novamente perto do compromisso.'+(Platform.OS==='android'?' Após cerca de 10 dias, a previsão horária pode incluir valores interpolados.':''),{color:gray,fontSize:12,lineHeight:18,marginTop:6})}</View><View style={box}>{text('Monitoramento por horário',{fontWeight:'bold'})}<View style={{...row,marginTop:12}}>{near.map(v=><T key={v.s} onPress={()=>I(v)} accessibilityRole="button" style={{flex:1,...mid}}>{small(pct(v.p))}<View style={{margin:5}}>{Array.from({length:10},(_,j)=><View key={j} style={{width:18,height:5,margin:1,borderRadius:2,backgroundColor:10-j<=Math.ceil(v.p/10)?v===sel?j<5?purple:blue:secondary:track}}/>)}</View>{text(showHour(v.s),{fontSize:10,color:v===sel?purple:gray})}{small(date(v.s))}</T>)}</View></View><View style={box}>{text('Melhor horário próximo',{color:cyan,fontWeight:'bold'})}{best?button(date(best.s)+' · '+showHour(best.s)+' · '+pct(best.p)+' de chance',()=>I(best)):small('Nenhum horário disponível nas três horas anteriores ou seguintes tem menor probabilidade.')}</View>{favoriteCity&&validCity(favoriteCity)&&button('+ SALVAR COMPROMISSO NESTE HORÁRIO',()=>{Seed({city:publicCity(favoriteCity),start:sel.s});goTab('agenda')},true)}{button('ALTERAR CONSULTA',()=>reset())}</>}</View><View style={{display:tab==='agenda'?'flex':'none'}}><Agenda active={tab==='agenda'} seed={seed} favs={favs} recent={recent} onChanged={()=>Rev(v=>v+1)} pro={pro} onUpgrade={()=>PW(true)}/></View><View style={{display:tab==='alerts'?'flex':'none'}}><Alerts active={tab==='alerts'} revision={revision} onUnread={Unread} pro={pro} onUpgrade={()=>PW(true)}/></View><View style={{display:tab==='settings'?'flex':'none'}}><Settings onChange={onChangeSettings} onWipe={onWipe} onClear={clearCities} favs={favs} recent={recent} working={working||clearing||busy} notice={privacyNotice||notice} pro={pro} onUpgrade={()=>PW(true)} onPreview={onPreview}/></View>{!pro&&tab==='home'&&Platform.OS==='web'&&<AdPreview/>}{text(forecastSource+' · EPS Labs · v0.9.3',{color:gray,textAlign:'center',fontSize:11,marginTop:23})}{storageError&&text('Armazenamento indisponível. Favoritos e histórico podem não ser mantidos.',{color:warn,fontSize:11,textAlign:'center',marginTop:8})}{text('Previsão horária sujeita a mudanças.',{color:gray,textAlign:'center',fontSize:11})}</ScrollView><BottomNav tab={tab} onChange={goTab} unread={unread}/></View>}
