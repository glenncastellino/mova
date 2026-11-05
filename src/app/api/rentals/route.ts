import {NextRequest,NextResponse} from 'next/server';
import {fetchApartmentsRealtyListings} from '@/lib/apartments-realtyapi';
import {fail,isCoordinate} from '@/lib/net';
import {validBedroomChoice,type BedroomChoice} from '@/lib/bedrooms';

export const runtime='nodejs';

/** MOVA's rental discovery source is Apartments.com through RealtyAPI.
 * Bedroom count is recommended from the household plan, not manually selected.
 * Price ranges are provider-advertised community ranges, not unit-specific quotes.
 */
export async function GET(req:NextRequest){
 const p=req.nextUrl.searchParams;
 if(p.get('status')==='1')return NextResponse.json({
  source:'RealtyAPI',provider:'Apartments.com',searchMode:'location',
  configured:Boolean(process.env.REALTYAPI_KEY)&&process.env.REALTYAPI_DISABLED!=='true',
  unitDetailsEnabled:false
 },{headers:{'Cache-Control':'no-store'}});
 const lat=Number(p.get('lat')),lon=Number(p.get('lon'));
 if(!p.has('lat')||!p.has('lon')||!isCoordinate(lat,lon))
  return fail('Valid destination city coordinates required.',400);
 const city=(p.get('city')||'').trim().slice(0,120);
 if(!city)return fail('Destination city is required.',400);
 if(!process.env.REALTYAPI_KEY||process.env.REALTYAPI_DISABLED==='true')
  return NextResponse.json({status:'not_configured',source:'RealtyAPI',provider:'Apartments.com',
   listings:[],buildings:[],unmapped:[],message:'RealtyAPI is not connected to the Cloudflare Worker.'},
   {headers:{'Cache-Control':'no-store'}});
 const choice:BedroomChoice=validBedroomChoice(p.get('bedroomChoice'))?
  p.get('bedroomChoice') as BedroomChoice:'1';
 try{
  const data=await fetchApartmentsRealtyListings(city,choice);
  return NextResponse.json({
   status:'live',source:'RealtyAPI',provider:'Apartments.com',
   searchMode:'location',bedroomChoice:choice,
   listings:data.listings,buildings:data.buildings,unmapped:data.unmapped,
   diagnostics:data.diagnostics,updatedAt:new Date().toISOString(),
   notice:'Apartment communities and advertised rental ranges from Apartments.com. Open each property for floorplans, current prices and availability.'
  },{headers:{'Cache-Control':'no-store'}});
 }catch{
  return fail('Apartments.com listings could not load. Please try again.',502,
   {code:'APARTMENTS_UPSTREAM',source:'RealtyAPI',provider:'Apartments.com'});
 }
}
