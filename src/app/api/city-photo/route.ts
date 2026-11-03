import {NextRequest,NextResponse} from 'next/server';
import {cached} from '@/lib/net';
import {cleanCity,extractCityPhoto,photoDownloadLocation,type CityPhoto} from '@/lib/unsplash-city';
export const runtime='nodejs';

/** Public photo metadata; no Unsplash credential or photographer download URL is exposed. */
export async function GET(req:NextRequest){
 const city=cleanCity(req.nextUrl.searchParams.get('city'));
 const region=cleanCity(req.nextUrl.searchParams.get('region'));
 if(city.length<2)return NextResponse.json({photo:null,notice:'City unavailable'},{headers:{'Cache-Control':'no-store'}});
 const key=process.env.UNSPLASH_ACCESS_KEY;
 if(!key)return NextResponse.json({photo:null,notice:'Unsplash not configured'},{headers:{'Cache-Control':'no-store'}});
 try{
  // Cache one selected destination photo per city rather than fetching on every
  // render. Public edge caching plus per-Worker in-memory caching conserve demo quota.
  const result=await cached('unsplash-hero-v1:'+city.toLowerCase()+':'+region.toLowerCase(),24*60*60_000,async()=>{
   const endpoint=new URL('https://api.unsplash.com/search/photos');
   endpoint.searchParams.set('query',[city,region,'skyline cityscape'].filter(Boolean).join(' '));
   endpoint.searchParams.set('per_page','5');
   endpoint.searchParams.set('orientation','landscape');
   endpoint.searchParams.set('order_by','relevant');
   endpoint.searchParams.set('content_filter','high');
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8500);
   try{
    const response=await fetch(endpoint.toString(),{
     headers:{Authorization:'Client-ID '+key,'Accept-Version':'v1'},
     cache:'no-store',signal:controller.signal
    });
    if(!response.ok)throw Error('Unsplash search unavailable');
    const body=await response.json() as unknown;
    const match=extractCityPhoto(body,city);
    if(!match)throw Error('No attributed image available');
    // Selecting a photo for a header is a download-like event under Unsplash API
    // guidelines. The event is sent only when a new city photo is selected.
    const download=photoDownloadLocation(match.downloadLocation);
    if(download){
     try{
      const downloadController=new AbortController(),timeout=setTimeout(()=>downloadController.abort(),5000);
      try{await fetch(download,{headers:{Authorization:'Client-ID '+key,'Accept-Version':'v1'},
       cache:'no-store',signal:downloadController.signal});}
      finally{clearTimeout(timeout)}
     }catch{/* Do not break the hero on a tracking outage. */}
    }
    return match.photo satisfies CityPhoto;
   }finally{clearTimeout(timer)}
  });
  return NextResponse.json({photo:result},{headers:{
   'Cache-Control':'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400'
  }});
 }catch{
  // A missing/blocked/over-quota provider is a cosmetic failure, not a broken plan.
  return NextResponse.json({photo:null,notice:'Destination photo unavailable'},{headers:{'Cache-Control':'no-store'}});
 }
}
