import {NextRequest,NextResponse} from 'next/server';
import {isCoordinate,fail} from '@/lib/net';
export const runtime='nodejs';

/** Compatibility route for older callers. MOVA now searches Google Places (New)
 * in the already authenticated Maps JavaScript client after Find My Mova is clicked.
 * Do NOT forward older searches to the unstable Overpass public demo servers.
 */
export async function GET(req:NextRequest){
 const p=req.nextUrl.searchParams,lat=Number(p.get('lat')),lon=Number(p.get('lon'));
 if(!p.has('lat')||!p.has('lon')||!isCoordinate(lat,lon))
   return fail('Valid city coordinates required.');
 return NextResponse.json({status:'replaced',source:'Google Places (New)',
   pois:[],message:'MOVA Match now uses Google Places (New) through the browser Maps JavaScript library. Refresh the Rentals page.'},
   {status:410,headers:{'Cache-Control':'no-store'}});
}
