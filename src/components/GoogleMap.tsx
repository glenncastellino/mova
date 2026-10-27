'use client';
import {useEffect,useRef,useState} from 'react';
import type {Coord,Rental,Place} from '@/lib/types';
import {currency} from '@/lib/planning';
// Deliberately use a small provider adapter. The browser key must be HTTP-referrer restricted.
type GMap = {setCenter:(p:{lat:number;lng:number})=>void;setZoom:(z:number)=>void};
type GMarker={setMap:(map:null)=>void};
type GGlobal={maps:{Map:new(node:HTMLElement,opts:Record<string,unknown>)=>GMap;Marker:new(opts:Record<string,unknown>)=>GMarker;InfoWindow:new(opts:Record<string,unknown>)=>{open:(map:GMap,marker:GMarker)=>void}}};
declare global{interface Window{google?:GGlobal;__movaGooglePromise?:Promise<void>}}
function loadGoogle(key:string){if(window.google?.maps)return Promise.resolve();if(window.__movaGooglePromise)return window.__movaGooglePromise;window.__movaGooglePromise=new Promise<void>((resolve,reject)=>{const script=document.createElement('script');script.src=`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async`;script.async=true;script.onload=()=>window.google?.maps?resolve():reject(Error('Google Maps failed to initialize'));script.onerror=()=>reject(Error('Google Maps script failed'));document.head.appendChild(script)});return window.__movaGooglePromise}
export default function GoogleMap({apiKey,center,office,rentals,places,selected,onSelect}:{apiKey:string;center:Coord;office?:Coord;rentals:Rental[];places:Place[];selected?:string|null;onSelect:(id:string)=>void}){
 const node=useRef<HTMLDivElement>(null),map=useRef<GMap|null>(null),markers=useRef<GMarker[]>([]);const [error,setError]=useState('');const [ready,setReady]=useState(false);
 useEffect(()=>{let ok=true;loadGoogle(apiKey).then(()=>{if(ok&&node.current&&window.google){map.current=new window.google.maps.Map(node.current,{center:{lat:center.lat,lng:center.lon},zoom:12,mapTypeControl:false,streetViewControl:false,fullscreenControl:true});setReady(true)}}).catch(()=>ok&&setError('Unable to load Google Maps. Check Maps JavaScript API key, website restrictions and billing.'));return()=>{ok=false}},[apiKey]);
 useEffect(()=>{map.current?.setCenter({lat:center.lat,lng:center.lon})},[center.lat,center.lon]);
 useEffect(()=>{
  if(!ready||!map.current||!window.google)return;
  markers.current.forEach(m=>m.setMap(null));markers.current=[];
  const gm=window.google.maps,root=map.current;
  const make=(point:Coord,title:string,color:string,action?:()=>void)=>{
   const marker=new gm.Marker({position:{lat:point.lat,lng:point.lon},map:root,title,label:{text:title,color:'#ffffff',fontWeight:'bold',fontSize:'11px'},icon:{path:'M 0 -22 C -13 -22 -20 -10 -20 0 C -20 16 0 28 0 28 C 0 28 20 16 20 0 C 20 -10 13 -22 0 -22 Z',fillColor:color,fillOpacity:1,strokeColor:'#ffffff',strokeWeight:2,scale:.85,labelOrigin:{x:0,y:-1}}});
   if(action)(marker as unknown as {addListener:(type:string,fn:()=>void)=>void}).addListener('click',action);
   markers.current.push(marker);return marker;
  };
  if(office)make(office,'W','#113e3d');
  rentals.forEach(r=>make(r,`$${Math.round(r.price/100)/10}k`,r.id===selected?'#ec653d':'#182d3d',()=>onSelect(r.id)));
  places.forEach(p=>make(p,'•','#17a389',()=>{const m=make(p,p.name,'#17a389');new gm.InfoWindow({content:`<div style="font:600 13px sans-serif">${p.name.replace(/[<>&"']/g,'')}</div>`}).open(root,m)}));
  return ()=>{markers.current.forEach(m=>m.setMap(null));markers.current=[]};
 },[ready,office?.lat,office?.lon,rentals,places,selected,onSelect]);
 return <div className="live-map-shell"><div ref={node} className="live-map" aria-label="Interactive Google map" role="region"/>{error&&<div className="map-error">{error}</div>}{!ready&&!error&&<div className="map-loading">Loading Google Maps…</div>}<div className="map-credit">Google Maps · live map tiles · rental data from connected provider</div></div>;
}
