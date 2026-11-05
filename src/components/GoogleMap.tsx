'use client';
import {useEffect,useRef,useState} from 'react';
import type {Coord,Rental,Place} from '@/lib/types';
import type {RealtyBuilding} from '@/lib/realtyapi';
import {currency} from '@/lib/planning';
import type {SpatialPoi} from '@/lib/spatial-accessibility';
import {SPATIAL_CATEGORIES} from '@/lib/spatial-accessibility';

type LatLng={lat:number;lng:number};
type GMap={setCenter:(p:LatLng)=>void;panTo:(p:LatLng)=>void;setZoom:(z:number)=>void;fitBounds:(b:{north:number;south:number;east:number;west:number},padding?:number)=>void};
type GMarker={setMap:(map:null)=>void;addListener:(type:string,handler:()=>void)=>void};
type GInfoWindow={open:(map:GMap,marker:GMarker)=>void;close:()=>void};
type GGlobal={maps:{
 Map:new(node:HTMLElement,opts:Record<string,unknown>)=>GMap;
 Marker:new(opts:Record<string,unknown>)=>GMarker;
 InfoWindow:new(opts:{content:HTMLElement;maxWidth?:number})=>GInfoWindow;
}};
declare global{interface Window{google?:GGlobal;__movaGooglePromise?:Promise<void>}}
function loadGoogle(key:string){
 if(window.google?.maps)return Promise.resolve();
 if(window.__movaGooglePromise)return window.__movaGooglePromise;
 window.__movaGooglePromise=new Promise<void>((resolve,reject)=>{
  const script=document.createElement('script');
  script.src='https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(key)+'&v=weekly&loading=async';
  script.async=true;script.defer=true;
  script.onload=()=>window.google?.maps?resolve():reject(new Error('Google Maps initialization failed'));
  script.onerror=()=>reject(new Error('Google Maps script could not load'));
  document.head.appendChild(script);
 }).catch(err=>{window.__movaGooglePromise=undefined;throw err});
 return window.__movaGooglePromise;
}
const pin=(point:Coord):LatLng=>({lat:point.lat,lng:point.lon});
function makeInfo(title:string,details:string,link?:string):HTMLElement{
 const element=document.createElement('div');element.className='mova-google-popup';
 const heading=document.createElement('strong');heading.textContent=title;element.appendChild(heading);
 const body=document.createElement('p');body.textContent=details;element.appendChild(body);
 if(link){const anchor=document.createElement('a');anchor.href=link;anchor.rel='noopener noreferrer';anchor.target='_blank';anchor.textContent='Open on Google Maps ↗';element.appendChild(anchor)}
 return element;
}
function placeLink(p:Place):string{
 const u=new URL('https://www.google.com/maps/search/');
 u.searchParams.set('api','1');u.searchParams.set('query',p.name+' '+(p.address||''));
 if(/^[A-Za-z0-9_-]{8,180}$/.test(p.id))u.searchParams.set('query_place_id',p.id);
 return u.toString();
}
export default function GoogleMap({apiKey,center,office,rentals,buildings=[],places,spatialPois=[],selected,onSelect}:{
 apiKey:string;center:Coord;office?:Coord;rentals:Rental[];buildings?:RealtyBuilding[];places:Place[];spatialPois?:SpatialPoi[];
 selected?:string|null;onSelect:(id:string)=>void
}){
 const node=useRef<HTMLDivElement>(null),map=useRef<GMap|null>(null);
 const markers=useRef<GMarker[]>([]),infos=useRef<GInfoWindow[]>([]);
 const [error,setError]=useState(''),[ready,setReady]=useState(false);
 useEffect(()=>{
  let mounted=true;
  loadGoogle(apiKey).then(()=>{
   if(!mounted||!node.current||!window.google)return;
   map.current=new window.google.maps.Map(node.current,{
    center:pin(center),zoom:11,zoomControl:true,streetViewControl:false,mapTypeControl:false,
    fullscreenControl:true,gestureHandling:'cooperative',clickableIcons:true,
    ...(process.env.NEXT_PUBLIC_GOOGLE_MAP_ID?{mapId:process.env.NEXT_PUBLIC_GOOGLE_MAP_ID}:{})
   });
   setError('');setReady(true);
  }).catch(()=>mounted&&setError('Google Maps could not load. Verify the browser key, allowed domain, enabled Maps JavaScript API and billing.'));
  return()=>{mounted=false;markers.current.forEach(m=>m.setMap(null));markers.current=[];infos.current.forEach(i=>i.close());infos.current=[];map.current=null};
 // Initialize once per browser credential. Parent changes update the viewport separately.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[apiKey]);
 // Fit the returned homes + saved workplace instead of forcing zoom 12 / 10.
 // Without results, show the destination city and workplace together.
 useEffect(()=>{
  const g=map.current;if(!ready||!g)return;
  const homes=[...rentals,...buildings].filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon));
  const pts:Coord[]=[...homes];
  if(office)pts.push(office);
  if(!homes.length)pts.unshift(center);
  if(pts.length===0){g.panTo(pin(center));g.setZoom(12);return}
  if(pts.length===1){g.panTo(pin(pts[0]));g.setZoom(12);return}
  const lat=pts.map(p=>p.lat),lon=pts.map(p=>p.lon);
  const bounds={north:Math.max(...lat),south:Math.min(...lat),
    east:Math.max(...lon),west:Math.min(...lon)};
  if(bounds.north-bounds.south<.004&&bounds.east-bounds.west<.004){
   g.panTo(pin(pts[0]));g.setZoom(13);
  }else g.fitBounds(bounds,48);
 },[ready,center.lat,center.lon,office?.lat,office?.lon,rentals,buildings]);
 useEffect(()=>{
  if(!ready||!selected)return;
  const home=rentals.find(r=>r.id===selected);
  if(home)map.current?.panTo(pin(home));
 },[ready,selected,rentals]);
 useEffect(()=>{
  if(!ready||!map.current||!window.google)return;
  markers.current.forEach(m=>m.setMap(null));markers.current=[];
  infos.current.forEach(i=>i.close());infos.current=[];
  const gm=window.google.maps,root=map.current;
  const add=(point:Coord,label:string,title:string,color:string,onClick?:()=>void,detail?:string,link?:string)=>{
   const marker=new gm.Marker({
    position:pin(point),map:root,title,
    label:{text:label,color:'#fff',fontSize:'11px',fontWeight:'700'},
    icon:{path:'M 0 -22 C -13 -22 -20 -10 -20 0 C -20 16 0 28 0 28 C 0 28 20 16 20 0 C 20 -10 13 -22 0 -22 Z',
     fillColor:color,fillOpacity:1,strokeColor:'#fff',strokeWeight:2,scale:0.88,labelOrigin:{x:0,y:-1}}
   });
   if(onClick||detail){
    const info=new gm.InfoWindow({content:makeInfo(title,detail||'',link),maxWidth:265});infos.current.push(info);
    marker.addListener('click',()=>{onClick?.();infos.current.forEach(i=>i.close());info.open(root,marker)});
   }
   markers.current.push(marker);
  };
  if(office)add(office,'W','Workplace','#113d38',undefined,'Work location from your saved plan');
  for(const r of rentals){
   const amount=r.price>=1000?'$'+(r.price/1000).toFixed(1)+'k':'$'+Math.round(r.price);
   add(r,amount,r.address,r.id===selected?'#e46f3f':'#1d292d',()=>onSelect(r.id),
    currency(r.price)+'/month · '+r.source+' · availability must be confirmed');
  }
  for(const b of buildings){
   // These are provider-reported BUILDINGS, not verified individual rental units.
   const link='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(b.name+' '+b.address);
   add(b,'B',b.name,'#3869a6',undefined,
     'Apartment community · '+b.rentRange+' advertised building range, NOT an exact unit quote · '+b.bedRange,link);
  }
  // User-selected place categories use distinct pin colors, capped for map responsiveness.
  for(const p of spatialPois.slice(0,110)){
   const info=SPATIAL_CATEGORIES[p.kind];
   add(p,'•',p.name||info.label,info.color,undefined,
     info.label+' · '+(p.source||'Mapped geographic source')+' · proximity is straight-line',
     'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent((p.name||info.label)+' '+p.lat+','+p.lon));
  }
  for(const p of places){
   add(p,'•',p.name,'#229b86',undefined,p.address||'Google Maps nearby place',placeLink(p));
  }
  return()=>{markers.current.forEach(m=>m.setMap(null));markers.current=[];infos.current.forEach(i=>i.close());infos.current=[]};
 },[ready,office?.lat,office?.lon,rentals,buildings,places,spatialPois,selected,onSelect]);
 return <div className="live-map-shell google-map-shell">
  <div ref={node} className="live-map" role="region" aria-label="Interactive Google Maps view of rental and nearby locations"/>
  {error&&<div className="map-error" role="alert">{error}</div>}
  {!ready&&!error&&<div className="map-loading">Loading Google Maps…</div>}
  <div className="map-credit">Google Maps · dark pins are priced homes; blue B pins are rental leads; colored dots are mapped amenities · © OpenStreetMap contributors where applicable</div>
 </div>;
}
