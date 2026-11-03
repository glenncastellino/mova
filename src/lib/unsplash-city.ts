/**
 * Unsplash API v1: server-side search and safe metadata for an automatic city hero.
 * Photo URLs are returned unchanged and hotlinked directly, as Unsplash requires.
 */
export type CityPhoto={
 url:string;alt:string;photographer:string;photographerUrl:string;unsplashUrl:string;city:string;
};
type RawPhoto={
 urls?:{regular?:unknown};alt_description?:unknown;description?:unknown;
 user?:{name?:unknown;links?:{html?:unknown}};
 links?:{html?:unknown;download_location?:unknown};
};
const ref='utm_source=mova&utm_medium=referral';
function trustedUrl(value:unknown,host:string):string|null{
 if(typeof value!=='string')return null;
 try{
  const url=new URL(value);
  return url.protocol==='https:'&&url.hostname===host&&url.username===''&&url.password===''&&url.port===''?url.toString():null;
 }catch{return null}
}
export function cleanCity(value:unknown):string{
 if(typeof value!=='string')return '';
 return value.trim().replace(/\s+/g,' ').replace(/[^\p{L}\p{M}\p{N}\s,'.-]/gu,'').slice(0,72).trim();
}
function unsplashLink(value:unknown):string|null{
 const url=trustedUrl(value,'unsplash.com')||trustedUrl(value,'www.unsplash.com');
 if(!url)return null;
 const u=new URL(url);u.searchParams.set('utm_source','mova');u.searchParams.set('utm_medium','referral');
 return u.toString();
}
export function photoDownloadLocation(value:unknown):string|null{
 const url=trustedUrl(value,'api.unsplash.com');
 if(!url)return null;
 const u=new URL(url);
 // Only the documented photo download event API endpoint may be called.
 return /^\/photos\/[a-zA-Z0-9_-]+\/download$/.test(u.pathname)?url:null;
}
export function extractCityPhoto(data:unknown,city:string):{photo:CityPhoto;downloadLocation:string|null}|null{
 if(!data||typeof data!=='object')return null;
 const raw=(data as {results?:unknown}).results;
 if(!Array.isArray(raw))return null;
 for(const item of raw as RawPhoto[]){
  const image=trustedUrl(item?.urls?.regular,'images.unsplash.com');
  const photographer=typeof item?.user?.name==='string'?item.user.name.trim().slice(0,110):'';
  const photographerUrl=unsplashLink(item?.user?.links?.html);
  const unsplashUrl=unsplashLink(item?.links?.html);
  if(!image||!photographer||!photographerUrl||!unsplashUrl)continue;
  const description=typeof item?.alt_description==='string'?item.alt_description:
   typeof item?.description==='string'?item.description:'';
  return {photo:{url:image,alt:description.slice(0,180)||'City scenery',photographer,photographerUrl,unsplashUrl,city},
   downloadLocation:photoDownloadLocation(item?.links?.download_location)};
 }
 return null;
}
export const unsplashSourceLink='https://unsplash.com/?'+ref;
