'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {MapPin,LoaderCircle,Search,X} from 'lucide-react';
import type {GeocodeResult} from '@/lib/types';
export default function LocationSearch({label,value,onChange,onSelect,kind='address',placeholder,selected}:{label:string;value:string;onChange:(v:string)=>void;onSelect:(v:GeocodeResult)=>void;kind?:'city'|'address';placeholder:string;selected?:GeocodeResult|null}){
 const comboboxId=useId(),listId=comboboxId+'-suggestions';
 const [items,setItems]=useState<GeocodeResult[]>([]),[loading,setLoading]=useState(false),[open,setOpen]=useState(false),[active,setActive]=useState(0),[err,setErr]=useState('');
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null),abort=useRef<AbortController|null>(null);
 useEffect(()=>{
  if(timer.current)clearTimeout(timer.current);abort.current?.abort();
  if(!open||value.trim().length<3||selected?.label===value){setItems([]);setLoading(false);return}
  timer.current=setTimeout(async()=>{
   const ctl=new AbortController();abort.current=ctl;setLoading(true);setErr('');
   try{const r=await fetch(`/api/autocomplete?q=${encodeURIComponent(value.trim())}&kind=${kind}`,{signal:ctl.signal});const d=await r.json();if(!r.ok)throw Error(d.error||'Autocomplete is unavailable');setItems(d.results||[]);setActive(0)}
   catch(e){if(!ctl.signal.aborted){setErr(e instanceof Error?e.message:'Search unavailable');setItems([])}}
   finally{if(!ctl.signal.aborted)setLoading(false)}
  },320);
  return ()=>{if(timer.current)clearTimeout(timer.current);abort.current?.abort()};
 },[value,kind,open,selected?.label]);
 const choose=async(p:GeocodeResult)=>{
  try{
   let result=p;
   if(p.placeId){
    setLoading(true);setErr('');
    const r=await fetch('/api/geocode?placeId='+encodeURIComponent(p.placeId),{cache:'no-store'});
    const data=await r.json() as {result?:GeocodeResult;error?:string};
    if(!r.ok||!data.result)throw Error(data.error||'Address details unavailable');
    result=data.result;
   }
   onChange(result.label);onSelect(result);setOpen(false);setItems([]);
  }catch(e){setErr(e instanceof Error?e.message:'Location selection failed. You can still type it manually.')}
  finally{setLoading(false)}
 };
 return <div className="location-field">
   <label htmlFor={comboboxId}>{label}</label>
   <div className="location-input"><MapPin size={19}/><input id={comboboxId} role="combobox" aria-autocomplete="list" aria-controls={listId} aria-expanded={open&&items.length>0} aria-activedescendant={open&&items[active]?listId+"-item-"+active:undefined} autoComplete="off" placeholder={placeholder} value={value} onChange={e=>{onChange(e.target.value);setOpen(true)}} onFocus={()=>{if(value.trim().length>=3&&selected?.label!==value)setOpen(true)}} onKeyDown={e=>{if(e.key==='ArrowDown'){e.preventDefault();setActive(i=>Math.min(items.length-1,i+1))}if(e.key==='ArrowUp'){e.preventDefault();setActive(i=>Math.max(0,i-1))}if(e.key==='Enter'&&items[active]){e.preventDefault();void choose(items[active])}if(e.key==='Escape')setOpen(false)}} aria-label={label}/>{loading?<LoaderCircle className="spin" size={17}/>:value?<button type="button" className="clear" aria-label="Clear location" onClick={()=>{onChange('');setOpen(false);setItems([])}}><X size={15}/></button>:<Search size={16}/>}</div>
   {open&&(loading||items.length>0||err)&&<div id={listId} className="search-popover" role="listbox">
     {loading&&<div className="suggest-muted">Searching real locations…</div>}
     {items.map((p,i)=><button id={listId+"-item-"+i} type="button" role="option" aria-selected={active===i} key={`${p.label}-${i}`} className={`suggestion ${active===i?'active':''}`} onMouseDown={e=>e.preventDefault()} onClick={()=>void choose(p)}><MapPin size={16}/><span>{p.label}</span></button>)}
     {err&&<div className="suggest-muted" role="alert">{err} · You can still enter the full address manually.</div>}
     {!loading&&items.length>0&&<div className="suggest-credit">Location suggestions from connected Google / Geoapify / OpenStreetMap provider</div>}
   </div>}
 </div>;
}
