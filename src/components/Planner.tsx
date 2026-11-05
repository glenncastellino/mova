'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ArrowRight,ArrowUpRight,Banknote,BriefcaseBusiness,Heart,CalendarClock,CalendarDays,CarFront,Check,ChevronDown,ChevronRight,Clock3,Coffee,Compass,ExternalLink,House,Hotel,Info,LoaderCircle,MapPin,Menu,Minus,Maximize2,Minimize2,Navigation,Plus,RefreshCw,Search,ShieldAlert,ShoppingBasket,Sparkles,Store,TrainFront,Truck,Users,Wallet,X} from 'lucide-react';
import type {Coord,GeocodeResult,Place,Rental,TravelMode} from '@/lib/types';
import {addDays,currency,haversine,shortDate} from '@/lib/planning';
import {housingGuidance,leaseModel,relocationCosts,recommendArrival,compareEarlyKeys,bedroomsSuggested,type Household,groupSize} from '@/lib/relocation';
import {canCommute,effectiveWorkMode,workLocation,type WorkMode} from '@/lib/work';
import LocationSearch from './LocationSearch';
import GoogleMap from './GoogleMap';
import FlightPlanner from './FlightPlanner';
import MovingPlanner,{type MoveLoad,type MoveService} from './MovingPlanner';
import {approximateSeparationKm,movaPlanningAllowance} from '@/lib/moving-guidance';
import RentalPreferences from './RentalPreferences';
import {bedroomIsMatch,bedroomLabel,minBedrooms,suggestedBedroomChoice,type BedroomChoice} from '@/lib/bedrooms';
import {normalizePreferences,type RankedPreference} from '@/lib/rental-preferences';
type UnmappedRental={id:string;address:string;price:number|null;bedrooms:number|null;url?:string};
type RentalDiagnostics={providerCount:number;matched:number;unmapped:number;excludedForSale:number;excludedTooFewBeds:number;excludedNoAddress:number;duplicates:number;excludedBedroomChoice:number};
import {findGoogleSpatialInBrowser} from '@/lib/google-spatial-browser';
import type {GoogleSpatialResult,PlaceZone} from '@/lib/google-spatial';
import {rankSpatialRentals,rankSpatialBuildings,dedupeSpatialPois,type SpatialPoi} from '@/lib/spatial-accessibility';
import {SpatialRentalCards,SpatialBuildingCards} from './SpatialResults';
import type {RentalCriterion} from '@/lib/rental-preferences';
import type {RealtyBuilding} from '@/lib/realtyapi';
import {SHORTLIST_KEY,fromBuilding,fromRental,normalizeShortlist,toggleShortlist,providerHandoff,type ShortlistedApartment} from '@/lib/rental-shortlist';
import DestinationHero from './DestinationHero';
import ResultsNavigation,{type ResultsSection} from './ResultsNavigation';
import AskMovaChat,{type Advice,type ChatEntry} from './AskMovaChat';
import {estimateTakehome2026,STATES,type FilingStatus} from '@/lib/tax2026';

