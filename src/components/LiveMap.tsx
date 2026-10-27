"use client";
import {useEffect,useRef,useState} from "react";
import type {Coord,Place,Rental} from "@/lib/types";
import {currency} from "@/lib/planning";

type Props={center:Coord;office?:Coord;rentals:Rental[];places:Place[];selected?:string;onSelect:(id:string)=>void};
export default function LiveMap({center,office,rentals,places,selected,onSelect}:Props){
  const root=useRef<HTMLDivElement|null>(null);
  const map=useRef<import("maplibre-gl").Map|null>(null);
  const markers=useRef<Array<import("maplibre-gl").Marker>>([]);
  const [error,setError]=useState<string|null>(null);
  const [ready,setReady]=useState(false);
  useEffect(()=>{
    if(!root.current||map.current)return;
    let cancelled=false;
    import("maplibre-gl").then(ml=>{
      if(cancelled||!root.current)return;
      try{
        const m=new ml.Map({container:root.current,style:"https://tiles.openfreemap.org/styles/liberty",center:[center.lon,center.lat],zoom:11.3,attributionControl:true});
        m.addControl(new ml.NavigationControl({showCompass:false}),"top-right");
        m.on("load",()=>setReady(true));m.on("error",(e)=>{const msg=e.error?.message||"";if(/fetch|network|failed/i.test(msg))setError("Map tiles could not load. Check your connection.")});
        map.current=m;
      }catch{setError("Map renderer could not initialize.")}
    }).catch(()=>setError("Map library could not load."));
    return ()=>{cancelled=true;markers.current.forEach(m=>m.remove());markers.current=[];map.current?.remove();map.current=null};
  // Intentionally initialize a single map instance.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);
  useEffect(()=>{map.current?.flyTo({center:[center.lon,center.lat],zoom:12,essential:true})},[center.lat,center.lon]);
  useEffect(()=>{
    if(!map.current||!ready)return;
    let alive=true;
    import("maplibre-gl").then(ml=>{
      if(!alive||!map.current)return;
      markers.current.forEach(m=>m.remove());markers.current=[];
      function put(point:Coord,label:string,variant:"office"|"rent"|"selected"|"poi",click?:()=>void){
        const el=document.createElement("button");el.type="button";el.className=`map-pin map-pin-${variant}`;el.textContent=label;el.setAttribute("aria-label",variant==="office"?"Workplace":label);
        if(click)el.onclick=click;
        const marker=new ml.Marker({element:el,anchor:"bottom"}).setLngLat([point.lon,point.lat]).addTo(map.current!);
        markers.current.push(marker);
      }
      if(office)put(office,"⌂","office");
      rentals.forEach(r=>put(r,currency(r.price),r.id===selected?"selected":"rent",()=>onSelect(r.id)));
      places.forEach(p=>put(p,"•","poi",()=>{const n=map.current;n?.flyTo({center:[p.lon,p.lat],zoom:14});new ml.Popup({offset:15}).setLngLat([p.lon,p.lat]).setText(p.name).addTo(n!)}));
    }).catch(()=>setError("Map markers could not load."));
    return ()=>{alive=false};
  },[office?.lat,office?.lon,rentals,places,ready,selected,onSelect]);
  return <div className="live-map-shell"><div ref={root} className="live-map" role="region" aria-label="Interactive live OpenStreetMap map"/>
    {!ready&&!error&&<div className="map-loading">Loading live map…</div>}
    {error&&<div className="map-error">{error} <a href={`https://www.openstreetmap.org/#map=12/${center.lat}/${center.lon}`} target="_blank" rel="noreferrer">Open in OpenStreetMap ↗</a></div>}
    <div className="map-credit">Map data © OpenStreetMap contributors · OpenFreeMap</div>
  </div>;
}
