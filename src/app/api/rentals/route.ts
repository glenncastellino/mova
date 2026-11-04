import {NextRequest,NextResponse} from "next/server";
import {cached,fail,requestJson,safeNumber,isCoordinate} from "@/lib/net";
import type {Rental} from "@/lib/types";
import {fetchRealtyListings} from "@/lib/realtyapi";
import {haversine} from "@/lib/planning";
export const runtime="nodejs";
export async function GET(req:NextRequest){
  const p=req.nextUrl.searchParams,lat=Number(p.get("lat")),lon=Number(p.get("lon"));
  if(!p.has("lat")||!p.has("lon")||!isCoordinate(lat,lon))return fail("Valid search coordinates required.");
  // RealtyAPI is opt-in. Search consumes one credit and validates at most four buildings.
  // A building's rentRange is discovery only, never advertised as an available unit rent.
  if(process.env.REALTYAPI_ENABLED==='true'&&process.env.REALTYAPI_KEY){
    const city=(p.get("city")||"").trim().slice(0,120);
    if(!city)return fail("City required for RealtyAPI listings.");
    const bedrooms=Math.round(safeNumber(p.get("bedrooms"),0,9,1));
    const maxRent=p.has("maxRent")?safeNumber(p.get("maxRent"),400,50000,2000):null;
    try{
      const result=await fetchRealtyListings({location:city,lat,lon,minimumBedrooms:bedrooms,maxRent});
      const listings=result.listings.filter(r=>Math.hypot(r.lat-lat,r.lon-lon)<1.0).slice(0,60);
      const buildings=result.buildings.filter(b=>haversine(b,{lat,lon})<=22).slice(0,80);
      return NextResponse.json({status:"live",source:"RealtyAPI",listings,
        buildings,checkedBuildings:result.checkedBuildings,
        marketSearchCount:result.searchCount,updatedAt:new Date().toISOString(),
        notice:"RealtyAPI building rent ranges are for discovery, not confirmed individual unit prices. Unit price and availability are unknown until verified; nearby buildings remain explorable."},
        {headers:{"Cache-Control":"private,max-age=300"}});
    }catch{return fail("RealtyAPI unavailable or returned an unsupported response. Check credentials and quota.",502,{code:"REALTY_UPSTREAM"});}
  }
  if(!process.env.RENTCAST_API_KEY)return NextResponse.json({status:"not_configured",source:"RentCast",listings:[],message:"Connect RENTCAST_API_KEY to search real US rental listings. No invented listings are shown."});
  const limit=Math.round(safeNumber(p.get("limit"),1,60,36));const radius=safeNumber(p.get("radius"),1,30,12);
  const url=new URL("https://api.rentcast.io/v1/listings/rental/long-term");
  for(const [k,v] of Object.entries({latitude:String(lat),longitude:String(lon),radius:String(radius),status:"Active",limit:String(limit)}))url.searchParams.set(k,v);
  try{
    const arr=await cached(`rental:${lat.toFixed(3)}:${lon.toFixed(3)}:${radius}:${limit}`,15*60*1000,()=>requestJson(url.toString(),{"Accept":"application/json","X-Api-Key":process.env.RENTCAST_API_KEY!},14000)) as Array<Record<string,unknown>>;
    if(!Array.isArray(arr))return fail("Unexpected rental provider response",502);
    const listings:Rental[]=arr.filter(x=>Number(x.price)>0&&Number.isFinite(Number(x.latitude))&&Number.isFinite(Number(x.longitude))&&x.status==="Active").map(x=>({
      id:String(x.id),address:String(x.formattedAddress||"Address not available"),lat:Number(x.latitude),lon:Number(x.longitude),price:Number(x.price),bedrooms:Number.isFinite(Number(x.bedrooms))&&x.bedrooms!=null?Number(x.bedrooms):null,bathrooms:Number.isFinite(Number(x.bathrooms))&&x.bathrooms!=null?Number(x.bathrooms):null,sqft:x.squareFootage!=null?Number(x.squareFootage):null,source:"RentCast",status:String(x.status),lastSeen:typeof x.lastSeenDate==="string"?x.lastSeenDate:undefined,agent:(x.listingAgent as {name?:string}|undefined)?.name,contact:(x.listingAgent as {phone?:string}|undefined)?.phone,availableDate:typeof x.availableDate==="string"&&/^\d{4}-\d{2}-\d{2}/.test(x.availableDate)?x.availableDate.slice(0,10):undefined
    }));
    return NextResponse.json({status:"live",source:"RentCast",listings,updatedAt:new Date().toISOString(),notice:"Provider-listed rents only. Fees, deposits, availability and lease terms must be verified."},{headers:{"Cache-Control":"public,max-age=300"}});
  }catch{return fail("Rental API unavailable. Verify RentCast credentials and API quota.",502,{code:"RENTALS_UPSTREAM"})}
}
