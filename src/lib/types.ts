export type Coord = {lat: number; lon: number};
export type GeocodeResult = Coord & {label: string; city?:string; region?:string; regionCode?:string; country?:string;placeId?:string};
export type Rental = Coord & {
  id: string; address:string; price:number; bedrooms:number|null; bathrooms:number|null;
  sqft:number|null; source:"RentCast"|"RealtyAPI"|"Your listing"; status:string; lastSeen?:string;
  agent?:string; contact?:string; url?:string; availableDate?:string;
  /** Source-backed facts only; never fabricate missing photos, amenities or fee totals. */
  propertyName?:string; unitLabel?:string; photos?:string[]; amenities?:string[];
  providerName?:'Zillow'|'Apartments.com'; rentDisclosure?:'asking'|'total';
  monthlyFees?:number|null; oneTimeFees?:number|null;
};
export type Place = Coord & {id:string;name:string;kind:string;address?:string;website?:string};
export type TravelMode = "DRIVE"|"TRANSIT"|"WALK"|"BICYCLE";
export type RouteResult = {minutes:number|null; distanceKm:number|null; source:string; warning?:string};
export type Profile = {city:string;workplace:string;salary:number;startDate:string;arrivalDate:string;leaseDate:string;location:GeocodeResult;office:GeocodeResult};
export type Preferences = {commute:TravelMode;prioritize:"balanced"|"cost"|"commute";bedrooms:number; showBridge:boolean;showStorage:boolean; nightlyEstimate:number;storageEstimate:number;housingPct:number;};