type Plan={city:GeocodeResult;office?:GeocodeResult;savedWorkplace?:string;workMode?:WorkMode;origin?:GeocodeResult;salary:number;startDate:string;arrival:string;household:Household};
const TODAY=new Date().toISOString().slice(0,10);
const GOOGLE=process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY||'';
// Stable empty collections: changing selection must not rebuild map markers or close the popup.
const RENTAL_MAP_PLACES:Place[]=[];
const RENTAL_MAP_POIS:SpatialPoi[]=[];
const CATEGORIES=[{id:'grocery',name:'Groceries',icon:ShoppingBasket},{id:'cafe',name:'Coffee & food',icon:Coffee},{id:'gym',name:'Fitness',icon:Compass},{id:'parks',name:'Parks',icon:Store},{id:'social',name:'Community',icon:Users},{id:'pharmacy',name:'Pharmacies',icon:House},{id:'childcare',name:'Childcare',icon:Users},{id:'school',name:'Schools',icon:House},{id:'playground',name:'Playgrounds',icon:Compass}];
function fmt(n:number){return currency(n)}
function urlDirections(a:{lat:number;lon:number},b:{lat:number;lon:number},mode:TravelMode){return `https://www.google.com/maps/dir/?api=1&origin=${a.lat},${a.lon}&destination=${b.lat},${b.lon}&travelmode=${({DRIVE:'driving',TRANSIT:'transit',WALK:'walking',BICYCLE:'bicycling'} as Record<TravelMode,string>)[mode]}`}
async function dataJson<T>(url:string,opts?:RequestInit):Promise<T>{const r=await fetch(url,{cache:'no-store',...opts});const d=await r.json();if(!r.ok)throw Error(d.error||`Service error (${r.status})`);return d as T}
function jump(id:string){document.getElementById(id)?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})}
function freshDate(s:string){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(`${s}T12:00:00Z`))}
function safeUrl(s?:string){try{const u=new URL(s||'');return ['https:','http:'].includes(u.protocol)?u.toString():null}catch{return null}}
function Caption({children}:{children:React.ReactNode}){return <span className="caption">{children}</span>}
function Eyebrow({children}:{children:React.ReactNode}){return <div className="eyebrow">{children}</div>}
function SectionTitle({n,title,description,action}:{n:string;title:string;description:string;action?:React.ReactNode}){return <div className="section-title"><div><Eyebrow>{n}</Eyebrow><h2>{title}</h2><p>{description}</p></div>{action}</div>}
function Counter({label,value,min,max,onChange,foot}:{label:string;value:number;min:number;max:number;onChange:(v:number)=>void;foot?:string}){return <div className="counter"><div><strong>{label}</strong>{foot&&<small>{foot}</small>}</div><div className="counter-actions"><button type="button" aria-label={`Remove ${label}`} disabled={value<=min} onClick={()=>onChange(value-1)}><Minus size={15}/></button><span>{value}</span><button type="button" aria-label={`Add ${label}`} disabled={value>=max} onClick={()=>onChange(value+1)}><Plus size={15}/></button></div></div>}
function Trust({children}:{children:React.ReactNode}){return <span className="trust"><Info size={13}/>{children}</span>}
function MoneyRow({name,value,sub}:{name:string;value:number;sub?:string}){return <div className="money-row"><span>{name}{sub&&<small>{sub}</small>}</span><strong>{fmt(value)}</strong></div>}
export default function Planner(){
 const [draft,setDraft]=useState({origin:'',city:'',office:'',salary:'90000',start:addDays(TODAY,35)});
 const [where,setWhere]=useState<GeocodeResult|null>(null),[work,setWork]=useState<GeocodeResult|null>(null),[from,setFrom]=useState<GeocodeResult|null>(null);
 const [locating,setLocating]=useState(false),[originMessage,setOriginMessage]=useState('');
 const [workMode,setWorkMode]=useState<WorkMode>('workplace');
 const originRevision=useRef(0);
 const [household,setHousehold]=useState<Household>({adults:1,children:0});
 const [plan,setPlan]=useState<Plan|null>(null),[viewPlan,setViewPlan]=useState(false),[editing,setEditing]=useState(false),[creating,setCreating]=useState(false),[error,setError]=useState('');
 const [rentals,setRentals]=useState<Rental[]>([]),[manual,setManual]=useState<Rental[]>([]),[selectedId,setSelectedId]=useState('');
 const [rentState,setRentState]=useState<'idle'|'loading'|'live'|'missing'|'error'>('idle'),[rentError,setRentError]=useState('');
 const [poiKind,setPoiKind]=useState('grocery'),[pois,setPois]=useState<Place[]>([]),[stayPlaces,setStayPlaces]=useState<Place[]>([]),[storagePlaces,setStoragePlaces]=useState<Place[]>([]),[apartmentPlaces,setApartmentPlaces]=useState<Place[]>([]),[poiBusy,setPoiBusy]=useState(false),[localError,setLocalError]=useState(''),[poiSource,setPoiSource]=useState('');
 const [leaseScenario,setLeaseScenario]=useState<'first-of-month'|'immediate'>('first-of-month'),[leaseOverride,setLeaseOverride]=useState(''),[arrivalOverride,setArrivalOverride]=useState('');
 const [nightRate,setNightRate]=useState(135),[storage,setStorage]=useState(false),[storageRate,setStorageRate]=useState(125);
 const [manualOpen,setManualOpen]=useState(false),[manualDraft,setManualDraft]=useState({address:'',price:'',beds:'1',available:'',url:''}),[manualCoord,setManualCoord]=useState<GeocodeResult|null>(null),[manualError,setManualError]=useState('');
 const [chatMessages,setChatMessages]=useState<ChatEntry[]>([]),[chatOpen,setChatOpen]=useState(false),[aiBusy,setAiBusy]=useState(false),[question,setQuestion]=useState('');
 const [activeSection,setActiveSection]=useState<ResultsSection>('flights');
 const [movingService,setMovingService]=useState<MoveService>('self_pack');
 const [movingQuote,setMovingQuote]=useState<number|null>(null);
 const [movingLoad,setMovingLoad]=useState<MoveLoad|''>('');
 const [movingPickupDate,setMovingPickupDate]=useState('');
 const [rentalPreferences,setRentalPreferences]=useState<RankedPreference[]>([
  {key:'grocery',importance:5},{key:'food',importance:4},{key:'commute',importance:3}
 ]);
  const [matchRequested,setMatchRequested]=useState(false);
 const [matchBusy,setMatchBusy]=useState(false);
 const [spatialPois,setSpatialPois]=useState<SpatialPoi[]>([]);
 const [spatialKinds,setSpatialKinds]=useState<RentalCriterion[]>([]);
 const [googleZones,setGoogleZones]=useState<PlaceZone[]>([]);
 const [googleRequests,setGoogleRequests]=useState({requested:0,succeeded:0,failed:0,centers:0});
 const [spatialCoverageKm,setSpatialCoverageKm]=useState(0);
 const [spatialCenter,setSpatialCenter]=useState<Coord|null>(null);
 const [matchPlacesAvailable,setMatchPlacesAvailable]=useState(false);
 const [matchProvider,setMatchProvider]=useState('RealtyAPI');
 const [matchNotice,setMatchNotice]=useState('');
 const [rentalNotice,setRentalNotice]=useState('');
 const [marketBuildings,setMarketBuildings]=useState<RealtyBuilding[]>([]);
 const [savedApartments,setSavedApartments]=useState<ShortlistedApartment[]>([]);
 const [shortlistReady,setShortlistReady]=useState(false);
 const [nearbyApartmentId,setNearbyApartmentId]=useState('');
 const [mapExpanded,setMapExpanded]=useState(false);
 const [unmappedRentals,setUnmappedRentals]=useState<UnmappedRental[]>([]);
 const [rentalDiagnostics,setRentalDiagnostics]=useState<RentalDiagnostics|null>(null);
 const lastMatchPlace=useRef('');
 const rentalClusterCenter=useRef<Coord|null>(null);
 const rentalsLoadedFor=useRef(''),arrivalLoadedFor=useRef(''),apartmentLoadedFor=useRef('');
 const [ready,setReady]=useState(false);
 const bedroomChoice:BedroomChoice=suggestedBedroomChoice(bedroomsSuggested(plan?.household||household));
 const [taxPrefs,setTaxPrefs]=useState<{state:string;filing:FilingStatus;ficaExempt:boolean;monthlyDeductions:string;stateOverride:string}>({state:'',filing:'single',ficaExempt:false,monthlyDeductions:'0',stateOverride:''});
 useEffect(()=>{try{const raw=localStorage.getItem('mova-v03') ?? localStorage.getItem('movewise-v03');if(raw){const s=JSON.parse(raw);if(s.plan){const saved=s.plan as Plan;
   // Older builds auto-recommended 7 days before job start. Migrate only that default.
   const oldDefault=addDays(saved.startDate,-7);
   setPlan(saved.arrival===oldDefault?{...saved,arrival:recommendArrival(saved.startDate)}:saved);
  }if(Array.isArray(s.manual))setManual(s.manual);
    if(s.taxPrefs&&typeof s.taxPrefs==='object')setTaxPrefs(v=>({...v,...s.taxPrefs}));
    if(['air','parcel','self_pack','packing_and_transport','transport_only'].includes(s.movingService))setMovingService(s.movingService);
    if(typeof s.movingQuote==='number'&&Number.isFinite(s.movingQuote)&&s.movingQuote>=0&&s.movingQuote<=100000)setMovingQuote(s.movingQuote);
    if(['bags','boxes','studio','one_bed','two_bed','three_plus'].includes(s.movingLoad))setMovingLoad(s.movingLoad);
    if(typeof s.movingPickupDate==='string'&&(s.movingPickupDate===''||freshDate(s.movingPickupDate)))setMovingPickupDate(s.movingPickupDate);
    if(Array.isArray(s.rentalPreferences)&&(s.rentalPreferences.length>0||s.matchPriorityInitialized===true))
     setRentalPreferences(normalizePreferences(s.rentalPreferences));
    }}catch{}setReady(true)},[]);
 useEffect(()=>{if(ready)try{localStorage.setItem('mova-v03',JSON.stringify({plan,manual,taxPrefs,movingService,movingQuote,movingLoad,movingPickupDate,rentalPreferences,matchPriorityInitialized:true}));localStorage.removeItem('movewise-v03')}catch{}},[plan,manual,taxPrefs,movingService,movingQuote,movingLoad,movingPickupDate,rentalPreferences,ready]);
 useEffect(()=>{try{const raw=localStorage.getItem(SHORTLIST_KEY);if(raw){const s=JSON.parse(raw) as unknown;
  const obj=s&&typeof s==='object'&&!Array.isArray(s)?s as {items?:unknown;activeNearbyId?:unknown}:{items:s};
  setSavedApartments(normalizeShortlist(obj.items));
  if(typeof obj.activeNearbyId==='string')setNearbyApartmentId(obj.activeNearbyId.slice(0,180));
 }}catch{}finally{setShortlistReady(true)}},[]);
 useEffect(()=>{if(!shortlistReady)return;try{localStorage.setItem(SHORTLIST_KEY,
  JSON.stringify({items:savedApartments,activeNearbyId:nearbyApartmentId}))}catch{}
 },[shortlistReady,savedApartments,nearbyApartmentId]);
 const taxState=taxPrefs.state||(plan?(canCommute(plan)?plan.office?.regionCode:plan.city.regionCode)||plan.city.regionCode||'':'');
 const taxResult=useMemo(()=>{if(!plan)return null;try{return estimateTakehome2026({gross:plan.salary,state:taxState,filing:taxPrefs.filing,ficaExempt:taxPrefs.ficaExempt,monthlyDeductions:Number(taxPrefs.monthlyDeductions||0),stateAnnualOverride:taxPrefs.stateOverride.trim()?Number(taxPrefs.stateOverride):null})}catch{return null}},[plan?.salary,taxState,taxPrefs]);
 const estimatedNet=taxResult?.monthlyNet??taxResult?.netBeforeState;
 const guidance=useMemo(()=>housingGuidance(plan?.salary||Number(draft.salary),plan?.household||household,estimatedNet),[plan,household,draft.salary,estimatedNet]);
 const allRentals=useMemo(()=>[...manual,...rentals.filter(r=>!manual.some(m=>m.id===r.id))],[manual,rentals]);
 const selected=allRentals.find(x=>x.id===selectedId)||null;
 const arrival=arrivalOverride||plan?.arrival||'';
 const landing=arrival?leaseModel(arrival,selected?.availableDate,leaseOverride,leaseScenario):null;
 const rent=selected?.price??Math.round((guidance.low+guidance.high)/2);
 const suggestedMovingAllowance=movaPlanningAllowance(movingService,movingLoad,approximateSeparationKm(plan?.origin,plan?.city));
 const financial=plan&&landing?relocationCosts({salary:plan.salary,rent,household:plan.household,arrival,lease:landing.date,nightly:nightRate,storage,storageMonthly:storageRate,movingAllowance:movingQuote??suggestedMovingAllowance??undefined,netMonthly:estimatedNet}):null;
 const earlyKeys=financial?compareEarlyKeys({nights:financial.nights,rent,stay:financial.stay,storage:financial.storage}):null;
 const spatialOptions=useMemo(()=>plan?{
   city:plan.city,office:plan.office,remote:effectiveWorkMode(plan)==='remote',
   rentTier:'mid_market' as const,preferences:rentalPreferences,minimumBedrooms:minBedrooms(bedroomChoice),bedroomChoice,
   housingLow:guidance.low,housingHigh:guidance.high,pois:spatialPois,
   queriedKinds:spatialKinds,poiCenter:spatialCenter||plan.city,
   coverageRadiusKm:spatialCoverageKm,googleCoverage:googleZones
 }:null,[plan,rentalPreferences,guidance.beds,guidance.low,guidance.high,
   spatialPois,spatialKinds,spatialCenter,spatialCoverageKm,googleZones,bedroomChoice]);
 const spatialRentals=useMemo(()=>plan&&matchRequested&&spatialOptions?
   rankSpatialRentals(allRentals,spatialOptions):[],[plan,matchRequested,allRentals,spatialOptions]);
 const spatialBuildings=useMemo(()=>plan&&matchRequested&&spatialOptions?
   rankSpatialBuildings(marketBuildings,spatialOptions):[],[plan,matchRequested,marketBuildings,spatialOptions]);
 const displayRentals=matchRequested?spatialRentals:[];
 const planOffice=canCommute(plan)?plan?.office:undefined;
 const center=plan?.city||{lat:33.4484,lon:-112.074};
 const cityKey=plan?.city.label||'';
 const shortlist=useMemo(()=>savedApartments.filter(a=>a.cityKey===cityKey),[savedApartments,cityKey]);
 const shortlistIds=useMemo(()=>shortlist.map(a=>a.id),[shortlist]);
 const nearbyApartment=shortlist.find(a=>a.id===nearbyApartmentId)||null;
 const nearbyCenter=nearbyApartment?{lat:nearbyApartment.lat,lon:nearbyApartment.lon}:null;
 const toggleApartment=useCallback((id:string)=>{
  if(!cityKey)return;
  const building=spatialBuildings.find(a=>a.id===id);
  const rental=spatialRentals.find(a=>a.id===id);
  if(!building&&!rental)return;
  const item=building?fromBuilding(building,cityKey):fromRental(rental!,cityKey);
  const existed=savedApartments.some(a=>a.id===id&&a.cityKey===cityKey);
  setSavedApartments(items=>toggleShortlist(items,item));
  if(existed&&nearbyApartmentId===id){setNearbyApartmentId('');setPois([])}
 },[cityKey,spatialBuildings,spatialRentals,savedApartments,nearbyApartmentId]);
 const exploreApartment=(id:string)=>{
  if(!shortlist.some(a=>a.id===id))return;
  setNearbyApartmentId(id);setPois([]);setLocalError('');
  setActiveSection('local');
  requestAnimationFrame(()=>document.getElementById('results-start')?.scrollIntoView({behavior:'smooth',block:'start'}));
 };
 const poiCounts=useMemo(()=>({[poiKind]:pois.length,hotel:stayPlaces.length,storage:storagePlaces.length}),[poiKind,pois,stayPlaces,storagePlaces]);
 const NearbyIcon=CATEGORIES.find(c=>c.id===poiKind)?.icon||MapPin;
 const showPlanning=Boolean(plan&&viewPlan&&!editing);
 const cityName=plan?.city.city||plan?.city.label.split(',')[0]||'your new city';
 const googleLocalLink=(kind:string)=>`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(kind+' near '+cityName)}`;
 const loadRentals=useCallback(async(o:GeocodeResult,city:string,choice:BedroomChoice)=>{
  setRentState('loading');setRentError('');setRentalNotice('');
  setMarketBuildings([]);setUnmappedRentals([]);setRentalDiagnostics(null);
  const q=new URLSearchParams({lat:String(o.lat),lon:String(o.lon),city,bedroomChoice:choice});
  try{
    const d=await dataJson<{status:string;source?:string;provider?:string;searchMode?:string;
      listings:Rental[];buildings?:RealtyBuilding[];unmapped?:UnmappedRental[];updatedAt?:string;
      diagnostics?:RentalDiagnostics;
      notice?:string;message?:string}>(`/api/rentals?${q}`);
    setRentals((d.listings||[]).map(x=>({...x,lastSeen:d.updatedAt||x.lastSeen})));setMarketBuildings(d.buildings||[]);
    const locations=[...(d.listings||[]),...(d.buildings||[])].filter(p=>
      Number.isFinite(p.lat)&&Number.isFinite(p.lon));
    if(locations.length){
      const mid=Math.floor(locations.length/2);
      const lat=[...locations].map(p=>p.lat).sort((a,b)=>a-b)[mid];
      const lon=[...locations].map(p=>p.lon).sort((a,b)=>a-b)[mid];
      rentalClusterCenter.current={lat,lon};
    }else rentalClusterCenter.current=null;
    setUnmappedRentals(d.unmapped||[]);setRentalDiagnostics(d.diagnostics||null);
    setMatchProvider('Apartments.com');
    setRentState(d.status==='not_configured'?'missing':'live');
    if(d.status==='not_configured')setRentError(d.message||'RealtyAPI Worker credential unavailable.');
    setRentalNotice(d.notice||d.message||'');
    return {hasCandidates:locations.length>0,points:locations,rentals:d.listings||[]};
  }catch(e){
    setRentals([]);setMarketBuildings([]);setUnmappedRentals([]);setRentalDiagnostics(null);
    rentalsLoadedFor.current='';setMatchProvider('Apartments.com');
    setRentState('error');setRentError(e instanceof Error?e.message:'Rental provider search failed.');
    setRentalNotice('Apartments.com results could not load. Please try again.');
    return {hasCandidates:false,points:[] as Coord[],rentals:[] as Rental[]};
  }
 },[]);
 const loadPlaces=useCallback(async(x:{lat:number;lon:number},kind:string,setter:(p:Place[])=>void,radius=3800)=>{
  try{const d=await dataJson<{results:Place[]}>(`/api/places?lat=${x.lat}&lon=${x.lon}&kind=${kind}&radius=${radius}`);setter(d.results||[])}
  catch(e){setLocalError(e instanceof Error?e.message:'Local data source unavailable');setter([])}
 },[]);
 const runMovaMatch=async()=>{
  if(!plan||matchBusy)return;
  setMatchBusy(true);setMatchRequested(false);setSelectedId('');setMatchNotice('');
  const rentalKey=[plan.city.lat.toFixed(4),plan.city.lon.toFixed(4),plan.city.label,bedroomChoice,'apartments'].join('|');
  const selectedKinds=rentalPreferences.map(p=>p.key).filter(k=>k!=='commute') as Exclude<RentalCriterion,'commute'>[];
  const poiKey=[rentalKey,selectedKinds.slice().sort().join(',')].join(':');
  try{
   const matchingManual=manual.filter(r=>bedroomIsMatch(r.bedrooms,bedroomChoice));
   let points:Coord[]=[...rentals,...marketBuildings,...matchingManual].filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon));
   let hasCandidates=points.length>0;
   if(rentalsLoadedFor.current!==rentalKey||rentState==='error'||rentState==='missing'){
    rentalsLoadedFor.current=rentalKey;
    const loaded=await loadRentals(plan.city,plan.city.label,bedroomChoice);
    hasCandidates=loaded.hasCandidates||matchingManual.length>0;points=[...loaded.points,...matchingManual];
    setSpatialPois([]);setGoogleZones([]);setSpatialKinds([]);
   }
   if(hasCandidates)setMatchRequested(true);
   if(!hasCandidates){
    setSpatialPois([]);setGoogleZones([]);setSpatialKinds([]);
    setMatchPlacesAvailable(false);lastMatchPlace.current='';rentalsLoadedFor.current='';
    setMatchNotice('No Apartments.com communities found for this destination and recommended home size.');
    return;
   }
   if(lastMatchPlace.current===poiKey)return;
   lastMatchPlace.current=poiKey;
   if(!selectedKinds.length){
    setSpatialPois([]);setGoogleZones([]);setSpatialKinds([]);setSpatialCoverageKm(0);
    setSpatialCenter(plan.city);setMatchPlacesAvailable(false);
    setMatchNotice('No nearby priorities selected. Browse apartment communities below.');
    return;
   }
   let sourceResult:GoogleSpatialResult;
   try{
    const server=await dataJson<GoogleSpatialResult>('/api/spatial/places',{
     method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({rentals:points,kinds:selectedKinds})
    });
    sourceResult=server;
    // No duplicate paid lookup after a successful server response.
    if(server.succeeded===0&&server.status!=='not_needed'){
     try{
      const browser=await findGoogleSpatialInBrowser(points,selectedKinds);
      if(browser.succeeded>0)sourceResult=browser;
      else sourceResult={...server,notice:server.notice+' Browser: '+browser.notice};
     }catch(e){
      sourceResult={...server,notice:server.notice+' Browser: '+
       (e instanceof Error?e.message:'Places unavailable')};
     }
    }
   }catch(e){
    try{sourceResult=await findGoogleSpatialInBrowser(points,selectedKinds)}
    catch(err){
     sourceResult={status:'unavailable',source:'Google Places (New)',pois:[],coverage:[],
      requested:0,succeeded:0,failed:0,centers:0,categories:selectedKinds,
      notice:'Server: '+(e instanceof Error?e.message:'Google Places failed')+
       ' · Browser: '+(err instanceof Error?err.message:'Google Places failed')};
    }
   }
   const observed=dedupeSpatialPois(sourceResult.pois);
   const zones=sourceResult.coverage||[];
   const foundKinds=[...new Set(zones.map(z=>z.kind))];
   setSpatialPois(observed);setGoogleZones(zones);setSpatialKinds(foundKinds);
   setGoogleRequests({requested:sourceResult.requested,succeeded:sourceResult.succeeded,
    failed:sourceResult.failed,centers:sourceResult.centers});
   setSpatialCenter(zones[0]?.center||plan.city);
   setSpatialCoverageKm(zones.length?Math.round(Math.max(...zones.map(z=>z.radiusKm))):0);
   setMatchPlacesAvailable(zones.length>0);
   const counts=selectedKinds.map(kind=>kind+': '+observed.filter(p=>p.kind===kind).length).join(' · ');
   setMatchNotice('Google Places (New): '+observed.length+' places · '+
    sourceResult.succeeded+'/'+sourceResult.requested+' requests succeeded · '+
    sourceResult.centers+' rental neighborhoods. '+counts+'. '+sourceResult.notice);
   if(!sourceResult.succeeded)lastMatchPlace.current='';
  }finally{setMatchRequested(true);setMatchBusy(false)}
 };
 useEffect(()=>{if(!plan||!showPlanning)return;const place=workLocation(plan);const key=String(place.lat)+','+String(place.lon);if(activeSection==='landing'&&arrivalLoadedFor.current!==key){arrivalLoadedFor.current=key;void loadPlaces(place,'hotel',setStayPlaces,6500);void loadPlaces(place,'storage',setStoragePlaces,6500)}},[plan,showPlanning,activeSection,loadPlaces]);
 useEffect(()=>{if(!nearbyCenter||!showPlanning||activeSection!=='local'){setPois([]);return}let ignore=false;setPoiBusy(true);setLocalError('');dataJson<{results:Place[];source?:string}>(`/api/places?lat=${nearbyCenter.lat}&lon=${nearbyCenter.lon}&kind=${poiKind}&radius=3500`).then(d=>{if(!ignore){setPois(d.results||[]);setPoiSource(d.source||'Location provider')}}).catch(e=>{if(!ignore){setPois([]);setPoiSource('');setLocalError(e instanceof Error?e.message:'Nearby locations unavailable')}}).finally(()=>{if(!ignore)setPoiBusy(false)});return()=>{ignore=true}},[nearbyCenter?.lat,nearbyCenter?.lon,poiKind,showPlanning,activeSection]);
 const geocode=async(label:string,selection:GeocodeResult|null,signal?:AbortSignal)=>selection?.label===label?selection:(await dataJson<{result:GeocodeResult}>(`/api/geocode?q=${encodeURIComponent(label)}`,{signal})).result;
 const detectOrigin=()=>{
  setOriginMessage('');
  if(typeof window==='undefined'||!window.isSecureContext||!navigator.geolocation){setOriginMessage('Location access is unavailable here. Enter your departure city manually.');return}
  const revision=originRevision.current;
  setLocating(true);
  navigator.geolocation.getCurrentPosition(async pos=>{
   try{
    const r=await fetch('/api/reverse-city',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({lat:pos.coords.latitude,lon:pos.coords.longitude})});
    const data=await r.json() as {result?:GeocodeResult;error?:string};
    if(!r.ok||!data.result)throw Error(data.error||'Unable to identify your city.');
    if(originRevision.current!==revision)return;
    setDraft(s=>({...s,origin:data.result!.label}));
    setFrom(data.result);
    setOriginMessage('Suggested departure city found. You can edit it if your flight departs elsewhere.');
   }catch(e){
    if(originRevision.current===revision)setOriginMessage((e instanceof Error?e.message:'City lookup unavailable')+' Enter your city manually.');
   }finally{setLocating(false)}
  },err=>{
   setLocating(false);
   setOriginMessage(err.code===err.PERMISSION_DENIED?'Location permission declined. Enter your departure city manually.':'Device location unavailable. Enter your departure city manually.');
  },{enableHighAccuracy:false,timeout:12000,maximumAge:60000});
 };
 const submit=async(e:React.FormEvent)=>{
  e.preventDefault();setError('');if(!draft.city.trim()){setError('Enter the destination city.');return}
  if(workMode==='workplace'&&!draft.office.trim()){setError('Enter the workplace address, or select Remote work.');return}
  const salary=Number(draft.salary);if(!Number.isFinite(salary)||salary<15000||salary>2_000_000){setError('Enter a valid annual gross salary.');return}
  if(!freshDate(draft.start)){setError('Choose a valid job start date.');return}
  setCreating(true);
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),20000);
  try{const [c,o,origin]=await Promise.all([geocode(draft.city,where,controller.signal),workMode==='workplace'?geocode(draft.office,work,controller.signal):Promise.resolve(work?.label===draft.office?work||undefined:undefined),draft.origin.trim()?geocode(draft.origin,from,controller.signal):Promise.resolve(undefined)]);
   if(workMode==='workplace'&&o&&haversine(c,o)>135){setError('Your workplace appears far from your chosen city. Please check the two locations.');return}
   const next:Plan={city:c,office:o,savedWorkplace:draft.office,workMode,origin,salary,startDate:draft.start,arrival:recommendArrival(draft.start),household};
   await new Promise(resolve=>setTimeout(resolve,850));
   setPlan(next);setViewPlan(true);setEditing(false);setSelectedId('');setRentals([]);setMarketBuildings([]);setMatchRequested(false);setSpatialPois([]);setGoogleZones([]);setSpatialKinds([]);setMatchPlacesAvailable(false);lastMatchPlace.current='';setRentState('idle');setArrivalOverride('');setLeaseOverride('');setChatMessages([]);setChatOpen(false);setActiveSection('flights');setMovingQuote(null);rentalsLoadedFor.current='';arrivalLoadedFor.current='';setPois([]);
   setTimeout(()=>jump('overview'),80);
  }catch(e){setError(controller.signal.aborted?'Location verification timed out. Your information is saved on this page; try again.':e instanceof Error?e.message:'Location verification failed. Try again.')}
  finally{clearTimeout(timer);setCreating(false)}
 };
 const insertManual=async(e:React.FormEvent)=>{
  e.preventDefault();setManualError('');const price=Number(manualDraft.price);
  if(!Number.isFinite(price)||price<=0||!manualDraft.address.trim()){setManualError('Enter a property address and monthly asking rent.');return}
  try{const pos=await geocode(manualDraft.address,manualCoord);const home:Rental={id:`mine-${Date.now()}`,address:pos.label,lat:pos.lat,lon:pos.lon,price,bedrooms:Number(manualDraft.beds),bathrooms:null,sqft:null,source:'Your listing',status:'Unverified',availableDate:freshDate(manualDraft.available)?manualDraft.available:undefined,url:safeUrl(manualDraft.url)||undefined};setManual(v=>[home,...v]);setSelectedId(home.id);setManualOpen(false);setLeaseOverride('');setManualDraft({address:'',price:'',beds:'1',available:'',url:''});setManualCoord(null);jump('housing')}
  catch(err){setManualError(err instanceof Error?err.message:'Address lookup failed')}
 };
 const changeSection=(next:ResultsSection)=>{setActiveSection(next);requestAnimationFrame(()=>{const root=document.getElementById('results-start');root?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});const title=root?.querySelector<HTMLElement>('.results-content .section h2');if(title){title.setAttribute('tabindex','-1');title.focus({preventScroll:true})}})};
 const ask=async(prompt='')=>{
  const asked=(prompt||question).trim();if(!asked||!plan||!financial||!landing||aiBusy)return;
  setAiBusy(true);setQuestion('');setChatMessages(v=>[...v,{question:asked,answer:null}]);
  try{
   const payload={city:cityName,workMode:effectiveWorkMode(plan),...(canCommute(plan)&&plan.office?{workplace:plan.office.label}:{}),salary:plan.salary,people:groupSize(plan.household),adults:plan.household.adults,children:plan.household.children,rent,rentSource:selected?selected.source:'Salary guidance only',monthlyNet:financial.net,remaining:financial.left,bridgeNights:financial.nights,bridgeBasis:landing.basis,stayCost:financial.stay,rooms:financial.rooms,selectedAddress:selected?.address,bedrooms:selected?.bedrooms,nearby:poiCounts,question:asked};
   const answer=await dataJson<Advice>('/api/advice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
   setChatMessages(v=>v.map((entry,i)=>i===v.length-1?{...entry,answer}:entry));
  }catch(e){const answer:Advice={mode:'rules',summary:'The planning assistant is temporarily unavailable.',insights:[e instanceof Error?e.message:'Please try again.'],questions:[]};setChatMessages(v=>v.map((entry,i)=>i===v.length-1?{...entry,answer}:entry))}
  finally{setAiBusy(false)}
 };
 return <div className="app-frame">
  <header className="app-header"><div className="header-inner"><a href="#top" className="brand" onClick={()=>{setViewPlan(false);setEditing(false);window.scrollTo({top:0,behavior:"smooth"})}}><span className="brand-mark"><Navigation size={21} fill="currentColor"/></span>mova<span className="brand-dot">.</span><span className="brand-beta">BETA</span></a><div className="header-right"><span className="head-note"><span className="pulse"/> Your move, figured out</span>{plan&&<button type="button" className="header-edit" onClick={()=>{setDraft({origin:plan.origin?.label||'',city:plan.city.label,office:plan.savedWorkplace||plan.office?.label||'',salary:String(plan.salary),start:plan.startDate});setFrom(plan.origin||null);setOriginMessage('');setWhere(plan.city);setWork(plan.office||null);setWorkMode(effectiveWorkMode(plan));setHousehold(plan.household);setViewPlan(false);setEditing(true);jump('top')}}>Edit plan <ChevronRight size={15}/></button>}</div></div></header>
  <main id="top" className="main">
   {!showPlanning? <><div className="onboard-top"><div className="intro-badge"><Sparkles size={15}/> The smarter way to land somewhere new</div><h1>New job. New city.<br/><span>One clear plan.</span></h1><p>One simple plan for where to live, how to get there, what it costs, and how to feel at home.</p></div>
    {plan&&!editing&&<div className="resume-plan-banner"><div><strong>You have a saved move plan for {plan.city.city||plan.city.label}.</strong><span>Resume where you left off, or create a different plan below. Your saved plan stays available until you replace it.</span></div><button type="button" className="outline-btn" onClick={()=>{setViewPlan(true);setTimeout(()=>jump('overview'),40)}}>Resume my plan <ArrowRight size={16}/></button></div>}
    <div className="onboard-grid"><form className="onboard-card" onSubmit={submit}>{creating&&<div className="plan-build-overlay" role="status" aria-live="polite" aria-label="Mova is preparing your move plan"><div className="plan-build-body"><div className="plan-build-graphic" aria-hidden="true"><div className="plan-build-orbit orbit-one"/><div className="plan-build-orbit orbit-two"/><span className="plan-build-pin origin-pin"><MapPin size={25}/></span><span className="plan-build-dash"/><span className="plan-build-pin destination-pin"><House size={26}/></span></div><div className="plan-build-caption"><Sparkles size={16}/> MOVA IS ON IT</div><h3>Putting your move on the map.</h3><p>Checking the locations you've entered and preparing your planning scenario.</p><div className="plan-build-indicator" aria-hidden="true"><span/><span/><span/></div><small>We'll show live rental and local data separately after the plan opens.</small></div></div>}<div className="form-head"><div><Eyebrow>YOUR MOVE PROFILE</Eyebrow><h2>Let's plan your move.</h2></div><span className="quick">~60 sec</span></div>
     <div className="form-group">
      <div><LocationSearch label="Where are you moving from? (optional)" value={draft.origin} onChange={v=>{originRevision.current+=1;setDraft(s=>({...s,origin:v}));setFrom(null);setOriginMessage('')}} onSelect={setFrom} selected={from} kind="city" placeholder="Current city, e.g. Boston, Massachusetts"/>
       <div className="origin-controls"><button type="button" className="location-action" disabled={locating} onClick={detectOrigin}>{locating?<LoaderCircle size={15} className="spin"/>:<Navigation size={15}/>} {locating?'Finding your city…':'Use my current location'}</button><span>City only · optional · editable</span></div>
       {originMessage&&<p className="origin-message" role="status">{originMessage}</p>}
      </div>
      <LocationSearch label="Where are you moving to?" value={draft.city} onChange={v=>{setDraft(s=>({...s,city:v}));setWhere(null)}} onSelect={setWhere} selected={where} kind="city" placeholder="Search a city, e.g. Phoenix, Arizona"/><div className="work-arrangement"><div className="work-arrangement-title">Where will you work?</div><div className="work-options" role="radiogroup" aria-label="Work arrangement"><label className={workMode==='remote'?'selected':''}><input type="radio" name="work-arrangement" value="remote" checked={workMode==='remote'} onChange={()=>setWorkMode('remote')}/><House size={17}/> Remote</label><label className={workMode==='workplace'?'selected':''}><input type="radio" name="work-arrangement" value="workplace" checked={workMode==='workplace'} onChange={()=>setWorkMode('workplace')}/><BriefcaseBusiness size={17}/> At a workplace (office or hybrid)</label></div>{workMode==='remote'?<p className="work-remote-note">No office commute will be calculated. Housing, budgets, amenities and flights remain available.</p>:<LocationSearch label="Workplace address" value={draft.office} onChange={v=>{setDraft(s=>({...s,office:v}));setWork(null)}} onSelect={setWork} selected={work} placeholder="Company address, office or landmark"/>}</div></div>
     <div className="form-duo"><label className="normal-field">Annual salary (before taxes) <span>USD</span><div className="input-shell"><Banknote size={19}/><input inputMode="numeric" type="number" min="15000" max="2000000" value={draft.salary} onChange={e=>setDraft(s=>({...s,salary:e.target.value}))}/></div></label><label className="normal-field">When does your new job start?<div className="input-shell"><CalendarDays size={18}/><input type="date" value={draft.start} onChange={e=>setDraft(s=>({...s,start:e.target.value}))}/></div></label></div>
     <div className="party-panel"><div><strong>How many people are moving?</strong><p>We’ll adjust room needs, groceries and short-stay costs.</p></div><div className="party-two"><Counter label="Adults" value={household.adults} min={1} max={10} onChange={v=>setHousehold(s=>({...s,adults:v}))}/><Counter label="Children" value={household.children} min={0} max={10} onChange={v=>setHousehold(s=>({...s,children:v}))}/></div></div>
     {error&&<div className="form-error" role="alert">{error}</div>}<button className="primary-btn form-submit" disabled={creating}>{creating?<><LoaderCircle size={18} className="spin"/> Building your plan…</>:<>{error?"Try building my plan again":"Create my move plan"} <ArrowRight size={19}/></>}</button><p className="privacy-foot"><Check size={15}/> No account needed. Inputs stay on this device unless you use live search or AI features.</p>
    </form><aside className="onboard-preview"><div className="preview-orb preview-orb-one"/><div className="preview-orb preview-orb-two"/><div className="preview-top"><span className="preview-pin"><MapPin size={17}/></span> YOUR PERSONAL MOVE PLAN</div><div className="preview-card first"><div className="preview-slim"><span className="preview-dot"/> HOME MATCH</div><strong>Know where you’ll fit.</strong><span>Real rentals + affordability + local amenities</span></div><div className="preview-card second"><div className="preview-slim"><span className="preview-dot green"/> LANDING PLAN</div><strong>Bridge the in-between.</strong><span>Temporary stays, storage, move-in gaps</span></div><div className="preview-card third"><div className="preview-slim"><span className="preview-dot violet"/> LIFE IN YOUR NEW CITY</div><strong>Feel local, faster.</strong><span>Groceries, gyms, cafés, community</span></div><div className="preview-bottom">Less tab switching. More living. <Sparkles size={18}/></div></aside></div>
   </>:<>
    <DestinationHero city={cityName} region={plan!.city.region||plan!.city.regionCode||''}
      origin={plan!.origin?.city||plan!.origin?.label.split(',')[0]||''}
      office={plan!.office?.label||plan!.savedWorkplace||''} remote={effectiveWorkMode(plan)==='remote'}
      salary={plan!.salary} adults={plan!.household.adults} children={plan!.household.children}
      startDate={plan!.startDate}/>
    <div className="metrics-row"><div className="metric"><span>Rent to explore</span><strong>{fmt(guidance.low)}–{fmt(guidance.high)}</strong><small>Based on estimated single-income pay</small></div><div className="metric"><span>Home size</span><strong>{bedroomChoice==='4plus'?'4+ beds':bedroomChoice==='studio'?'Studio':bedroomChoice+' bed'}</strong><small>Your rental filter · editable below</small></div><div className="metric"><span>Bridge check</span><strong>{!selected?'Choose rental':!selected.availableDate?'Date unknown':(landing?.nights||0)+' '+(landing?.nights===1?'night':'nights')}</strong><small>{selected?.availableDate?'Based on listing-reported availability · confirm with landlord':'A reported move-in date is needed'}</small></div><div className="metric"><span>Estimated net income</span><strong>{fmt(guidance.net)}<em>/mo</em></strong><small>{taxResult?.knownState?'2026 tax planning estimate':'2026 federal-only upper bound; state tax unmodeled'}</small></div></div>
    <div className="results-layout" id="results-start"><ResultsNavigation active={activeSection} onChange={changeSection}/><div className="results-content" role="region" aria-label="Selected relocation plan section">
     {activeSection==='flights'&&<FlightPlanner origin={plan!.origin} destination={plan!.city} arrival={arrival} adults={plan!.household.adults} children={plan!.household.children}/>}
     {activeSection==='moving'&&<MovingPlanner origin={plan!.origin} destination={plan!.city}
       household={plan!.household} movingQuote={movingQuote} onMovingQuote={setMovingQuote}
       service={movingService} onService={setMovingService}
       load={movingLoad} onLoad={setMovingLoad} pickupDate={movingPickupDate} onPickupDate={setMovingPickupDate}
       onContinue={()=>changeSection('housing')} onFlights={()=>changeSection('flights')}/>}
    {activeSection==='landing'&&<section className="section" id="landing"><SectionTitle n="04 / YOUR BRIDGE PLAN" title="Plan the gap before move-in." description="See what happens between arriving and getting your keys. We won’t assume every city only leases on the 1st." action={<span className="small-pill"><CalendarClock size={14}/> Date-aware</span>}/>
      <div className={'bridge-context'+(selected?.availableDate&&selected.availableDate>arrival?' bridge-needed':'')}>
        <CalendarClock size={19}/>
        <div><strong>{!selected?'Select a rental to check a real landing-to-lease gap':
          !selected.availableDate?'The selected rental has no published move-in date':
          selected.availableDate>arrival?'Possible bridge: '+(landing?.nights||0)+' night(s)':
          'Rental availability is reported as on or before your arrival'}</strong>
         <p>{!selected?'The numbers below are editable what-if scenarios until you select a rental with a reported date.':
          !selected.availableDate?'Ask the landlord for the earliest move-in date. Any stay costs shown are hypothetical.':
          selected.availableDate>arrival?'From '+shortDate(arrival)+' until the listing-reported date '+shortDate(selected.availableDate)+'. Check actual availability before booking hotels or storage.':
          'On the reported date, a hotel bridge should not be needed. The landlord must confirm keys and lease terms.'}</p>
        </div>
      </div>
      <div className="landing-layout"><div className="card landing-primary"><div className="timeline"><div className="timeline-stop"><div className="timeline-icon"><Navigation size={18}/></div><div><span>You arrive</span><strong>{shortDate(arrival)}</strong></div></div><div className="timeline-track"><div className="timeline-track-text">{landing?.nights||0} night gap</div></div><div className="timeline-stop"><div className="timeline-icon key-icon"><House size={18}/></div><div><span>Target lease start</span><strong>{shortDate(landing?.date||'')}</strong></div></div></div>
      <div className="scenario-buttons"><button className={leaseScenario==='first-of-month'&&!leaseOverride?'is-active':''} onClick={()=>{setLeaseScenario('first-of-month');setLeaseOverride('')}}>Assume next 1st</button><button className={leaseScenario==='immediate'&&!leaseOverride?'is-active':''} onClick={()=>{setLeaseScenario('immediate');setLeaseOverride('')}}>Assume move-in on arrival</button></div>
      <div className="advanced-dates"><label>Planned arrival date <input type="date" value={arrival} onChange={e=>setArrivalOverride(e.target.value)}/></label><label>Lease start (if confirmed) <input type="date" value={leaseOverride} onChange={e=>setLeaseOverride(e.target.value)} aria-label="Confirmed lease start date"/></label></div>
      <Trust>{selected?.availableDate&&!leaseOverride?'A listing has a reported date, but the landlord must confirm it. Most live listings do not specify a move-in date.':!leaseOverride&&leaseScenario==='first-of-month'?'First-of-month is a what-if scenario, NOT verified city rental policy. Actual landlords may offer rolling/flexible dates.':'Dates are assumptions until confirmed with the property.'}</Trust>
      </div><div className="card landing-cost"><Eyebrow>YOUR POSSIBLE BRIDGE COST</Eyebrow><div className="amount-big">{fmt((financial?.stay||0)+(financial?.storage||0))}</div><p>Estimated stay: {shortDate(arrival)} to {shortDate(landing?.date||'')} · {financial?.nights} nights × {financial?.rooms} room{financial?.rooms===1?'':'s'} × {fmt(nightRate)}/night. Hotel rate is a user-adjustable assumption, not a quote.</p><div className="rate-row"><label>Test a nightly rate <div className="small-input"><span>$</span><input type="number" min="0" max="2000" value={nightRate} onChange={e=>setNightRate(Math.max(0,Number(e.target.value)||0))}/></div></label><label className="check-box"><input type="checkbox" checked={storage} onChange={e=>setStorage(e.target.checked)}/>Include storage</label></div>{storage&&<label className="storage-input">Storage scenario ($/month) <input type="number" value={storageRate} min="0" onChange={e=>setStorageRate(Math.max(0,Number(e.target.value)||0))}/></label>}
        {earlyKeys&&earlyKeys.nights>0&&<div className="early-key-compare"><div className="early-key-head"><Sparkles size={15}/><strong>Could getting keys earlier be cheaper?</strong></div><div className="early-key-prices"><div><span>Bridge stay + storage</span><strong>{fmt(earlyKeys.bridge)}</strong></div><div><span>Hypothetical extra {earlyKeys.nights}-night rent</span><strong>{fmt(earlyKeys.prorated)}</strong></div></div><p>{earlyKeys.difference>0?`If an early lease were available with daily pro-ration, its modeled cost would be ${fmt(earlyKeys.difference)} lower than the bridge.`:earlyKeys.difference<0?`The modeled bridge is ${fmt(-earlyKeys.difference)} cheaper than extra prorated rent.`:'These two modeled options cost about the same.'} Ask the landlord if early keys are possible.</p><small>{earlyKeys.notice}</small></div>}
      {financial?.nights===0&&<div className="help-chip"><Check size={15}/> This scenario assumes immediate move-in, not a confirmed available lease. Check with the property before skipping a stay.</div>}
      </div></div>
      <div className="stay-research-links"><a href={googleLocalLink('furnished short term rentals with flexible move in')} target="_blank" rel="noreferrer">Look for flexible move-in rentals <ArrowUpRight size={15}/></a><a href={googleLocalLink('extended stay hotels')} target="_blank" rel="noreferrer">Browse more extended stays <ArrowUpRight size={15}/></a><a href={`https://www.google.com/search?q=${encodeURIComponent('Hotels in '+cityName+' check in '+arrival+' check out '+(landing?.date||arrival)+' for '+groupSize(plan!.household)+' guests total fees')}`} target="_blank" rel="noopener noreferrer">Search hotels for these dates <ArrowUpRight size={15}/></a><span>Check exact dates, household occupancy and full price on provider sites. The map is not a reservation feed.</span></div><div className="stay-grid"><div className="card stay-list"><div className="stay-head"><div><strong>Nearby hotels and extended stays</strong><Caption>Mapped businesses near {effectiveWorkMode(plan)==='remote'?'your destination':'the workplace'}, not verified room offers</Caption></div><Hotel size={19}/></div>{stayPlaces.length?stayPlaces.slice(0,4).map(x=><div className="stay-item" key={x.id}><div className="stay-mini-icon"><Hotel size={16}/></div><div><strong>{x.name}</strong><span>{x.address||'Address unavailable · verify location'}</span></div><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.name+' '+cityName)}`} target="_blank" rel="noreferrer" aria-label={`View ${x.name} on Google Maps`}><ArrowUpRight size={17}/></a></div>):<p className="soft-note">No hotel records returned near this location. <a href={googleLocalLink('extended stay hotels')} target="_blank" rel="noreferrer">Search Google Maps ↗</a></p>}</div><div className="card stay-list"><div className="stay-head"><div><strong>Nearby storage businesses</strong><Caption>Listed facilities; rates and unit availability not verified</Caption></div><Truck size={19}/></div>{storagePlaces.length?storagePlaces.slice(0,4).map(x=><div className="stay-item" key={x.id}><div className="stay-mini-icon"><Truck size={16}/></div><div><strong>{x.name}</strong><span>{x.address||'Ask about month-to-month units'}</span></div><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.name+' '+cityName)}`} target="_blank" rel="noreferrer" aria-label={`View ${x.name} on Google Maps`}><ArrowUpRight size={17}/></a></div>):<p className="soft-note">No storage facilities returned here. <a href={googleLocalLink('self storage')} target="_blank" rel="noreferrer">Search Google Maps ↗</a></p>}</div></div>
      {GOOGLE&&<div className="bridge-google-map card"><div className="bridge-map-title"><strong>Hotels &amp; storage on Google Maps</strong><span>Locations near your arrival area; prices are not live</span></div><GoogleMap apiKey={GOOGLE} center={plan!.city} rentals={[]} places={[...stayPlaces,...storagePlaces]} onSelect={()=>{}}/></div>}
    </section>}
    {activeSection==='housing'&&<section className="section mova-housing-clean" id="housing">
      <SectionTitle n="03 / FIND YOUR BASE" title="Find a place that fits your life." description="A smarter starting point for finding apartments and neighborhoods that fit your life."/>
      <div className="mova-recommended-space">
       <div className="mova-recommended-space-copy">
        <span className="mova-overline"><Sparkles size={14}/> RECOMMENDED SPACE</span>
        <h3>{bedroomLabel(minBedrooms(bedroomChoice))} <span>for your move</span></h3>
        <p>Based on your household of {groupSize(plan!.household)}. A practical starting point for exploring apartment communities.</p>
       </div>
       <div className="mova-recommended-mark"><House size={28} strokeWidth={1.7}/><span>MADE FOR YOUR MOVE</span></div>
      </div>
      <RentalPreferences preferences={rentalPreferences} disabled={matchBusy}
       onChange={v=>{setRentalPreferences(v);setMatchRequested(false);setSelectedId('');lastMatchPlace.current='';}}/>
      <div className="mova-match-panel card mova-search-clean mova-match-redesign">
       <div className="mova-match-title"><div className="mova-match-icon"><Sparkles size={22}/></div>
        <div><strong>Find your Mova Match</strong><p>Real apartments and neighborhood context, ranked around what matters to you.</p></div>
       </div>
       <div className="mova-match-actions">
        <button type="button" className="primary-btn mova-match-button" disabled={matchBusy}
         onClick={()=>void runMovaMatch()}>
         {matchBusy?<LoaderCircle size={17} className="spin"/>:<Search size={17}/>}
         {matchBusy?'Finding your places…':matchRequested?'Refresh my matches':'Explore my matches'}
         {!matchBusy&&<ArrowRight size={17}/>}
        </button>
        <span className="mova-search-provider">Apartments.com listings · Google Places context</span>
       </div>
       {matchBusy&&<p role="status" className="mova-search-status">Finding apartment communities and checking nearby places…</p>}
       {matchRequested&&<div className="mova-search-summary" role="status">
        <strong>{displayRentals.length+spatialBuildings.length} apartment options</strong>
        <span>·</span><span>{spatialPois.length} nearby places explored</span>
        <span>·</span><span>{matchPlacesAvailable?'Ranked for your priorities':'Explore the communities below'}</span>
       </div>}
       {matchRequested&&matchNotice&&!matchPlacesAvailable&&<p className="mova-search-status">{matchNotice}</p>}
       {matchRequested&&<div className="mova-shortlist-strip" role="status">
        <div><Heart size={17} fill={shortlist.length?'currentColor':'none'}/><strong>{shortlist.length} shortlisted</strong>
        <span>Save your favorites, then explore what life looks like around each one.</span></div>
        <button type="button" onClick={()=>changeSection('local')} disabled={!shortlist.length}>
         Explore shortlist <ArrowRight size={15}/></button>
       </div>}
      </div>
      <div className="rental-google-toolbar mova-clean-map-toolbar">
        <div className="mova-map-toolbar-left"><span className="rental-provider-kicker"><MapPin size={14}/> APARTMENT MAP</span>
         <strong>Places worth a closer look</strong>
         <span>Drag to explore · scroll or pinch to zoom</span>
        </div>
        <div className="mova-map-toolbar-legend"><span><i className="mova-legend-dot work"/> Workplace</span><span><i className="mova-legend-dot home"/> Apartments</span><span><i className="mova-legend-dot saved"/> Saved</span></div>
       </div>
       <div className="housing-layout mova-curated-map-layout"><div className={"map-container mova-curated-map-container"+(mapExpanded?" is-expanded":"")}>
        <button type="button" className="mova-map-expand" aria-expanded={mapExpanded} aria-label={mapExpanded?"Shrink apartment map":"Expand apartment map"} onClick={()=>setMapExpanded(v=>!v)}>
         {mapExpanded?<Minimize2 size={15}/>:<Maximize2 size={15}/>} {mapExpanded?"Compact map":"Expand map"}</button>
        {GOOGLE?<GoogleMap key={cityKey+'-housing'} apiKey={GOOGLE} center={center} office={planOffice}
         rentalMode rentals={displayRentals} buildings={matchRequested?spatialBuildings.slice(0,30):[]}
         places={RENTAL_MAP_PLACES} spatialPois={RENTAL_MAP_POIS} shortlistedIds={shortlistIds}
         selected={selectedId} onSelect={setSelectedId} onShortlist={toggleApartment}/>:
         <div className="google-map-unconfigured"><MapPin size={35}/><h3>Map is unavailable</h3>
          <p>We couldn't display the interactive map right now. You can still browse the apartment list.</p></div>}
        <div className="map-bubble mova-minimal-map-bubble"><MapPin size={14}/> {matchRequested?Math.min(30,spatialBuildings.length+displayRentals.length)+' apartment options':'Your new city'} · {planOffice?'Workplace marked':'Explore your area'}</div>
       </div><div className="rental-drawer"><div className="drawer-title"><strong>Your apartment matches <span>{displayRentals.length+spatialBuildings.length+unmappedRentals.length}</span></strong><Caption>{!matchRequested?'Your recommended home size is ready':rentState==='live'?`From ${matchProvider||'Apartments.com'}`:rentState==='loading'?'Loading rentals…':rentState==='missing'?'Live listings unavailable':'Rental listings unavailable'}</Caption></div>
      {(rentState==='error'||rentState==='missing')&&rentError&&<p className="soft-note" role="alert">{rentError}</p>}
      {!matchRequested&&!matchBusy&&<div className="rentals-empty"><Sparkles size={28}/><h3>Your next home starts here</h3><p>Your home size is recommended. Choose your neighborhood priorities, then explore matches.</p></div>}
      {matchRequested&&!displayRentals.length&&!spatialBuildings.length&&!unmappedRentals.length&&<div className="rentals-empty"><House size={28}/><h3>{rentState==='missing'?'Listings temporarily unavailable':'No apartments found for these choices'}</h3><p>{rentState==='missing'?'We could not load apartment listings right now. Try again, or explore listings directly on Apartments.com.':'Try another destination or browse more options directly on Apartments.com.'}</p><a className="outline-btn" href={googleLocalLink('apartments for rent')} target="_blank" rel="noreferrer">Explore apartments on Google Maps <ArrowUpRight size={15}/></a></div>}

      {matchRequested&&unmappedRentals.length>0&&<details className="mova-discovery-list mova-missing-geo">
       <summary>Rental properties without map locations <strong>{unmappedRentals.length}</strong></summary>
       {unmappedRentals.map(u=><article className="mova-building-card mova-unmapped-card" key={u.id}>
        <div className="mova-building-info"><strong>{u.address}</strong>
         <small>{bedroomLabel(u.bedrooms)}</small>
         <a href={u.url||`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(u.address)}`} target="_blank" rel="noreferrer">{u.url?'View provider listing':'Locate address'} <ArrowUpRight size={12}/></a>
        </div>
        <div className="mova-building-price"><strong>{u.price==null?'Price not shown':fmt(u.price)+'/mo'}</strong></div>
       </article>)}
      </details>}
      {matchRequested&&!displayRentals.length&&apartmentPlaces.length>0&&<div className="apartment-explore"><strong>Explore apartment communities</strong><p>Real map locations, not active rental listings. Ask each property about current rents and availability.</p>{apartmentPlaces.slice(0,6).map(p=><a className="apartment-place-row" href={safeUrl(p.website)||googleLocalLink(p.name)} target="_blank" rel="noreferrer" key={p.id}><MapPin size={15}/><span>{p.name}</span><ArrowUpRight size={14}/></a>)}</div>}
      {matchRequested&&<SpatialBuildingCards buildings={spatialBuildings} selectedId={selectedId} onSelect={setSelectedId}
        shortlistedIds={shortlistIds} onShortlist={toggleApartment} onExploreNearby={exploreApartment}/>}
      {matchRequested&&<SpatialRentalCards rentals={spatialRentals} selectedId={selectedId}
       onSelect={id=>{setSelectedId(id);setLeaseOverride('')}} remote={effectiveWorkMode(plan)==='remote'}
        shortlistedIds={shortlistIds} onShortlist={toggleApartment} onExploreNearby={exploreApartment}/>} 
      </div></div>
      {selected&&<div className="card selected-home">
       <div><Eyebrow>CURRENT HOME TO COMPARE</Eyebrow><h3>{selected.address}</h3>
        <p>{fmt(selected.price)} / month · {selected.bedrooms??'?'} beds · {selected.source}</p>
       </div>
       <div className="home-actions">
        {canCommute(plan)&&plan!.office&&<a className="outline-btn"
         href={urlDirections(selected,plan!.office,'DRIVE')} target="_blank" rel="noreferrer">
         Google Maps directions <ExternalLink size={14}/></a>}
        {safeUrl(selected.url)&&<a className="outline-btn" href={safeUrl(selected.url)!}
         target="_blank" rel="noreferrer">See property details <ExternalLink size={14}/></a>}
       </div>
       <div className="selected-status">View property details and move-in requirements on the provider website.</div>
      <div className="selected-home-bridge">
       <div><strong>{selected.availableDate?'Listed available from '+shortDate(selected.availableDate):'Move-in availability not published'}</strong>
        <p>{selected.availableDate
         ?selected.availableDate>arrival
          ?'This rental reports availability after arrival. You may need '+(landing?.nights||0)+' night(s) of temporary lodging. Confirm the landlord date before booking.'
          :'No bridge appears necessary based on the reported date. Confirm the exact lease start and key pickup.'
         :'Ask this property for the earliest move-in date. Meanwhile, you can test a hotel and storage scenario.'}</p></div>
       <button type="button" className="outline-btn" onClick={()=>changeSection('landing')}>
        {selected.availableDate&&selected.availableDate>arrival?'Explore bridge options':'Check bridge plan'} <ArrowRight size={15}/>
       </button>
      </div></div>}
      <Trust>No neighborhood “safety score” is invented. For location-specific safety, compare official incident data and visit the area. <a href="https://cde.ucr.cjis.gov/" target="_blank" rel="noreferrer">FBI Crime Data Explorer ↗</a></Trust>
    </section>}
    {activeSection==='local'&&<section className="section mova-nearby-explorer" id="local">
     <SectionTitle n="05 / YOUR NEW NEIGHBORHOOD" title="Explore life around your favorites."
      description="Shortlist apartments first. Then choose one to see the groceries, cafés, food, fitness and essentials nearby."
      action={<span className="small-pill"><Heart size={14} fill={shortlist.length?'currentColor':'none'}/> {shortlist.length} saved</span>}/>
     <div className="mova-nearby-shortlist card">
      <div className="mova-nearby-shortlist-head">
       <div><span className="mova-overline">YOUR SHORTLIST</span><h3>Pick a home base</h3>
        <p>Tap a saved apartment to see what is around it. No extra rankings or filters.</p></div>
       <span className="mova-saved-counter">{shortlist.length} saved</span>
      </div>
      {shortlist.length?<div className="mova-nearby-shortlist-list" role="group" aria-label="Your shortlisted apartments">
       {shortlist.map(apt=><button type="button" className={"mova-nearby-apartment-chip"+(nearbyApartmentId===apt.id?" is-active":"")}
        key={apt.cityKey+'-'+apt.id} aria-pressed={nearbyApartmentId===apt.id}
        onClick={()=>{setNearbyApartmentId(apt.id);setPois([]);setLocalError('');}}>
        <span className="mova-nearby-apartment-icon"><House size={18}/></span>
        <span className="mova-nearby-apartment-label"><strong>{apt.name}</strong><small>{apt.bedLabel} · {apt.priceLabel}</small></span>
        {nearbyApartmentId===apt.id&&<Check size={17} className="mova-chip-check" aria-hidden="true"/>}
       </button>)}
      </div>:<div className="mova-nearby-empty">
       <Heart size={28}/><strong>No apartments shortlisted yet</strong>
       <p>Browse recommended apartments and tap the heart on ones you like. Your choices stay saved in this browser.</p>
       <button type="button" className="primary-btn" onClick={()=>changeSection('housing')}>
        Browse rentals <ArrowRight size={16}/></button>
      </div>}
     </div>
     {nearbyApartment&&nearbyCenter?<div className="local-card card mova-nearby-chosen">
      <div className="mova-nearby-selected-banner"><div><span className="mova-overline">EXPLORING AROUND</span>
       <h3>{nearbyApartment.name}</h3><p>{nearbyApartment.address}</p></div>
       <a href={providerHandoff(nearbyApartment.name,nearbyApartment.address,nearbyApartment.url).url} target="_blank" rel="noopener noreferrer">
        {nearbyApartment.url?'View apartment listing':'Find apartment listing'} <ExternalLink size={15}/></a>
      </div>
      <div className="category-strip" aria-label="Choose nearby place category">
       {CATEGORIES.map(x=>{const Icon=x.icon;return <button type="button" key={x.id}
        className={poiKind===x.id?'active':''} aria-pressed={poiKind===x.id}
        onClick={()=>setPoiKind(x.id)}><Icon size={16}/>{x.name}</button>})}
      </div>
      {GOOGLE&&<div className="nearby-google-map">
       <GoogleMap key={cityKey+'-nearby'} apiKey={GOOGLE} center={nearbyCenter}
        buildings={[{id:nearbyApartment.id,name:nearbyApartment.name,address:nearbyApartment.address,
         lat:nearbyApartment.lat,lon:nearbyApartment.lon,bedRange:nearbyApartment.bedLabel,
         rentRange:nearbyApartment.priceLabel,source:'RealtyAPI',status:'Building range only',
         url:nearbyApartment.url}]}
        rentals={[]} places={pois} selected={nearbyApartmentId} onSelect={()=>{}}/></div>}
      {poiBusy?<div className="loading-content"><LoaderCircle className="spin"/> Finding places around this apartment…</div>:
       localError?<div className="soft-note" role="alert">{localError}</div>:
       pois.length?<div className="local-grid mova-nearby-places-grid">{pois.slice(0,9).map(x=><article className="local-place mova-nearby-place-card" key={x.id}>
        <div className="mova-nearby-brand-mark" aria-hidden="true"><span>{x.name.trim().slice(0,1).toUpperCase()}</span><NearbyIcon size={13}/></div>
        <div className="mova-nearby-place-info">
         <span className="mova-nearby-place-category">{CATEGORIES.find(c=>c.id===poiKind)?.name||'Nearby place'}</span>
         <strong>{x.name}</strong>
         <span>{haversine(x,nearbyCenter).toFixed(1)} km straight-line · {x.address||'Address unavailable — verify on Google Maps'}</span>
        </div>
        <a className="mova-nearby-maps-link" href={safeUrl(x.website)||'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(x.name+' '+cityName)}
         target="_blank" rel="noopener noreferrer" aria-label={'View '+x.name+' on Google Maps'}>Google Maps <ExternalLink size={14}/></a>
       </article>)}</div>:
       <p className="soft-note">No places returned for this category around the selected apartment. Try another category.</p>}
      <div className="local-footer"><Info size={15}/> Results around {nearbyApartment.name} come from {poiSource||'the location provider'}; verify opening hours and details.</div>
     </div>:shortlist.length?<div className="mova-nearby-prompt"><MapPin size={22}/>
      <div><strong>Select one of your saved apartments above</strong><p>We'll show places around that specific location, not the whole city.</p></div>
     </div>:null}
    </section>}
    {activeSection==='money'&&<section className="section" id="money"><SectionTitle n="06 / KNOW YOUR NUMBERS" title="Your moving budget, clearly explained." description="A what-if budget that responds to your household, selected rental, pay assumptions and timeline."/>
     <div className="card tax-card"><div className="tax-head"><div><strong>Estimated take-home pay (2026 tax assumptions)</strong><p>Choose the state where you work. Destination and employment state can differ. Defaults to a single filer.</p></div><a href="https://www.irs.gov/newsroom/working-families-tax-cuts-individuals-and-workers" target="_blank" rel="noreferrer">IRS 2026 rules ↗</a></div>
      <div className="tax-controls"><label>Work state <select value={taxState} onChange={e=>setTaxPrefs(v=>({...v,state:e.target.value,stateOverride:''}))}><option value="">Select state</option>{Object.entries(STATES).sort((a,b)=>a[1].localeCompare(b[1])).map(([code,name])=><option value={code} key={code}>{name}</option>)}</select></label>
       <label>Filing assumption <select value={taxPrefs.filing} onChange={e=>setTaxPrefs(v=>({...v,filing:e.target.value as FilingStatus}))}><option value="single">Single filer</option><option value="joint">Married filing jointly</option><option value="head">Head of household</option></select></label>
       <label>Monthly other paycheck deductions (USD) <input type="number" min="0" max="100000" value={taxPrefs.monthlyDeductions} onChange={e=>setTaxPrefs(v=>({...v,monthlyDeductions:e.target.value}))}/></label>
       <label>Annual state tax override (USD, optional) <input type="number" min="0" value={taxPrefs.stateOverride} onChange={e=>setTaxPrefs(v=>({...v,stateOverride:e.target.value}))} placeholder="Use if state not modeled"/></label>
       <label className="tax-fica"><input type="checkbox" checked={taxPrefs.ficaExempt} onChange={e=>setTaxPrefs(v=>({...v,ficaExempt:e.target.checked}))}/> Payroll FICA exempt (only if confirmed)</label>
      </div>
      {taxResult?<><div className="tax-breakdown"><span>Gross annual <strong>{fmt(taxResult.gross)}</strong></span><span>Federal annual <strong>−{fmt(taxResult.federal)}</strong></span><span>FICA annual <strong>−{fmt(taxResult.payroll)}</strong></span><span>State annual <strong>{taxResult.stateTax===null?'Not modeled':'−'+fmt(taxResult.stateTax)}</strong></span><span>Estimated net/month <strong>{fmt(taxResult.monthlyNet??taxResult.netBeforeState)}{taxResult.monthlyNet===null?' (upper bound)':''}</strong></span></div><p className="tax-disclaimer">{taxResult.warning} Local taxes, benefits, cross-state sourcing, credits, FICA eligibility and personal circumstances can alter take-home pay.</p></>:<p className="tax-disclaimer">Check the salary and tax inputs. We cannot calculate the current estimate.</p>}
     </div>
     <div className="money-grid"><div className="card monthly-card"><Eyebrow>ESTIMATED MONTHLY BUDGET</Eyebrow><div className={`money-hero ${(financial?.left||0)<0?'negative':''}`}>{fmt(financial?.left||0)} <span>estimated remaining / month</span></div><div className="pay-track"><div style={{width:`${Math.min(100,Math.max(0,(financial?.expenses||0)/Math.max(1,financial?.net||1)*100))}%`}}/></div><div className="pay-hint">{fmt(financial?.expenses||0)} modeled expenses from {fmt(financial?.net||0)} estimated monthly pay (see tax assumptions above)</div><MoneyRow name="Rent" value={rent} sub={selected?'Listing asking rent':'Salary-derived illustration'}/><MoneyRow name="Groceries" value={financial?.groceries||0} sub={`${groupSize(plan!.household)} household members · estimate`}/><MoneyRow name="Utilities" value={financial?.utilities||0} sub="Planning assumption"/><MoneyRow name="Local transport" value={financial?.localTravel||0} sub="Planning assumption"/><MoneyRow name="Other essentials" value={financial?.other||0} sub="Planning assumption"/></div><div className="card upfront-card"><Eyebrow>ESTIMATED UPFRONT MOVING COSTS</Eyebrow><div className="upfront-number">{fmt(financial?.upfront||0)}</div><p>Illustrative amount before flights; compare actual fares separately. No hidden provider quotes.</p><MoneyRow name="First month's rent" value={rent}/><MoneyRow name="Security deposit" value={rent} sub="Assumed 1× rent; local rules may differ"/><MoneyRow name="Temporary stay" value={financial?.stay||0} sub={`${financial?.nights} nights · ${financial?.rooms} modeled rooms`}/><MoneyRow name="Storage" value={financial?.storage||0} sub="Only when selected"/><MoneyRow name="Moving & setup" value={financial?.moving||0} sub={movingQuote!==null?'Your manually entered estimate; not provider-verified':suggestedMovingAllowance!==null?'MOVA 2026 cross-country category midpoint; not a quote':'MOVA planning allowance; not a quote'}/><div className="upfront-tip"><Info size={17}/> Actual state/local taxes, insurance, parking, rental fees, debts and other charges can differ from this model. Compare real quotes before spending.</div></div></div>
    </section>}
    </div></div>
     <footer><div className="footer-brand">mova<span>.</span></div><p>Real places where available. Every estimate labeled. Built for the messy part between accepting the job and feeling at home.</p><span className="app-version">MOVA v0.14.8 · Apartment shortlist + Google Maps</span><button onClick={()=>window.scrollTo({top:0,behavior:'smooth'})}>Back to top ↑</button></footer>
   </>}
  </main>
  {showPlanning&&<AskMovaChat open={chatOpen} onToggle={()=>setChatOpen(v=>!v)} history={chatMessages} busy={aiBusy} question={question} onQuestion={setQuestion} onAsk={ask}/>}
 </div>;
}
