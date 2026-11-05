import {NextRequest,NextResponse} from "next/server";
import {fetchApartmentsRealtyListings} from "@/lib/apartments-realtyapi";
import {fail,safeNumber,isCoordinate} from "@/lib/net";
import {fetchZillowRealtyListings,makeZillowAiPrompt,type ZillowSearchMode} from "@/lib/zillow-realtyapi";
import {bedroomIsMatch,reportedBuildingBedrooms,validBedroomChoice,bedroomMode,minBedrooms,type BedroomChoice} from "@/lib/bedrooms";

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
 const choice=validBedroomChoice(p.get('bedroomChoice'))?p.get('bedroomChoice') as BedroomChoice:null;
 const provider=p.get('provider')==='apartments'?'apartments':'zillow';
 if(provider==='apartments'){
  const chosen=choice||'1';
  try{
   const data=await fetchApartmentsRealtyListings(city,chosen);
   return NextResponse.json({status:'live',source:'RealtyAPI',provider:'Apartments.com',
    searchMode:'location',bedroomChoice:chosen,listings:data.listings,buildings:data.buildings,
    unmapped:data.unmapped,diagnostics:data.diagnostics,
    updatedAt:new Date().toISOString(),notice:'Apartments.com search via RealtyAPI. Priced, individually identified units are ranked; community rent ranges are leads, not verified quotes.'},
    {headers:{'Cache-Control':'no-store'}});
  }catch{
   return fail('Apartments.com RealtyAPI search failed. Try Zillow, or check the provider quota.',502,
    {code:'APARTMENTS_UPSTREAM',source:'RealtyAPI',provider:'Apartments.com'});
  }
 }

 const bedrooms=choice?minBedrooms(choice):Math.round(safeNumber(p.get("bedrooms"),0,9,1));
 const exact=choice?bedroomMode(choice)==='exact':p.get('bedroomMatch')==='exact';
 // Explicitly selected search method; never make a surprise paid second search.
 const mode:ZillowSearchMode=p.get("mode")==="coordinates"?'coordinates':
   p.get("mode")==="ai"?'ai':
   process.env.ZILLOW_SEARCH_MODE==='coordinates'?'coordinates':'ai';
 try{
   const result=await fetchZillowRealtyListings({location:city,lat,lon,
     minimumBedrooms:bedrooms,maxRent:null,mode});
   // The user's bedroom choice is authoritative. Never remove Zillow homes
   // using a made-up city radius: the provider's search determines geography.
   const matches=(beds:number|null)=>{
     if(choice)return bedroomIsMatch(beds,choice);
     return beds!==null&&(!exact||beds===bedrooms);
   };
   const matchesListings=result.listings.filter(r=>matches(r.bedrooms));
   const matchesBuildings=result.buildings.filter(b=>{
     const reported=reportedBuildingBedrooms(b.bedRange);
     // A single exact bedroom count is required before asserting this is a match.
     return reported!==null&&matches(reported);
   });
   const matchesUnmapped=result.unmapped.filter(u=>matches(u.bedrooms));
   const unmet=result.listings.length+result.buildings.length+result.unmapped.length-
     matchesListings.length-matchesBuildings.length-matchesUnmapped.length;
   const listings=matchesListings.slice(0,60);
   const buildings=matchesBuildings.slice(0,80);
   const missingGeo=matchesUnmapped.slice(0,40);
   const diagnostic={...result.diagnostics,excludedOutsideArea:0,excludedBedroomChoice:unmet,
     shown:listings.length+buildings.length,unmapped:missingGeo.length};
   const note=diagnostic.providerCount===0?
     "Zillow returned no properties for this search. Try the location search method.":
     !listings.length&&!buildings.length&&!missingGeo.length?
     "Zillow returned results, but none matched the selected bedroom size or had usable rental details.":
     "Zillow listings loaded. The map fits the returned locations; properties without coordinates appear separately.";
   return NextResponse.json({status:"live",source:"RealtyAPI",provider:"Zillow",
     searchMode:mode,bedroomChoice:choice,searchPrompt:mode==='ai'?makeZillowAiPrompt({location:city,
       minimumBedrooms:bedrooms,maxRent:null}):null,
     listings,buildings,unmapped:missingGeo,
     diagnostics:diagnostic,marketSearchCount:result.searchCount,
     updatedAt:new Date().toISOString(),notice:note},
     {headers:{"Cache-Control":"no-store"}});
 }catch{
   return fail("Zillow search request failed; verify RealtyAPI quota or selected search mode.",502,
     {code:"ZILLOW_UPSTREAM",source:"RealtyAPI",provider:"Zillow"});
 }
}
