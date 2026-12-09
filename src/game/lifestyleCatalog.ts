export type LifestyleItemCategory = 'decoration' | 'clothing' | 'home_color' | 'grocery'

export type LifestyleItem = {
  code: string
  title: string
  category: LifestyleItemCategory
  price: number
  description: string
  color: string
  secondaryColor?: string
}

/** Every price is in non-redeemable ABJ Tokens; the database remains the purchase authority. */
export const HOME_DECOR_ITEMS: readonly LifestyleItem[] = [
  { code: 'home_lamp', title: 'Brass floor lamp', category: 'decoration', price: 350, description: 'Warm light for the living room', color: '#d7a34b' },
  { code: 'home_plant', title: 'Potted palm', category: 'decoration', price: 500, description: 'A little green for your home', color: '#428052' },
  { code: 'home_art', title: 'Abuja skyline art', category: 'decoration', price: 1200, description: 'A framed city view', color: '#c77d58' },
  { code: 'home_sofa', title: 'Maitama lounge sofa', category: 'decoration', price: 1800, description: 'A comfortable seat for guests', color: '#547a70' },
  { code: 'home_tv', title: 'Smart television', category: 'decoration', price: 3600, description: 'A screen for the living room', color: '#202729' },
  { code: 'home_ps3_gta_v', title: 'PlayStation 3 · GTA V', category: 'decoration', price: 8500, description: 'PS3 console and GTA V for your home entertainment setup', color: '#202729' },
]

export const GROCERY_ITEMS: readonly LifestyleItem[] = [
  { code: 'grocery_rice', title: 'Rice', category: 'grocery', price: 180, description: 'Pantry staple · used for jollof rice', color: '#efe2c1' },
  { code: 'grocery_tomato', title: 'Tomatoes', category: 'grocery', price: 120, description: 'Fresh market tomatoes · cooking ingredient', color: '#dc6347' },
  { code: 'grocery_pepper', title: 'Peppers & onions', category: 'grocery', price: 150, description: 'Fresh seasoning for home cooking', color: '#65904d' },
  { code: 'grocery_chicken', title: 'Chicken', category: 'grocery', price: 450, description: 'Protein for a home-cooked meal', color: '#ddb681' },
]

export const HOME_COLOR_ITEMS: readonly LifestyleItem[] = [
  { code: 'home_color_sand', title: 'Sandstone', category: 'home_color', price: 0, description: 'Warm cream walls and pale tile', color: '#e6d9bf' },
  { code: 'home_color_sage', title: 'Garden sage', category: 'home_color', price: 850, description: 'Soft green walls and limestone tile', color: '#9cae94' },
  { code: 'home_color_terracotta', title: 'Terracotta', category: 'home_color', price: 1100, description: 'Sun-baked clay walls and warm stone tile', color: '#c77d58' },
  { code: 'home_color_ocean', title: 'Lagoon blue', category: 'home_color', price: 1400, description: 'Cool blue walls and ivory tile', color: '#789ba0' },
]

export const CLOTHING_ITEMS: readonly LifestyleItem[] = [
  { code: 'outfit_casual', title: 'Wuse streetwear', category: 'clothing', price: 700, description: 'A relaxed city outfit', color: '#e8d6b6', secondaryColor: '#354b55' },
  { code: 'outfit_aso_oke', title: 'Aso-oke set', category: 'clothing', price: 1800, description: 'A bright traditional look', color: '#b65f43', secondaryColor: '#e4bd62' },
  { code: 'outfit_smart', title: 'Smart-casual fit', category: 'clothing', price: 2500, description: 'Ready for work or dinner', color: '#347560', secondaryColor: '#253b36' },
  { code: 'outfit_evening', title: 'Evening occasion wear', category: 'clothing', price: 3500, description: 'Dress up for a city event', color: '#68466f', secondaryColor: '#282536' },
  { code: 'outfit_executive', title: 'Executive suit', category: 'clothing', price: 6000, description: 'A premium formal look', color: '#203447', secondaryColor: '#171c23' },
]

export type FlightClass = 'Regular' | 'VIP' | 'VVIP'
export type FlightDestination = { code: string; name: string; district: string; x: number; z: number; description: string }

/** Fictional in-game destinations, not live flight schedules or real ticket prices. */
export const FLIGHT_DESTINATIONS: readonly FlightDestination[] = [
  { code: 'lagos', name: 'Lagos', district: 'VI Waterfront', x: 90, z: -65, description: 'Coastal lights and a busy waterfront' },
  { code: 'kano', name: 'Kano', district: 'Old City', x: -92, z: -70, description: 'Markets and historic city streets' },
  { code: 'port_harcourt', name: 'Port Harcourt', district: 'Garden City', x: 78, z: 88, description: 'Green avenues and riverside cafés' },
]

export const FLIGHT_PRICES: Readonly<Record<string, Readonly<Record<FlightClass, number>>>> = {
  lagos: { Regular: 1500, VIP: 6500, VVIP: 15000 },
  kano: { Regular: 1200, VIP: 5600, VVIP: 13000 },
  port_harcourt: { Regular: 1800, VIP: 7200, VVIP: 16500 },
}

export function flightItemCode(destinationCode: string, flightClass: FlightClass): string {
  return `flight_${destinationCode}_${flightClass.toLowerCase()}`
}

export function flightPrice(destinationCode: string, flightClass: FlightClass): number | undefined {
  return FLIGHT_PRICES[destinationCode]?.[flightClass]
}
