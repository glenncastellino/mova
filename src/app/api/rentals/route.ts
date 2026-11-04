import {NextRequest,NextResponse} from "next/server";
import {fail,safeNumber,isCoordinate} from "@/lib/net";
import {fetchZillowRealtyListings,makeZillowAiPrompt,type ZillowSearchMode} from "@/lib/zillow-realtyapi";
import {haversine} from "@/lib/planning";

export const runtime="nodejs";

export async function GET(req:NextRequest){
 const p=req.nextUrl.searchParams,lat=Number(p.get("lat")),lon=Number(p.get("lon"));
 if(p.get("status")==="1")return NextResponse.json({source:"RealtyAPI",provider:"Zillow",
   searchMode:process.env.ZILLOW_SEARCH_MODE==='coordinates'?'coordinates':'ai',
   configured:Boolean(process.env.REALTYAPI_KEY)&&process.env.REALTYAPI_DISABLED!=='true',
   unitDetailsEnabled:process.env.REALTYAPI_DETAILS_ENABLED==='true'},
   {headers:{"Cache-Control":"no-store"}});
 if(!p.has("lat")||!p.has("lon")||!isCoordinate(lat,lon))
   return fail("Valid destination city coordinates required.");
 if(!process.env.REALTYAPI_KEY||process.env.REALTYAPI_DISABLED==='true')
   return NextResponse.json({status:"not_configured",source:"RealtyAPI",provider:"Zillow",
     listings:[],buildings:[],unmapped:[],
     message:"The RealtyAPI secret is unavailable in the Cloudflare Worker."},
     {headers:{"Cache-Control":"no-store"}});
 const city=(p.get("city")||"").trim().slice(0,120);
 if(!city)return fail("Destination city is required.");
 const bedrooms=Math.round(safeNumber(p.get("bedrooms"),0,9,1));
 // Explicitly selected search method; never make a surprise paid second search.
 const mode:ZillowSearchMode=p.get("mode")==="coordinates"?'coordinates':
   p.get("mode")==="ai"?'ai':
   process.env.ZILLOW_SEARCH_MODE==='coordinates'?'coordinates':'ai';
 try{
   const result=await fetchZillowRealtyListings({location:city,lat,lon,
     minimumBedrooms:bedrooms,maxRent:null,mode});
   // City-centric, not an arbitrary 22 km radius around the OFFICE.
   const inArea=(r:{lat:number;lon:number})=>haversine(r,{lat,lon})<=60;
   const listings=result.listings.filter(inArea).slice(0,60);
   const buildings=result.buildings.filter(inArea).slice(0,80);
   const outside=result.listings.length+result.buildings.length-listings.length-buildings.length;
   const diagnostic={...result.diagnostics,excludedOutsideArea:outside,
     shown:listings.length+buildings.length,unmapped:result.unmapped.length};
   const note=diagnostic.providerCount===0?
     "Zillow returned no properties for this search. Try the location search method.":
     !listings.length&&!buildings.length&&!result.unmapped.length?
     "Zillow returned results, but none met the parsing, bedroom or map-area requirements.":
     "Zillow listings loaded. The map fits the returned locations; properties without coordinates appear separately.";
   return NextResponse.json({status:"live",source:"RealtyAPI",provider:"Zillow",
     searchMode:mode,searchPrompt:mode==='ai'?makeZillowAiPrompt({location:city,
       minimumBedrooms:bedrooms,maxRent:null}):null,
     listings,buildings,unmapped:result.unmapped.slice(0,40),
     diagnostics:diagnostic,marketSearchCount:result.searchCount,
     updatedAt:new Date().toISOString(),notice:note},
     {headers:{"Cache-Control":"no-store"}});
 }catch{
   return fail("Zillow search request failed; verify RealtyAPI quota or selected search mode.",502,
     {code:"ZILLOW_UPSTREAM",source:"RealtyAPI",provider:"Zillow"});
 }
}
