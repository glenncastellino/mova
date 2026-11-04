import {NextRequest,NextResponse} from 'next/server';
import {cached,fail,isCoordinate} from '@/lib/net';
import type {MatchPoi} from '@/lib/mova-match';

export const runtime='nodejs';
type Element={type:'node'|'way'|'relation';id:number;lat?:number;lon?:number;
  center?:{lat:number;lon:number};tags?:Record<string,string>};
const ENDPOINTS=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'];
const KIND_FILTERS:Record<MatchPoi['kind'],string[]>={
  transit:['["public_transport"]','["railway"~"^(station|tram_stop|halt|subway_entrance)$"]','["highway"="bus_stop"]'],
  grocery:['["shop"~"^(supermarket|grocery|greengrocer|convenience)$"]'],
  healthcare:['["amenity"~"^(hospital|clinic|doctors|pharmacy)$"]'],
  food:['["amenity"~"^(restaurant|cafe)$"]'],
  nightlife:['["amenity"~"^(bar|nightclub|cinema)$"]'],
  parks:['["leisure"~"^(park|dog_park)$"]'],
  schools:['["amenity"~"^(school|kindergarten)$"]'],
  fitness:['["leisure"~"^(fitness_centre|sports_centre)$"]','["shop"="fitness"]'],
  community:['["amenity"~"^(library|community_centre)$"]'],
  pet_services:['["amenity"="veterinary"]','["shop"="pet"]','["leisure"="dog_park"]']
};
const VALID=new Set<string>(Object.keys(KIND_FILTERS));
function queryFor(lat:number,lon:number,radius:number,kinds:MatchPoi['kind'][]){
  const p=`(around:${radius},${lat.toFixed(5)},${lon.toFixed(5)})`;
  const filters=new Set(kinds.flatMap(k=>KIND_FILTERS[k]));
  return '[out:json][timeout:16];('+[...filters].map(f=>`nwr${p}${f};`).join('')+');out center 2000;';
}
function classify(t:Record<string,string>):Array<MatchPoi['kind']>{
  const out:MatchPoi['kind'][]=[];
  const add=(k:MatchPoi['kind'])=>{if(!out.includes(k))out.push(k)};
  if(['supermarket','grocery','greengrocer','convenience'].includes(t.shop))add('grocery');
  if(['restaurant','cafe'].includes(t.amenity))add('food');
  if(['bar','nightclub','cinema'].includes(t.amenity))add('nightlife');
  if(['hospital','clinic','doctors','pharmacy'].includes(t.amenity))add('healthcare');
  if(['school','kindergarten'].includes(t.amenity))add('schools');
  if(['library','community_centre'].includes(t.amenity))add('community');
  if(['park','dog_park'].includes(t.leisure))add('parks');
  if(['fitness_centre','sports_centre'].includes(t.leisure)||t.shop==='fitness')add('fitness');
  if(t.amenity==='veterinary'||t.shop==='pet'||t.leisure==='dog_park')add('pet_services');
  if(t.public_transport||['station','tram_stop','halt','subway_entrance'].includes(t.railway)||t.highway==='bus_stop')add('transit');
  return out;
}
function normalizeOpenPoi(elements:Element[]):MatchPoi[]{
  const result:MatchPoi[]=[];const seen=new Set<string>();
  for(const x of elements){
    const lat=x.lat??x.center?.lat,lon=x.lon??x.center?.lon;
    if(lat===undefined||lon===undefined||!isCoordinate(lat,lon))continue;
    const tags=x.tags||{};
    for(const kind of classify(tags)){
      const id=`${x.type}/${x.id}:${kind}`;
      if(seen.has(id))continue;seen.add(id);
      result.push({id,lat,lon,kind,name:tags.name});
    }
  }
  return result;
}
export async function GET(req:NextRequest){
  const p=req.nextUrl.searchParams,lat=Number(p.get('lat')),lon=Number(p.get('lon'));
  if(!p.has('lat')||!p.has('lon')||!isCoordinate(lat,lon))return fail('Valid city coordinates required.');
  const radius=12000;
  const kinds=[...new Set((p.has('kinds')?(p.get('kinds')||''):'grocery,healthcare,transit,food,parks').split(',').filter(k=>VALID.has(k)))].slice(0,5) as MatchPoi['kind'][];
  if(!kinds.length)return NextResponse.json({status:'not_needed',source:'OpenStreetMap contributors',pois:[],interiorRadiusKm:8,notice:'No amenity categories selected; proximity ranking needs no POI query.'});
  try{
    const source=await cached(`mova:area:${lat.toFixed(2)}:${lon.toFixed(2)}:${radius}:${kinds.join(',')}`,6*60*60*1000,async()=>{
      const query=queryFor(lat,lon,radius,kinds);
      let lastError:unknown;
      for(const endpoint of ENDPOINTS){
        const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),19000);
        try{
          const response=await fetch(endpoint,{method:'POST',
            headers:{'Content-Type':'application/x-www-form-urlencoded','User-Agent':'Mova/0.14 (open geographic discovery)'},
            body:new URLSearchParams({data:query}),signal:ctrl.signal,cache:'no-store'});
          if(!response.ok)throw new Error('Overpass '+response.status);
          const raw=await response.json() as {elements?:Element[]};
          if(!Array.isArray(raw.elements))throw new Error('Invalid open POI response');
          return normalizeOpenPoi(raw.elements);
        }catch(e){lastError=e}finally{clearTimeout(timer)}
      }
      throw lastError;
    });
    return NextResponse.json({status:'live',source:'OpenStreetMap contributors (ODbL)',pois:source,
      radiusKm:radius/1000,interiorRadiusKm:8,
      notice:'Only selected categories inside an 8 km scoring area are mapped. Distances are straight-line; local coverage may be incomplete.'},
      {headers:{'Cache-Control':'public,max-age=900'}});
  }catch{
    return NextResponse.json({status:'unavailable',source:'OpenStreetMap contributors',
      pois:[],radiusKm:radius/1000,interiorRadiusKm:8,
      notice:'Open location data is temporarily unavailable; apartment buildings can still be explored, but amenity scores remain unknown.'},
      {status:200,headers:{'Cache-Control':'no-store'}});
  }
}
