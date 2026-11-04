import {NextRequest,NextResponse} from 'next/server';
import {cached,fail,isCoordinate} from '@/lib/net';
import type {MatchPoi} from '@/lib/mova-match';

export const runtime='nodejs';
type Element={type:'node'|'way'|'relation';id:number;lat?:number;lon?:number;
  center?:{lat:number;lon:number};tags?:Record<string,string>};
const ENDPOINTS=['https://overpass.kumi.systems/api/interpreter','https://overpass-api.de/api/interpreter'];
// One city-level open-data request, never one paid Google Places call per home.
function queryFor(lat:number,lon:number,radius:number){
  const p=`(around:${radius},${lat.toFixed(5)},${lon.toFixed(5)})`;
  return '[out:json][timeout:23];('+[
    `nwr${p}["shop"~"^(supermarket|grocery|greengrocer|convenience)$"];`,
    `nwr${p}["amenity"~"^(restaurant|cafe|bar|nightclub|cinema|hospital|clinic|doctors|pharmacy|school|kindergarten|library|community_centre|veterinary)$"];`,
    `nwr${p}["leisure"~"^(park|dog_park|fitness_centre|sports_centre)$"];`,
    `nwr${p}["shop"~"^(pet|fitness)$"];`,
    `nwr${p}["public_transport"~"^(station|platform|stop_position)$"];`,
    `nwr${p}["railway"~"^(station|tram_stop|halt|subway_entrance)$"];`,
    `nwr${p}["highway"="bus_stop"];`,
  ].join('')+')out center 3500;';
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
export function normalizeOpenPoi(elements:Element[]):MatchPoi[]{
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
  const radius=18000;
  try{
    const source=await cached(`mova:area:${lat.toFixed(2)}:${lon.toFixed(2)}:${radius}`,6*60*60*1000,async()=>{
      const query=queryFor(lat,lon,radius);
      let lastError:unknown;
      for(const endpoint of ENDPOINTS){
        const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),27000);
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
      radiusKm:radius/1000,interiorRadiusKm:14,
      notice:'Incomplete map coverage is possible. Distances are straight-line; no Google Places data is used for ranking.'},
      {headers:{'Cache-Control':'public,max-age=900'}});
  }catch{
    return NextResponse.json({status:'unavailable',source:'OpenStreetMap contributors',
      pois:[],radiusKm:radius/1000,interiorRadiusKm:14,
      notice:'Open location data is temporarily unavailable. No amenity score is inferred.'},
      {status:200,headers:{'Cache-Control':'no-store'}});
  }
}
