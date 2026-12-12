import React,{useState as S,useEffect as E} from 'react';
import {ScrollView,View,Text,TextInput,TouchableOpacity as T,ActivityIndicator,Animated,Platform,AccessibilityInfo} from 'react-native';
import Svg,{Path,Circle,Rect,Line,Defs,LinearGradient,Stop} from 'react-native-svg';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
const bg='#100D20',card='#201A36',purple='#C084FC',blue='#818CF8',cyan='#22D3EE',gray='#A09AB5';
const row={flexDirection:'row',alignItems:'center'},mid={alignItems:'center',justifyContent:'center'},box={backgroundColor:card,borderRadius:12,padding:12,marginTop:12};
const text=(v,s={})=><Text style={{color:'#F5F3FF',...s}}>{v}</Text>,small=v=>text(v,{color:gray,fontSize:11}),pct=p=>p==null?'—':p+'%',hour=s=>s.slice(11,16),date=s=>s.slice(8,10)+'/'+s.slice(5,7),color=p=>p<30?'#6EE7B7':p<70?'#FCD34D':'#FB923C';
const button=(v,on,a=false,k=v)=><T key={k} onPress={on} accessibilityRole="button" style={{padding:11,margin:3,borderRadius:9,backgroundColor:a?'#503775':card,borderWidth:1,borderColor:a?purple:'#40335E'}}>{text(v,{textAlign:'center'})}</T>;
async function get(u){let r=await fetch(u);if(!r.ok)throw Error('Falha na consulta');return r.json()}
function Ring({p}){let [a,A]=S(0);E(()=>{A(0);let n=0,id=setInterval(()=>{A(p*++n/20);if(n===20)clearInterval(id)},30);return()=>clearInterval(id)},[p]);return <View style={{...mid,height:240}}>{[220,190,150].map(w=><View key={w} style={{position:'absolute',width:w,height:w,borderRadius:w/2,borderWidth:1,borderColor:'#40335E'}}/>)}{Array.from({length:60},(_,i)=>{let c='hsl('+(275-i*1.5)+',85%,70%)';return <View key={i} style={{position:'absolute',width:220,height:220,transform:[{rotate:i*6+'deg'}],alignItems:'center'}}><View style={{height:i%5===0?10:5,width:2,backgroundColor:c,opacity:.65}}/><View style={{marginTop:i%5===0?9:14,height:4,width:8,borderRadius:2,backgroundColor:i<a*.6?c:'#302745'}}/></View>})}{text(Math.round(a)+'%',{fontSize:49,fontWeight:'bold'})}{small('CHANCE DE CHUVA')}</View>}

