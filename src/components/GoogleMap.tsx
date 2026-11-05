'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {Coord,Rental,Place} from '@/lib/types';
import type {RealtyBuilding} from '@/lib/realtyapi';
import {currency} from '@/lib/planning';
import {providerHandoff} from '@/lib/rental-shortlist';
import {markerArt,type MovaPinLook} from '@/lib/map-pin-art';
import type {SpatialPoi} from '@/lib/spatial-accessibility';
import {SPATIAL_CATEGORIES} from '@/lib/spatial-accessibility';

type LatLng={lat:number;lng:number};
type GMap={
 setCenter:(p:LatLng)=>void;panTo:(p:LatLng)=>void;setZoom:(z:number)=>void;
 fitBounds:(b:{north:number;south:number;east:number;west:number},padding?:number)=>void;
};
type GMarker={setMap:(map:null)=>void;addListener:(type:string,handler:()=>void)=>void;setIcon:(icon:Record<string,unknown>)=>void;setZIndex?:(z:number)=>void};
type GInfoWindow={open:(map:GMap,marker:GMarker)=>void;close:()=>void};
type GGlobal={maps:{
 Map:new(node:HTMLElement,opts:Record<string,unknown>)=>GMap;
 Marker:new(opts:Record<string,unknown>)=>GMarker;
 InfoWindow:new(opts:{content:HTMLElement;maxWidth?:number})=>GInfoWindow;
 Size:new(width:number,height:number)=>unknown;
 Point:new(x:number,y:number)=>unknown;
 event?:{trigger:(target:GMap,event:string)=>void};
 importLibrary?:(name:string)=>Promise<unknown>;
}};
declare global{interface Window{
 google?:GGlobal;__movaGooglePromise?:Promise<void>;
 __movaGoogleReady?:()=>void;
}}
/** Share one load between map instances, clear failures so a resumed tab can retry. */
function loadGoogle(key:string):Promise<void>{
 if(typeof window==='undefined')return Promise.reject(new Error('Google Maps requires a browser'));
 if(window.google?.maps?.Map)return Promise.resolve();
 if(window.__movaGooglePromise)return window.__movaGooglePromise;
 window.__movaGooglePromise=new Promise<void>((resolve,reject)=>{
  let done=false;
  const script=document.createElement('script');
  script.dataset.movaGoogle='true';
  const finish=(error?:Error)=>{
   if(done)return;done=true;window.clearTimeout(timeout);
   delete window.__movaGoogleReady;
   if(error){script.remove();reject(error)}else resolve();
  };
  window.__movaGoogleReady=()=>{
   const g=window.google?.maps;
   if(g?.Map){finish();return}
   if(g?.importLibrary){void g.importLibrary('maps').then(()=>finish()).catch(()=>finish(new Error('Google Maps library unavailable')));return}
   finish(new Error('Google Maps initialization incomplete'));
  };
  script.src='https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(key)+
   '&v=weekly&loading=async&callback=__movaGoogleReady';
  script.async=true;script.defer=true;
  script.onerror=()=>finish(new Error('Google Maps script could not load'));
  script.onload=()=>{
   // A previously loaded Google script may not invoke this script's callback.
   if(window.google?.maps?.Map)finish();
  };
  const timeout=window.setTimeout(()=>finish(new Error('Google Maps timed out')),18000);
  document.head.appendChild(script);
 }).catch(e=>{window.__movaGooglePromise=undefined;throw e});
 return window.__movaGooglePromise;
}
const pin=(point:Coord):LatLng=>({lat:point.lat,lng:point.lon});
function makeInfo(title:string,details:string,link?:string,save?:{saved:boolean;onClick:()=>void}):HTMLElement{
 const el=document.createElement('div');el.className='mova-google-popup mova-map-popup';
 const heading=document.createElement('strong');heading.textContent=title;el.appendChild(heading);
 const body=document.createElement('p');body.textContent=details;el.appendChild(body);
 const actions=document.createElement('div');actions.className='mova-map-popup-actions';
 if(link){
  const anchor=document.createElement('a');anchor.href=link;anchor.rel='noopener noreferrer';
  anchor.target='_blank';anchor.textContent=link.startsWith('https://www.google.com/search?')?'Find Apartments.com listing ↗':link.includes('apartments.com')?'Open listing ↗':'Google Maps ↗';
  actions.appendChild(anchor);
 }
 if(save){
  const button=document.createElement('button');button.type='button';
  button.textContent=save.saved?'♥ Saved':'♡ Shortlist';
  button.setAttribute('aria-label',(save.saved?'Remove from shortlist: ':'Shortlist ')+title);
  button.addEventListener('click',save.onClick);actions.appendChild(button);
 }
 el.appendChild(actions);return el;
}
function placeLink(p:Place):string{
 const u=new URL('https://www.google.com/maps/search/');
 u.searchParams.set('api','1');u.searchParams.set('query',p.name+' '+(p.address||''));
 if(/^[A-Za-z0-9_-]{8,180}$/.test(p.id))u.searchParams.set('query_place_id',p.id);
 return u.toString();
}
const style=[
 {featureType:'poi',elementType:'labels',stylers:[{visibility:'off'}]},
 {featureType:'transit.station',elementType:'labels',stylers:[{visibility:'off'}]},
 {featureType:'landscape',elementType:'geometry',stylers:[{color:'#f4f7f1'}]},
 {featureType:'road',elementType:'geometry',stylers:[{color:'#ffffff'}]},
 {featureType:'road',elementType:'labels.text.fill',stylers:[{color:'#687d72'}]},
 {featureType:'water',elementType:'geometry',stylers:[{color:'#cfe5e6'}]},
 {featureType:'administrative',elementType:'geometry.stroke',stylers:[{color:'#d7e1d8'}]}
];
export default function GoogleMap({apiKey,center,office,rentals,buildings=[],places,spatialPois=[],selected,onSelect,
 rentalMode=false,shortlistedIds=[],onShortlist}:{
 apiKey:string;center:Coord;office?:Coord;rentals:Rental[];buildings?:RealtyBuilding[];places:Place[];spatialPois?:SpatialPoi[];
 selected?:string|null;onSelect:(id:string)=>void;
 rentalMode?:boolean;shortlistedIds?:string[];onShortlist?:(id:string)=>void;
}){
 const node=useRef<HTMLDivElement>(null),map=useRef<GMap|null>(null);
 const markers=useRef<GMarker[]>([]),infos=useRef<GInfoWindow[]>([]);
 const markerBadges=useRef(new Map<string,{marker:GMarker;look:MovaPinLook}>());
 const [error,setError]=useState(''),[ready,setReady]=useState(false),[attempt,setAttempt]=useState(0);
 const mapKey=useMemo(()=>[
  center.lat.toFixed(4),center.lon.toFixed(4),office?.lat.toFixed(4),office?.lon.toFixed(4),
  rentals.map(x=>x.id+':'+x.lat.toFixed(4)+','+x.lon.toFixed(4)).join(','),
  buildings.map(x=>x.id+':'+x.lat.toFixed(4)+','+x.lon.toFixed(4)).join(',')
 ].join('|'),[center.lat,center.lon,office?.lat,office?.lon,rentals,buildings]);
 // Try again when returning to a tab that failed to initialize. Never reload if ready.
 useEffect(()=>{
  if(ready)return;
  const resume=()=>{if(document.visibilityState==='visible'&&error)setAttempt(v=>v+1)};
  document.addEventListener('visibilitychange',resume);
  window.addEventListener('pageshow',resume);
  window.addEventListener('focus',resume);
  return()=>{
   document.removeEventListener('visibilitychange',resume);
   window.removeEventListener('pageshow',resume);
   window.removeEventListener('focus',resume);
  };
 },[ready,error]);
 useEffect(()=>{
  let mounted=true;
  setReady(false);setError('');
  if(!apiKey){setError('Google Maps is not configured.');return}
  loadGoogle(apiKey).then(()=>{
   if(!mounted||!node.current||!window.google?.maps?.Map)return;
   try{
    const mapId=process.env.NEXT_PUBLIC_GOOGLE_MAP_ID;
    map.current=new window.google.maps.Map(node.current,{
     center:pin(center),zoom:12,zoomControl:true,streetViewControl:false,mapTypeControl:false,
     fullscreenControl:true,scaleControl:true,clickableIcons:!rentalMode,
     gestureHandling:rentalMode?'greedy':'cooperative',draggable:true,
     ...(rentalMode||!mapId?{styles:style}:{mapId})
    });
    setError('');setReady(true);
   }catch{setReady(false);setError('Could not initialize Google Maps. Tap retry to load it again.')}
  }).catch(()=>{if(mounted){setReady(false);setError('Map did not load. Try again, or return to this tab.')}});
  return()=>{mounted=false;markers.current.forEach(m=>m.setMap(null));markers.current=[];markerBadges.current.clear();
   infos.current.forEach(i=>i.close());infos.current=[];map.current=null};
 // Recreate only for a retry or a changed browser key, not for changing map data.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[apiKey,attempt,rentalMode]);
 // Maps can initialize before a resumed or switched tab is fully visible.
 // An observer nudges Google when the containing element regains nonzero size.
 useEffect(()=>{
  if(!ready||!node.current||!map.current)return;
  const refresh=()=>{if(!map.current||!node.current)return;
   if(node.current.clientWidth>0&&node.current.clientHeight>0){
    window.google?.maps?.event?.trigger(map.current,'resize');
   }
  };
  const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(refresh):null;
  observer?.observe(node.current);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pageshow',refresh);
  window.addEventListener('focus',refresh);
  requestAnimationFrame(refresh);
  return()=>{observer?.disconnect();document.removeEventListener('visibilitychange',refresh);
   window.removeEventListener('pageshow',refresh);window.removeEventListener('focus',refresh)};
 },[ready]);
 // Fit when the collection truly changes. Never override manual pans on routine re-renders.
 useEffect(()=>{
  const g=map.current;if(!ready||!g)return;
  const homes=[...rentals,...buildings].filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon));
  const pts:Coord[]=[...homes];
  if(office)pts.push(office);
  if(!homes.length)pts.unshift(center);
  if(pts.length===0){g.panTo(pin(center));g.setZoom(12);return}
  if(pts.length===1){g.panTo(pin(pts[0]));g.setZoom(12);return}
  const lat=pts.map(p=>p.lat),lon=pts.map(p=>p.lon);
  const bounds={north:Math.max(...lat),south:Math.min(...lat),east:Math.max(...lon),west:Math.min(...lon)};
  if(bounds.north-bounds.south<.004&&bounds.east-bounds.west<.004){
   g.panTo(pin(pts[0]));g.setZoom(13);
  }else g.fitBounds(bounds,48);
 // mapKey expresses actual location changes rather than unrelated React renders.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[ready,mapKey]);
 useEffect(()=>{
  if(!ready||!selected)return;
  const home=rentals.find(r=>r.id===selected)||buildings.find(b=>b.id===selected);
  if(home)map.current?.panTo(pin(home));
 // Location changes are captured by mapKey, so unrelated rerenders do not recenter a user-panned map.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[ready,selected,mapKey]);
 useEffect(()=>{
  if(!ready||!map.current||!window.google?.maps?.Marker)return;
  markers.current.forEach(m=>m.setMap(null));markers.current=[];markerBadges.current.clear();
  infos.current.forEach(i=>i.close());infos.current=[];
  const gm=window.google.maps,root=map.current;
  const iconFor=(look:MovaPinLook)=>{const art=markerArt(look);
   return {url:art.url,scaledSize:new gm.Size(art.width,art.height),
    anchor:new gm.Point(art.width/2,art.height-1)};
  };
  const add=(point:Coord,label:string,title:string,color:string,onClick?:()=>void,detail?:string,link?:string,
   save?:{saved:boolean;onClick:()=>void},visual?:{kind:'work'|'home'|'place';id?:string;saved?:boolean})=>{
   const look:MovaPinLook={kind:visual?.kind||'place',label,saved:visual?.saved||false,
    selected:visual?.id===selected,color};
   const marker=new gm.Marker({
    position:pin(point),map:root,title,
    optimized:true,zIndex:visual?.kind==='work'?1000:visual?.id===selected?900:undefined,
    icon:iconFor(look)
   });
   if(visual?.id)markerBadges.current.set(visual.id,{marker,look});
   if(onClick||detail){
    const info=new gm.InfoWindow({content:makeInfo(title,detail||'',link,save),maxWidth:310});
    infos.current.push(info);
    marker.addListener('click',()=>{
     onClick?.();infos.current.forEach(i=>i.close());info.open(root,marker);
    });
   }
   markers.current.push(marker);
  };
  if(office)add(office,'WORK','Workplace','#183e35',undefined,'Your saved workplace',undefined,undefined,{kind:'work'});
  for(const [i,r] of rentals.entries()){
   const saved=shortlistedIds.includes(r.id),focused=r.id===selected;
   const label='
   add(r,label,r.propertyName||r.address,focused?'#173f37':saved?'#dd8e39':'#267c5b',
    ()=>onSelect(r.id),currency(r.price)+'/month · '+r.address,providerHandoff(r.propertyName||r.address,r.address,r.url).url,
    rentalMode&&onShortlist?{saved,onClick:()=>onShortlist(r.id)}:undefined,
    {kind:'home',id:r.id,saved});
  }
  for(const [i,b] of buildings.entries()){
   const saved=shortlistedIds.includes(b.id),focused=b.id===selected;
   const link=providerHandoff(b.name,b.address,b.url).url;
   add(b,rentalMode?String(i+1+rentals.length).padStart(2,'0'):'APT',b.name,
    focused?'#173f37':saved?'#dd8e39':'#28795c',
    ()=>onSelect(b.id),
    'Apartment community · '+b.rentRange+' · '+b.bedRange,link,
    rentalMode&&onShortlist?{saved,onClick:()=>onShortlist(b.id)}:undefined,
    {kind:'home',id:b.id,saved});
  }
  if(!rentalMode){
   // All cafés, groceries and other POI markers are intentionally limited to Nearby.
   for(const p of spatialPois.slice(0,110)){
    const info=SPATIAL_CATEGORIES[p.kind];
    add(p,(p.name||info.label).slice(0,1).toUpperCase(),p.name||info.label,info.color,undefined,info.label+' · nearby point of interest',
     'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent((p.name||info.label)+' '+p.lat+','+p.lon));
   }
   for(const p of places)add(p,p.name.slice(0,1).toUpperCase(),p.name,'#229b86',undefined,p.address||'Google Maps nearby place',placeLink(p));
  }
  return()=>{markers.current.forEach(m=>m.setMap(null));markers.current=[];markerBadges.current.clear();
   infos.current.forEach(i=>i.close());infos.current=[]};
 // Update selection styling in place. Never rebuild an open InfoWindow when a pin is clicked.
 useEffect(()=>{
  if(!ready||!window.google?.maps?.Size)return;
  const gm=window.google.maps;
  for(const [id,{marker,look}] of markerBadges.current){
   const art=markerArt({...look,selected:id===selected});
   marker.setIcon({url:art.url,scaledSize:new gm.Size(art.width,art.height),
    anchor:new gm.Point(art.width/2,art.height-1)});
   marker.setZIndex?.(id===selected?900:look.saved?500:100);
  }
 },[ready,selected]);
 // A marker click updates selectedId. Rebuilding markers for that state update would
 // immediately close the just-opened InfoWindow, making listing/shortlist buttons unusable.
 // Selection still pans the existing map in its own effect; marker colors refresh with data/shortlist.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[ready,mapKey,rentals,buildings,places,spatialPois,onSelect,rentalMode,shortlistedIds,onShortlist,office]);
 return <div className={'live-map-shell google-map-shell'+(rentalMode?' mova-rentals-map-shell':'')}>
  <div ref={node} className="live-map" role="region"
   aria-label={rentalMode?'Interactive map of recommended apartments and workplace':'Interactive Google Maps view of nearby places'}/>
  {error&&<div className="map-error" role="alert"><p>{error}</p>
   <button type="button" className="mova-map-retry" onClick={()=>{setError('');setAttempt(v=>v+1)}}>Retry map</button>
  </div>}
  {!ready&&!error&&<div className="map-loading">Loading your map…</div>}
  <div className="map-credit">{rentalMode?'Workplace and apartment suggestions · Drag to move, scroll or pinch to zoom':'Google Maps · Nearby places'}</div>
 </div>;
}
+Math.round(r.price).toLocaleString('en-US');
   add(r,saved?'♥':label,r.propertyName||r.address,focused?'#173f37':saved?'#dd8e39':'#267c5b',
    ()=>onSelect(r.id),currency(r.price)+'/month · '+r.address,providerHandoff(r.propertyName||r.address,r.address,r.url).url,
    rentalMode&&onShortlist?{saved,onClick:()=>onShortlist(r.id)}:undefined);
  }
  for(const [i,b] of buildings.entries()){
   const saved=shortlistedIds.includes(b.id),focused=b.id===selected;
   const link=providerHandoff(b.name,b.address,b.url).url;
   add(b,rentalMode?(saved?'♥':String(i+1+rentals.length)):'B',b.name,
    focused?'#173f37':saved?'#dd8e39':'#28795c',
    ()=>onSelect(b.id),
    'Apartment community · '+b.rentRange+' · '+b.bedRange,link,
    rentalMode&&onShortlist?{saved,onClick:()=>onShortlist(b.id)}:undefined);
  }
  if(!rentalMode){
   // All cafés, groceries and other POI markers are intentionally limited to Nearby.
   for(const p of spatialPois.slice(0,110)){
    const info=SPATIAL_CATEGORIES[p.kind];
    add(p,'•',p.name||info.label,info.color,undefined,info.label+' · nearby point of interest',
     'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent((p.name||info.label)+' '+p.lat+','+p.lon));
   }
   for(const p of places)add(p,'•',p.name,'#229b86',undefined,p.address||'Google Maps nearby place',placeLink(p));
  }
  return()=>{markers.current.forEach(m=>m.setMap(null));markers.current=[];
   infos.current.forEach(i=>i.close());infos.current=[]};
 // A marker click updates selectedId. Rebuilding markers for that state update would
 // immediately close the just-opened InfoWindow, making listing/shortlist buttons unusable.
 // Selection still pans the existing map in its own effect; marker colors refresh with data/shortlist.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[ready,mapKey,rentals,buildings,places,spatialPois,onSelect,rentalMode,shortlistedIds,onShortlist,office]);
 return <div className={'live-map-shell google-map-shell'+(rentalMode?' mova-rentals-map-shell':'')}>
  <div ref={node} className="live-map" role="region"
   aria-label={rentalMode?'Interactive map of recommended apartments and workplace':'Interactive Google Maps view of nearby places'}/>
  {error&&<div className="map-error" role="alert"><p>{error}</p>
   <button type="button" className="mova-map-retry" onClick={()=>{setError('');setAttempt(v=>v+1)}}>Retry map</button>
  </div>}
  {!ready&&!error&&<div className="map-loading">Loading your map…</div>}
  <div className="map-credit">{rentalMode?'Workplace and apartment suggestions · Drag to move, scroll or pinch to zoom':'Google Maps · Nearby places'}</div>
 </div>;
}
