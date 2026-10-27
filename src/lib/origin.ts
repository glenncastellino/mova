/** Coarse, city-level destination from a consent-based reverse geocoding response.
 * Device latitude/longitude never leave the POST proxy in persistent Mova storage.
 */
import type {GeocodeResult} from './types';
export function cityLocation(input:{lat:unknown;lon:unknown;city:unknown;region?:unknown;regionCode?:unknown;country?:unknown}):GeocodeResult|null{
 const latitude=typeof input.lat==='number'||typeof input.lat==='string'?Number(input.lat):NaN;
 const longitude=typeof input.lon==='number'||typeof input.lon==='string'?Number(input.lon):NaN;
 const city=typeof input.city==='string'?input.city.trim():'';
 const region=typeof input.region==='string'?input.region.trim():'';
 const regionCode=typeof input.regionCode==='string'?input.regionCode.trim():'';
 const country=typeof input.country==='string'?input.country.trim():'';
 if(!city||!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)return null;
 const label=region&&region.toLowerCase()!==city.toLowerCase()?city+', '+region:city;
 // Discard fine-grained GPS precision; only an approximate city marker is retained in the plan.
 return {lat:Math.round(latitude*100)/100,lon:Math.round(longitude*100)/100,label,city,region,regionCode,country};
}