function Symbol({kind='logo',size=36,tint=purple}){
const paths={logo:'M7 20H5a4 4 0 0 1-.4-8A7 7 0 0 1 18 10a5 5 0 0 1 1 10h-2 M11 17l-3 7 M16 17l-3 7',search:'M10 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16 M16 16l6 6',clock:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20 M12 6v6l4 2',calendar:'M4 5h16v16H4z M4 10h16 M8 2v6 M16 2v6 M8 15l3 3 5-5',pin:'M12 23s8-9 8-14a8 8 0 0 0-16 0c0 5 8 14 8 14z M12 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6',star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',history:'M3 4v6h6 M3 10a9 9 0 1 1 1 8 M12 7v6l4 2'};
return <Svg width={size} height={size} viewBox="0 0 26 26"><Defs><LinearGradient id="mark" x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0" stopColor={purple}/><Stop offset="1" stopColor={cyan}/></LinearGradient></Defs><Path d={paths[kind]} fill="none" stroke={kind==='logo'?'url(#mark)':tint} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></Svg>
}
function CityArt(){
const rain=React.useRef(new Animated.Value(0)).current;
const [motion,M]=S(false);
E(()=>{let alive=true;AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(alive)M(!v)}).catch(()=>{});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',v=>M(!v));return()=>{alive=false;sub.remove()}},[]);
E(()=>{if(!motion){rain.setValue(0);return}const anim=Animated.loop(Animated.timing(rain,{toValue:1,duration:1700,useNativeDriver:Platform.OS!=='web',easing:t=>t}));anim.start();return()=>{anim.stop();rain.setValue(0)}},[motion,rain]);
const buildings=[[5,32,55],[39,36,86],[79,34,114],[116,28,70],[149,41,139],[194,29,97],[227,34,80],[265,48,53]];
return <View accessible accessibilityLabel="Ilustração noturna de uma cidade sob a chuva" style={{height:216,overflow:'hidden',borderRadius:17,borderWidth:1,borderColor:'#40335E',backgroundColor:'#151127',marginTop:15}}>
<Svg width="100%" height="100%" viewBox="0 0 320 216" preserveAspectRatio="xMidYMid slice">
<Defs><LinearGradient id="sky" x1="0%" y1="0%" x2="0%" y2="100%"><Stop offset="0" stopColor="#100D20"/><Stop offset="1" stopColor="#252044"/></LinearGradient><LinearGradient id="tower" x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0" stopColor={blue}/><Stop offset="1" stopColor={purple}/></LinearGradient></Defs>
<Rect width="320" height="216" fill="url(#sky)"/>
{[32,64,96,128,160,192].map(y=><Line key={y} x1="0" y1={y} x2="320" y2={y} stroke="#332951" strokeWidth=".5" opacity=".5"/>)}
{[32,64,96,128,160,192,224,256,288].map(x=><Line key={x} x1={x} y1="0" x2={x} y2="216" stroke="#332951" strokeWidth=".5" opacity=".5"/>)}
<Circle cx="249" cy="36" r="24" fill="#40335E" opacity=".4"/><Circle cx="249" cy="36" r="30" fill="none" stroke={blue} opacity=".2"/>
<Path d="M0 50 C-2 37 14 32 25 35 C27 16 52 13 64 31 C78 23 95 37 91 50 Z M207 48 C194 35 209 24 225 29 C232 12 252 14 262 29 C281 21 302 32 297 48 Z" fill="#151127" stroke={blue} strokeWidth="1.2"/>
<Path d="M126 18l-9 20h11l-6 16 22-25h-13l6-11" fill="none" stroke={purple} opacity=".8" strokeWidth="1.4"/>
{buildings.map(([x,w,h],i)=><React.Fragment key={x}><Rect x={x} y={185-h} width={w} height={h} fill={i%2?'#1B1730':'#141529'} stroke="url(#tower)" strokeWidth=".9"/><Path d={'M'+(x+4)+' '+(185-h-4)+'h'+(w-8)+'v4'} stroke={blue} fill="none" strokeWidth=".7"/><Line x1={x+w-5} y1={189-h} x2={x+w-5} y2="184" stroke="#594A88" opacity=".6"/>
{Array.from({length:Math.floor((h-12)/14)},(_,j)=>[0,1,2].map(k=>{const lit=(i+j+k)%4===0;return <React.Fragment key={j+'-'+k}>{lit&&<Rect x={x+5+k*(w-9)/3} y={190-h+j*14} width="6" height="9" rx="2" fill={cyan} opacity=".14"/>}<Rect x={x+6+k*(w-9)/3} y={192-h+j*14} width="4" height="6" rx=".5" fill={lit?'#438C9D':'#28223F'} stroke={lit?cyan:'#6651A3'} strokeWidth=".5"/></React.Fragment>}))}
</React.Fragment>)}
<Path d="M169 46V25 M162 35h14 M185 185H0 M185 185H320" fill="none" stroke={purple} strokeWidth="1"/>
<Path d="M26 185v-45q0-8 8-8h8 M280 185v-45q0-8 8-8h8" fill="none" stroke={blue} strokeWidth="1.2"/><Circle cx="42" cy="135" r="7" fill={cyan} opacity=".12"/><Circle cx="296" cy="135" r="7" fill={cyan} opacity=".12"/>
{[12,53,101,155,211,270].map((x,i)=><Path key={x} d={'M'+x+' '+(194+i%2*8)+'h35 m-27 4h19'} stroke={i%2?purple:cyan} opacity=".35" strokeWidth=".7"/>)}
</Svg>
<Animated.View pointerEvents="none" style={{position:'absolute',left:0,right:0,top:-70,bottom:0,transform:[{translateY:rain.interpolate({inputRange:[0,1],outputRange:[0,70]})}]}}><Svg width="100%" height="100%" viewBox="0 0 320 286" preserveAspectRatio="xMidYMid slice">{Array.from({length:5},(_,j)=>Array.from({length:18},(_,i)=><Line key={j+'-'+i} x1={i*19+(j%2)*7} y1={j*70+(i*17)%50} x2={i*19+(j%2)*7-6} y2={j*70+(i*17)%50+15} stroke={i%3===0?cyan:blue} strokeWidth=".8" opacity=".35"/>))}</Svg></Animated.View>
<View pointerEvents="none" style={{position:'absolute',right:10,top:10,backgroundColor:bg,padding:4,borderRadius:4}}>{text('AURORA / CHUVA',{fontSize:9,color:gray,letterSpacing:1})}</View>
</View>
}
const labelCity=p=>p.name+' · '+(p.admin1||'Brasil');
const same=(a,b)=>a&&b&&String(a.id)===String(b.id);
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const publicCity=p=>({id:p.id,name:p.name,admin1:p.admin1,latitude:p.latitude,longitude:p.longitude});
function SavedCities({title,items,onPick,onRemove,icon,busy}){
if(!items.length)return null;
return <View style={{marginTop:15}}><View style={{...row,gap:7}}><Symbol kind={icon} size={20}/>{text(title,{fontSize:15,fontWeight:'bold'})}</View>{items.map(p=><View key={p.id} style={{...box,...row,marginTop:7,padding:8}}><T disabled={busy} style={{flex:1,padding:8}} onPress={()=>onPick(p)} accessibilityRole="button">{text(labelCity(p),{fontSize:13})}</T><T disabled={busy} onPress={()=>onRemove(p)} accessibilityRole="button" accessibilityLabel={'Remover '+p.name+' de '+title} style={{padding:9}}>{text('×',{color:gray,fontSize:21})}</T></View>)}</View>
}
function Home({onCity,onPick,favs,recent,removeFav,removeRecent,busy}){return <>
<CityArt/>
<View style={{alignItems:'center',paddingVertical:18,paddingHorizontal:4}}>{text('Seus planos, no seu tempo.',{fontSize:20,fontWeight:'bold',textAlign:'center'})}{text('Descubra quando a chuva pode chegar e encontre o melhor horário para sair.',{fontSize:13,color:gray,textAlign:'center',lineHeight:20,marginTop:7})}</View>
{[['search','Consulte sua cidade','Veja a probabilidade de chuva por hora.',purple],['clock','Compare os horários','Explore a previsão antes e depois do compromisso.',blue],['calendar','Planeje sua saída','Encontre horários próximos com menor chance de chuva.',cyan]].map(([n,t,d,col])=><View key={n} style={{...row,backgroundColor:card,borderRadius:12,padding:12,marginBottom:8,gap:12}}><View style={{...mid,width:42,height:42,borderRadius:10,borderWidth:1,borderColor:col,backgroundColor:bg}}><Symbol kind={n} tint={col} size={25}/></View><View style={{flex:1}}>{text(t,{fontSize:14,fontWeight:'bold'})}{text(d,{color:gray,fontSize:12,lineHeight:17,marginTop:3})}</View></View>)}
<SavedCities title="Cidades favoritas" items={favs} onPick={onPick} onRemove={removeFav} icon="star" busy={busy}/>
<SavedCities title="Pesquisas recentes" items={recent} onPick={onPick} onRemove={removeRecent} icon="history" busy={busy}/>
<View style={{marginTop:15}}>{text('Explore uma cidade',{fontSize:15,fontWeight:'bold'})}{text('Toque para buscar a previsão.',{fontSize:12,color:gray,marginTop:4})}<View style={{flexDirection:'row',flexWrap:'wrap',marginTop:8}}>{['Belém','Fortaleza','São Paulo','Rio de Janeiro'].map(city=>button(city,()=>onCity(city),false,city))}</View></View>
</>}
const storageKey='eps.vai-chover.cities.v1';
export default function App(){let [q,Q]=S(''),[places,P]=S([]),[loc,L]=S(null),[data,D]=S([]),[sel,I]=S(null),[busy,B]=S(false),[err,X]=S(''),[favs,F]=S([]),[recent,H]=S([]),[ready,J]=S(false),[storageError,SE]=S(false);
E(()=>{let alive=true;AsyncStorage.getItem(storageKey).then(raw=>{if(!alive)return;const v=raw?JSON.parse(raw):{};F(Array.isArray(v.favs)?v.favs:[]);H(Array.isArray(v.recent)?v.recent:[])}).catch(()=>{if(alive)SE(true)}).finally(()=>{if(alive)J(true)});return()=>{alive=false}},[]);
E(()=>{if(ready&&!storageError)AsyncStorage.setItem(storageKey,JSON.stringify({favs,recent})).catch(()=>SE(true))},[favs,recent,ready,storageError]);
function removeFav(p){F(items=>items.filter(x=>!same(x,p)))}
function removeRecent(p){H(items=>items.filter(x=>!same(x,p)))}
async function toggleFav(p){
if(!ready||busy)return;X('');
let city=p.gps?p.publicCity:p;
if(!city){X('Não foi possível confirmar a cidade. Busque pelo nome para favoritar.');return;}
city=publicCity(city);
F(items=>items.some(x=>same(x,city))?items.filter(x=>!same(x,city)):[city,...items].slice(0,20));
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
try{const g=await get('https://geocoding-api.open-meteo.com/v1/search?count=20&language=pt&countryCode=BR&name='+encodeURIComponent(name));
const matches=(g.results||[]).filter(v=>norm(v.name)===norm(name)&&norm(v.admin1)===norm(admin1)&&Number.isFinite(v.latitude)&&Number.isFinite(v.longitude));
const distance=v=>Math.hypot(v.latitude-latitude,(v.longitude-longitude)*Math.cos(latitude*Math.PI/180));
matches.sort((a,b)=>distance(a)-distance(b));
if(matches.length&&distance(matches[0])<0.5)confirmed=publicCity(matches[0]);
}catch(e){}
}
await choose({id:'gps',name,admin1,latitude:Math.round(latitude*100)/100,longitude:Math.round(longitude*100)/100,gps:true,publicCity:confirmed});
}catch(e){X(e.message||'Não foi possível acessar sua localização.')}finally{B(false)}
}
E(()=>{if(loc||q.trim().length<2)return;let live=true,id=setTimeout(async()=>{try{let g=await get('https://geocoding-api.open-meteo.com/v1/search?count=5&language=pt&countryCode=BR&name='+encodeURIComponent(q.trim()));if(live){P(g.results||[]);X(g.results?.length?'':'Cidade não encontrada')}}catch(e){if(live)X(e.message)}},450);return()=>{live=false;clearTimeout(id)}},[q,loc]);
async function choose(p){L(p);Q(p.name);P([]);D([]);I(null);X('');B(true);try{let f=await get('https://api.open-meteo.com/v1/forecast?latitude='+p.latitude+'&longitude='+p.longitude+'&hourly=precipitation_probability,precipitation,relative_humidity_2m&current=temperature_2m&forecast_days=16&timezone=auto'),h=f.hourly,r=h.time.slice(1).map((e,i)=>({s:h.time[i],e,p:h.precipitation_probability[i+1],m:h.precipitation[i+1],u:h.relative_humidity_2m[i]})).filter(v=>v.e>f.current.time&&v.p!=null&&v.m!=null);if(!r.length)throw Error('Previsão indisponível');D(r);I(r[0]);if(!p.gps)H(items=>[p,...items.filter(x=>!same(x,p))].slice(0,6))}catch(e){X(e.message)}finally{B(false)}}
let days=[...new Set(data.map(v=>v.s.slice(0,10)))],hours=sel?data.filter(v=>v.s.slice(0,10)===sel.s.slice(0,10)):[],i=data.indexOf(sel),near=i<0?[]:data.slice(Math.max(0,i-3),i+4).filter(v=>Math.abs(Date.parse(v.s+'Z')-Date.parse(sel.s+'Z'))<=10800000),best=near.filter(v=>sel&&v.p<sel.p).sort((a,b)=>a.p-b.p||a.m-b.m)[0];
const favoriteCity=loc?.gps?loc.publicCity:loc,favorited=!!favoriteCity&&favs.some(p=>same(p,favoriteCity));
function reset(v=''){Q(v);L(null);P([]);D([]);I(null);X('')}
return <ScrollView style={{flex:1,backgroundColor:bg}} contentContainerStyle={{padding:17,paddingTop:35,paddingBottom:30}} keyboardShouldPersistTaps="handled"><View style={{...row,gap:10}}><View style={{...mid,width:48,height:48,borderRadius:13,backgroundColor:card,borderWidth:1,borderColor:'#40335E'}}><Symbol size={36}/></View><View style={{flex:1}}>{text('Vai Chover?',{fontSize:25,color:purple,fontWeight:'bold'})}{small('Planeje seu dia sem surpresas.')}</View></View><View style={box}>{small('LOCALIZAÇÃO')}<View style={{...row}}><TextInput value={q} editable={!busy} onChangeText={reset} accessibilityLabel="Buscar cidade" placeholder="Busque sua cidade" placeholderTextColor={gray} style={{flex:1,color:'white',fontSize:17,padding:10}}/>{loc&&sel&&ready&&!busy&&<T onPress={()=>toggleFav(loc)} accessibilityRole="button" accessibilityLabel={favorited?'Remover dos favoritos':'Adicionar aos favoritos'} accessibilityState={{selected:favorited}} style={{...mid,width:44,height:44,borderRadius:10,backgroundColor:favorited?'#503775':'transparent'}}>{text(favorited?'★':'☆',{fontSize:28,color:purple})}</T>}</View>{loc&&sel&&ready&&!busy&&text(favorited?'Cidade favorita':loc.gps&&!favoriteCity?'Busque a cidade pelo nome para salvá-la.':'Toque na estrela para favoritar',{fontSize:11,color:gray,paddingHorizontal:10,marginBottom:4})}{places.map(p=>button(p.name+' - '+(p.admin1||'Brasil'),()=>choose(p),false,p.id))}{loc&&!busy&&button('Atualizar · '+(loc.admin1||'Brasil'),()=>choose(loc))}{!loc&&!busy&&<><T accessibilityRole="button" onPress={useLocation} style={{...row,padding:10,gap:8,borderTopWidth:1,borderColor:'#40335E'}}><Symbol kind="pin" size={23} tint={cyan}/>{text('Usar minha localização',{color:cyan,fontWeight:'bold',fontSize:13})}</T>{text('Opcional. No navegador, envia sua posição ao BigDataCloud para identificar a cidade e uma posição aproximada ao Open-Meteo para a previsão. Não salva sua posição no histórico. Favoritos guardam apenas a cidade confirmada.',{fontSize:10,color:gray,lineHeight:15,paddingHorizontal:10})}</>}</View>{busy&&<ActivityIndicator color={purple} style={{margin:20}}/>}{!!err&&text(err,{color:'#FCD34D',marginTop:10})}{!sel&&!busy&&<Home onCity={reset} onPick={choose} favs={favs} recent={recent} removeFav={removeFav} removeRecent={removeRecent} busy={busy}/>} {sel&&<><View style={box}>{small('DATA DO COMPROMISSO')}<ScrollView horizontal>{days.map(d=>button(date(d),()=>I(data.find(v=>v.s.startsWith(d)&&hour(v.s)===hour(sel.s))||data.find(v=>v.s.startsWith(d))),sel.s.startsWith(d)))}</ScrollView>{small('HORÁRIO LOCAL')}<ScrollView horizontal>{hours.map(v=>button(hour(v.s),()=>I(v),v===sel))}</ScrollView></View><Ring p={sel.p}/><View style={mid}>{small(date(sel.s)+'/'+sel.s.slice(0,4)+' · '+hour(sel.s)+' – '+hour(sel.e))}{text((sel.p<30?'Baixa':sel.p<70?'Moderada':'Alta')+' probabilidade de chuva',{color:color(sel.p),fontWeight:'bold',marginTop:7})}</View><View style={{...row,gap:8}}>{[['PRECIPITAÇÃO',sel.m+' mm',purple],['UMIDADE',pct(sel.u),cyan]].map(([l,v,c])=><View key={l} style={{...box,flex:1}}>{small(l)}{text(v,{fontSize:23,color:c,fontWeight:'bold'})}</View>)}</View><View style={box}>{text('Monitoramento por horário',{fontWeight:'bold'})}<View style={{...row,marginTop:12}}>{near.map(v=><T key={v.s} onPress={()=>I(v)} accessibilityRole="button" style={{flex:1,...mid}}>{small(pct(v.p))}<View style={{margin:5}}>{Array.from({length:10},(_,j)=><View key={j} style={{width:18,height:5,margin:1,borderRadius:2,backgroundColor:10-j<=Math.ceil(v.p/10)?v===sel?j<5?purple:blue:'#6651A3':'#302745'}}/>)}</View>{text(hour(v.s),{fontSize:10,color:v===sel?purple:gray})}{small(date(v.s))}</T>)}</View></View><View style={box}>{text('Melhor horário próximo',{color:cyan,fontWeight:'bold'})}{best?button(date(best.s)+' · '+hour(best.s)+' · '+pct(best.p)+' de chance',()=>I(best)):small('Nenhum horário disponível nas três horas anteriores ou seguintes tem menor probabilidade.')}</View>{button('ALTERAR CONSULTA',()=>reset())}</>}{text('Open-Meteo · EPS Labs · v0.5.1',{color:gray,textAlign:'center',fontSize:11,marginTop:23})}{storageError&&text('Armazenamento indisponível. Favoritos e histórico podem não ser mantidos.',{color:'#FCD34D',fontSize:11,textAlign:'center',marginTop:8})}{text('Previsão horária sujeita a mudanças.',{color:gray,textAlign:'center',fontSize:11})}</ScrollView>}
