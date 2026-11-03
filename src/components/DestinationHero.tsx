'use client';
import {useEffect,useState} from 'react';
import {Banknote,BriefcaseBusiness,CalendarDays,MapPin,Sparkles,Users} from 'lucide-react';
import type {CityPhoto} from '@/lib/unsplash-city';
import {unsplashSourceLink} from '@/lib/unsplash-city';
type Props={city:string;region?:string;origin?:string;office?:string;remote:boolean;
 salary:number;adults:number;children:number;startDate:string};
const money=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
const formatDate=(iso:string)=>new Date(iso+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
export default function DestinationHero({city,region='',origin,office,remote,salary,adults,children,startDate}:Props){
 const [photo,setPhoto]=useState<CityPhoto|null>(null);
 const [imageLoaded,setImageLoaded]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();
  setPhoto(null);setImageLoaded(false);
  if(!city||city==='your new city')return()=>controller.abort();
  const params=new URLSearchParams({city,...(region?{region}:{})});
  void fetch('/api/city-photo?'+params.toString(),{signal:controller.signal})
   .then(r=>r.ok?r.json():null)
   .then((data:{photo?:CityPhoto}|null)=>{if(!controller.signal.aborted)setPhoto(data?.photo||null)})
   .catch(()=>{if(!controller.signal.aborted)setPhoto(null)});
  return()=>controller.abort();
 },[city,region]);
 const people=adults+children;
 return <section id="overview" className={'plan-hero plan-destination-hero'+(imageLoaded?' has-city-photo':'')}>
  {photo&&<img className="destination-hero-image" src={photo.url} alt="" aria-hidden="true"
   loading="eager" decoding="async" onLoad={()=>setImageLoaded(true)} onError={()=>setImageLoaded(false)}/>}
  <div className="destination-hero-overlay" aria-hidden="true"/>
  <div className="plan-hero-text destination-hero-content">
   <div className="hero-kicker"><Sparkles size={15}/> YOUR RELOCATION PLAYBOOK</div>
   <h1>Let’s get you settled<br/>in <span>{city}.</span></h1>
   <p className="destination-hero-summary">{origin?'Moving from '+origin+' · ':''}Your first day at work is {formatDate(startDate)}</p>
   <div className="destination-hero-details" aria-label="Your relocation plan details">
    <div className="destination-hero-detail office">
     {remote?<MapPin size={17}/>:<BriefcaseBusiness size={17}/>}
     <div><small>{remote?'Work arrangement':'Your workplace'}</small><strong title={remote?'Remote work':office||'Workplace not provided'}>{remote?'Remote work':office||'Workplace not provided'}</strong></div>
    </div>
    <div className="destination-hero-detail">
     <Banknote size={17}/>
     <div><small>Annual income · gross</small><strong>{money(salary)} / yr</strong></div>
    </div>
    <div className="destination-hero-detail">
     <Users size={17}/>
     <div><small>Making the move</small><strong>{people} {people===1?'person':'people'}</strong><span>{adults} adult{adults===1?'':'s'}{children>0?', '+children+' '+(children===1?'child':'children'):''}</span></div>
    </div>
    <div className="destination-hero-detail start-date">
     <CalendarDays size={17}/>
     <div><small>Work starts</small><strong>{formatDate(startDate)}</strong></div>
    </div>
   </div>
  </div>
  {photo&&imageLoaded&&<div className="destination-photo-credit">
   Photo by <a href={photo.photographerUrl} target="_blank" rel="noopener noreferrer">{photo.photographer}</a> on <a href={unsplashSourceLink} target="_blank" rel="noopener noreferrer">Unsplash</a>
  </div>}
 </section>;
}
