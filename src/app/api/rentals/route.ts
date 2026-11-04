import {NextRequest,NextResponse} from "next/server";
import {fail,safeNumber,isCoordinate} from "@/lib/net";
import {fetchZillowRealtyListings} from "@/lib/zillow-realtyapi";
import {haversine} from "@/lib/planning";

export const runtime="nodejs";

export async function GET(req:NextRequest){
 const p=req.nextUrl.searchParams,lat=Number(p.get("lat")),lon=Number(p.get("lon"));
 // Safe runtime health check: never exposes or sends API keys and uses zero provider credits.
 if(p.get("status")==="1")return NextResponse.json({source:"RealtyAPI",provider:"Zillow",searchMode:process.env.ZILLOW_SEARCH_MODE==='coordinates'?'coordinates':'ai',
   configured:Boolean(process.env.REALTYAPI_KEY)&&process.env.REALTYAPI_DISABLED!=='true',
   unitDetailsEnabled:process.env.REALTYAPI_DETAILS_ENABLED==='true'},
   {headers:{"Cache-Control":"no-store"}});
 if(!p.has("lat")||!p.has("lon")||!isCoordinate(lat,lon))
   return fail("Valid search coordinates required.");
 // RealtyAPI is the ONLY rental provider. The map key is NOT an apartment-listing feed.
 // A deliberate Find My Mova click triggers at most one cached search request.
 if(!process.env.REALTYAPI_KEY||process.env.REALTYAPI_DISABLED==='true')
   return NextResponse.json({status:"not_configured",source:"RealtyAPI",listings:[],buildings:[],
     message:"RealtyAPI is not connected to this Cloudflare Worker. Add REALTYAPI_KEY as a runtime Secret in Worker Settings → Variables and Secrets, then deploy. Google Maps does not supply rental listings."},
     {headers:{"Cache-Control":"no-store"}});
 const city=(p.get("city")||"").trim().slice(0,120);
 if(!city)return fail("City required for RealtyAPI listings.");
 const bedrooms=Math.round(safeNumber(p.get("bedrooms"),0,9,1));
 const maxRent=p.has("maxRent")?safeNumber(p.get("maxRent"),400,50000,2000):null;
 try{
   const result=await fetchZillowRealtyListings({location:city,lat,lon,minimumBedrooms:bedrooms,maxRent,mode:process.env.ZILLOW_SEARCH_MODE==='coordinates'?'coordinates':'ai'});
   const listings=result.listings.filter(r=>haversine(r,{lat,lon})<=22).slice(0,60);
   const buildings=result.buildings.filter(b=>haversine(b,{lat,lon})<=22).slice(0,80);
   return NextResponse.json({status:"live",source:"RealtyAPI",provider:"Zillow",searchMode:result.searchMode,listings,
     buildings,checkedBuildings:result.checkedBuildings,marketSearchCount:result.searchCount,
     updatedAt:new Date().toISOString(),
     notice:"Zillow rental results supplied through RealtyAPI. Results show the advertised asking price when provided; open a listing to check current terms."},
     {headers:{"Cache-Control":"no-store"}});
 }catch{
   return fail("Zillow rental search failed. Verify the RealtyAPI API quota and the Zillow AI search response.",502,{code:"ZILLOW_UPSTREAM",source:"RealtyAPI",provider:"Zillow"});
 }
}
