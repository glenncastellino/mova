/**
 * MOVA's curated Google Places (New) type taxonomy.
 * All types below are Table A Nearby Search (New) filter types (not consumer scores).
 * Reference: https://developers.google.com/maps/documentation/places/web-service/place-types
 * This is a mapping only: selecting a priority does not trigger paid requests.
 */
export const GOOGLE_PLACE_TYPES={
  shopping:['shopping_mall','department_store'],
  grocery:['supermarket','grocery_store','farmers_market'],
  transit:['transit_station','bus_station','train_station','subway_station'],
  healthcare:['hospital','pharmacy','medical_clinic'],
  food:['restaurant','cafe'],
  nightlife:['night_club','bar','movie_theater'],
  parks:['park','dog_park','nature_preserve'],
  schools:['school','preschool','child_care_agency'],
  fitness:['gym','fitness_center'],
  community:['community_center','library'],
  pet_services:['veterinary_care','pet_store','dog_park'],
  hotel:['hotel','lodging'],
  storage:['storage'],
  apartments:['apartment_complex','apartment_building'],
  // Existing Nearby tab categories remain backward-compatible:
  cafe:['cafe','restaurant'],
  gym:['gym','fitness_center'],
  pharmacy:['pharmacy'],
  social:['community_center','library'],
  childcare:['child_care_agency','preschool'],
  school:['school'],
  playground:['playground']
} as const;

export type PlaceSearchKind=keyof typeof GOOGLE_PLACE_TYPES;
export function getGooglePlaceTypes(kind:string):readonly string[]|null {
  return Object.prototype.hasOwnProperty.call(GOOGLE_PLACE_TYPES,kind)
    ?GOOGLE_PLACE_TYPES[kind as PlaceSearchKind]:null;
}
