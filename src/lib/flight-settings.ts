/** SearchAPI-supported Google Flights fare cabins. */
export const FLIGHT_CLASSES=['economy','premium_economy','business','first_class'] as const;
export type FlightClass=typeof FLIGHT_CLASSES[number];
export function validFlightClass(value:unknown):value is FlightClass{
 return typeof value==='string'&&FLIGHT_CLASSES.some(c=>c===value);
}
export const FLIGHT_CLASS_LABELS:Record<FlightClass,string>={
 economy:'Economy',premium_economy:'Premium economy',business:'Business',first_class:'First class'
};
