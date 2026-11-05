import {NextRequest,NextResponse} from 'next/server';
import {cached,fail,isCoordinate,safeNumber} from '@/lib/net';
import type {SpatialPoi} from '@/lib/spatial-accessibility';
import {SPATIAL_CATEGORIES} from '@/lib/spatial-accessibility';

export const runtime='nodejs';
type Kind=keyof typeof SPATIAL_CATEGORIES;
type Element={type:'node'|'way'|'relation';id:number;lat?:number;lon?:number;
  center?:{lat:number;lon:number};tags?:Record<string,string>};
const FILTERS:Record<Kind,string[]>={
 shopping:['["shop"~"^(mall|department_store|supermarket|general)$"]'],
 grocery:['["shop"~"^(supermarket|grocery|convenience|greengrocer)$"]'],
 food:['["amenity"~"^(restaurant|cafe|fast_food|food_court)$"]'],
 healthcare:['["amenity"~"^(hospital|clinic|doctors|pharmacy|dentist)$"]'],
 transit:['["public_transport"~"^(station|platform|stop_position)$"]','["railway"~"^(station|tram_stop|subway_entrance)$"]','["highway"="bus_stop"]'],
 nightlife:['["amenity"~"^(bar|nightclub|cinema|pub)$"]'],
 parks:['["leisure"~"^(park|dog_park|nature_reserve)$"]'],
 schools:['["amenity"~"^(school|kindergarten|college)$"]'],
 fitness:['["leisure"~"^(fitness_centre|sports_centre)$"]','["sport"="fitness"]'],
 community:['["amenity"~"^(community_centre|library|arts_centre)$"]'],
 pet_services:['["amenity"="veterinary"]','["shop"="pet"]']
};
const ENDPOINTS=['https://overpass.kumi.systems/api/interpreter','https://overpass-api.de/api/interpreter'];
export function kindFor(tags:Record<string,string>):Kind[]{
 const all:Kind[]=[];
 if(/^(mall|department_store|general)$/.test(tags.shop||''))all.push('shopping');
 if(/^(supermarket|grocery|convenience|greengrocer)$/.test(tags.shop||''))all.push('grocery');
 if(/^(restaurant|cafe|fast_food|food_court)$/.test(tags.amenity||''))all.push('food');
 if(/^(hospital|clinic|doctors|pharmacy|dentist)$/.test(tags.amenity||''))all.push('healthcare');
 if(tags.public_transport||/^(station|tram_stop|subway_entrance)$/.test(tags.railway||'')||tags.highway==='bus_stop')all.push('transit');
 if(/^(bar|nightclub|cinema|pub)$/.test(tags.amenity||''))all.push('nightlife');
 if(/^(park|dog_park|nature_reserve)$/.test(tags.leisure||''))all.push('parks');
 if(/^(school|kindergarten|college)$/.test(tags.amenity||''))all.push('schools');
 if(/^(fitness_centre|sports_centre)$/.test(tags.leisure||'')||tags.sport==='fitness')all.push('fitness');
 if(/^(community_centre|library|arts_centre)$/.test(tags.amenity||''))all.push('community');
 if(tags.amenity==='veterinary'||tags.shop==='pet')all.push('pet_services');
 return all;
}
/** One bounded OSM query for the *selected* categories, not one paid query per apartment. */
export function spatialQuery(lat:number,lon:number,radius:number,kinds:Kind[]):string{
 const around='(around:'+radius+','+lat.toFixed(5)+','+lon.toFixed(5)+')';
 const filters=new Set(kinds.flatMap(k=>FILTERS[k]));
 return '[out:json][timeout:20];('+[...filters].map(f=>'nwr'+around+f+';').join('')+');out center 2800;';
}
export function parseSpatialElements(elements:Element[],kinds:Kind[]):SpatialPoi[]{
 const allowed=new Set(kinds),unique=new Set<string>(),out:SpatialPoi[]=[];
 for(const el of elements){
  const latitude=el.lat??el.center?.lat,longitude=el.lon??el.center?.lon;
  if(latitude===undefined||longitude===undefined||!isCoordinate(latitude,longitude))continue;
  for(const kind of kindFor(el.tags||{})){
   if(!allowed.has(kind))continue;
   const key=kind+':'+el.type+':'+el.id;if(unique.has(key))continue;unique.add(key);
   out.push({id:'osm:'+el.type+'/'+el.id,kind,lat:latitude,lon:longitude,
     name:(el.tags?.name||'').slice(0,160)||undefined,source:'OpenStreetMap'});
  }
 }
 return out;
}
export async function GET(req:NextRequest){
 const p=req.nextUrl.searchParams,lat=Number(p.get('lat')),lon=Number(p.get('lon'));
 if(!p.has('lat')||!p.has('lon')||!isCoordinate(lat,lon))return fail('Valid POI search coordinates required.');
 const kinds=[...new Set((p.get('kinds')||'').split(',').filter(k=>k in FILTERS))].slice(0,5) as Kind[];
 if(!kinds.length)return NextResponse.json({status:'not_needed',source:'OpenStreetMap',
   pois:[],queriedKinds:[],radiusKm:0,notice:'No POI preferences selected.'});
 const radius=Math.round(safeNumber(p.get('radius'),3000,18000,14000));
 const query=spatialQuery(lat,lon,radius,kinds);
 try{
  const response=await cached('spatial:osm:v1:'+lat.toFixed(2)+':'+lon.toFixed(2)+':'+radius+':'+kinds.join(','),
   30*60*1000,async()=>{
    let failure:unknown;
    for(const endpoint of ENDPOINTS){
     const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),20000);
     try{
      const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',
        'User-Agent':'MovaSpatialMatch/1.0 (OSM attribution in UI)'},body:new URLSearchParams({data:query}),
        signal:ctrl.signal,cache:'no-store'});
      if(!r.ok)throw new Error('Open geographic data service '+r.status);
      const payload=await r.json() as {elements?:Element[]};
      if(!Array.isArray(payload.elements))throw new Error('Invalid POI data');
      return payload;
     }catch(e){failure=e}
     finally{clearTimeout(timer)}
    }
    throw failure||new Error('POI service unavailable');
   }) as {elements:Element[]};
  const pois=parseSpatialElements(response.elements,kinds);
  return NextResponse.json({status:'live',source:'OpenStreetMap',
   pois,queriedKinds:kinds,radiusKm:radius/1000,
   notice:'Mapped OpenStreetMap places; coverage and completeness vary by neighborhood.'},
   {headers:{'Cache-Control':'public,max-age=900'}});
 }catch{
  return NextResponse.json({status:'unavailable',source:'OpenStreetMap',pois:[],queriedKinds:[],
   radiusKm:radius/1000,notice:'Open spatial data is temporarily unavailable; property search still works.'},
   {headers:{'Cache-Control':'no-store'}});
 }
}
