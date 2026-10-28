import {NextRequest,NextResponse} from "next/server";
import type {GeocodeResult} from "@/lib/types";
import {cached,fail,requestJson} from "@/lib/net";
import {hasGooglePlaces,googleGeocode} from "@/lib/google-places";
export const runtime="nodejs";

const STATES:Record<string,string>={Alabama:"AL",Alaska:"AK",Arizona:"AZ",Arkansas:"AR",California:"CA",Colorado:"CO",Connecticut:"CT",Delaware:"DE",Florida:"FL",Georgia:"GA",Hawaii:"HI",Idaho:"ID",Illinois:"IL",Indiana:"IN",Iowa:"IA",Kansas:"KS",Kentucky:"KY",Louisiana:"LA",Maine:"ME",Maryland:"MD",Massachusetts:"MA",Michigan:"MI",Minnesota:"MN",Mississippi:"MS",Missouri:"MO",Montana:"MT",Nebraska:"NE",Nevada:"NV",NewHampshire:"NH",NewJersey:"NJ",NewMexico:"NM",NewYork:"NY",NorthCarolina:"NC",NorthDakota:"ND",Ohio:"OH",Oklahoma:"OK",Oregon:"OR",Pennsylvania:"PA",RhodeIsland:"RI",SouthCarolina:"SC",SouthDakota:"SD",Tennessee:"TN",Texas:"TX",Utah:"UT",Vermont:"VT",Virginia:"VA",Washington:"WA",WestVirginia:"WV",Wisconsin:"WI",Wyoming:"WY","District of Columbia":"DC"};
let nextAllowed=0;
async function nimLookup(q:string):Promise<GeocodeResult|null>{
  // Manual, submit-only lookup. Never use public Nominatim as autocomplete.
  const wait=Math.max(0,nextAllowed-Date.now());nextAllowed=Math.max(Date.now(),nextAllowed)+1200;
  if(wait)await new Promise(r=>setTimeout(r,wait));
  const url=new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q",q);url.searchParams.set("format","jsonv2");url.searchParams.set("addressdetails","1");url.searchParams.set("limit","1");url.searchParams.set("countrycodes","us");
  const email=process.env.NOMINATIM_CONTACT_EMAIL;
  if(email)url.searchParams.set("email",email);
  const list=await requestJson(url.toString(),{"User-Agent":`MovaOpenSource/0.2 (contact: ${email || "configure-NOMINATIM_CONTACT_EMAIL"})`,"Accept":"application/json"},12000) as Array<{lat:string;lon:string;display_name:string;address?:Record<string,string>}>;
  if(!Array.isArray(list)||!list.length)return null;
  const item=list[0];const a=item.address||{};
  return {lat:Number(item.lat),lon:Number(item.lon),label:item.display_name,city:a.city||a.town||a.village||a.municipality||a.county||"",region:a.state||"",regionCode:STATES[(a.state||"").replaceAll(" ","")]||STATES[a.state||""]||a["ISO3166-2-lvl4"]?.split("-")[1],country:a.country_code||"us"};
}
async function geoapify(q:string):Promise<GeocodeResult|null>{
  const url=new URL("https://api.geoapify.com/v1/geocode/search");url.searchParams.set("text",q);url.searchParams.set("format","json");url.searchParams.set("filter","countrycode:us");url.searchParams.set("limit","1");url.searchParams.set("apiKey",process.env.GEOAPIFY_API_KEY!);
  const data=await requestJson(url.toString(),{},10000) as {results?:Array<Record<string,unknown>>};const x=data.results?.[0];if(!x)return null;
  return {lat:Number(x.lat),lon:Number(x.lon),label:String(x.formatted||q),city:String(x.city||""),region:String(x.state||""),regionCode:String(x.state_code||""),country:String(x.country_code||"us")};
}
export async function GET(req:NextRequest){
  const q=(req.nextUrl.searchParams.get("q")||"").trim(),placeId=(req.nextUrl.searchParams.get("placeId")||"").trim();
  if(placeId&&hasGooglePlaces())try{const item=await googleGeocode({placeId});if(item)return NextResponse.json({result:item,provider:"Google Maps"},{headers:{"Cache-Control":"no-store"}})}catch{return fail("Google location lookup unavailable. Enter the address manually.",503)}
  if(q.length<3||q.length>220)return fail("Enter a city or workplace address (3–220 characters).");
  if(!process.env.GEOAPIFY_API_KEY&&process.env.REQUIRE_GEOCODING_KEY==="1")return fail("Connect GEOAPIFY_API_KEY to enable location search.",503,{code:"MISSING_GEOCODING_KEY"});
  try {
    const provider=hasGooglePlaces()?"Google Maps":process.env.GEOAPIFY_API_KEY?"Geoapify":"OpenStreetMap Nominatim (development only)";
    const item=await cached(`geo:${provider}:${q.toLowerCase()}`,30*24*3600*1000,()=>hasGooglePlaces()?googleGeocode({q}):process.env.GEOAPIFY_API_KEY?geoapify(q):nimLookup(q));
    if(!item)return fail("Location not found. Try a more specific address or city and state.",404);
    return NextResponse.json({result:item,provider},{headers:{"Cache-Control":"public,max-age=900"}});
  } catch {return fail("Location provider is temporarily unavailable. Check API configuration or retry.",502)}
}
