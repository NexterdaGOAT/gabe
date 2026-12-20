export type DecorCategory = 'seating' | 'tech' | 'rugs' | 'lighting' | 'kitchen' | 'bedroom' | 'decor';

export interface HouseDecorItem {
  id: string;
  name: string;
  category: DecorCategory;
  description: string;
  price: number;
  comfort: number;
  swatch: string;
  slotGroup: string; // Items sharing a slotGroup swap each other out
}

export const DEFAULT_OWNED_DECOR: string[] = ['sofa_slate', 'rug_rust', 'bed_blue'];
export const DEFAULT_PLACED_DECOR: string[] = ['sofa_slate', 'rug_rust', 'bed_blue'];

export const HOUSE_DECOR_CATALOG: HouseDecorItem[] = [
  // Seating (swaps in living room)
  {
    id: 'sofa_slate',
    name: 'Classic Slate Sofa',
    category: 'seating',
    description: 'Comfortable starter fabric couch for the living room.',
    price: 0,
    comfort: 10,
    swatch: '#334155',
    slotGroup: 'sofa',
  },
  {
    id: 'sofa_emerald',
    name: 'Emerald Velvet Sectional',
    category: 'seating',
    description: 'Plush L-shaped corner couch with gold legs.',
    price: 115,
    comfort: 25,
    swatch: '#047857',
    slotGroup: 'sofa',
  },
  {
    id: 'sofa_leather',
    name: 'Richland Cognac Leather Sofa',
    category: 'seating',
    description: 'Premium saddle-brown leather lounge set.',
    price: 165,
    comfort: 32,
    swatch: '#92400e',
    slotGroup: 'sofa',
  },

  // Rugs
  {
    id: 'rug_rust',
    name: 'Columbia Terracotta Rug',
    category: 'rugs',
    description: 'Warm woven starter area rug.',
    price: 0,
    comfort: 5,
    swatch: '#7c2d12',
    slotGroup: 'rug',
  },
  {
    id: 'rug_cream',
    name: 'Modern Ivory Shag Rug',
    category: 'rugs',
    description: 'Soft oversized plush cream carpet.',
    price: 65,
    comfort: 16,
    swatch: '#e7e5e4',
    slotGroup: 'rug',
  },
  {
    id: 'rug_cobalt',
    name: 'Pacific Geometric Rug',
    category: 'rugs',
    description: 'Bold blue & gold designer floor pattern.',
    price: 85,
    comfort: 20,
    swatch: '#1d4ed8',
    slotGroup: 'rug',
  },

  // Tech & Entertainment
  {
    id: 'tv_oled_75',
    name: '75" Costco 4K OLED TV',
    category: 'tech',
    description: 'Massive glowing home-theater screen + soundbar.',
    price: 220,
    comfort: 30,
    swatch: '#0ea5e9',
    slotGroup: 'tv',
  },
  {
    id: 'gaming_desk',
    name: 'RGB Gaming Desk & Dual PC',
    category: 'tech',
    description: 'Lit dual-monitor setup, gaming chair & tower.',
    price: 240,
    comfort: 35,
    swatch: '#a855f7',
    slotGroup: 'desk',
  },
  {
    id: 'arcade_cab',
    name: 'Retro Basin Arcade Cabinet',
    category: 'tech',
    description: 'Playable glowing neon arcade machine.',
    price: 195,
    comfort: 28,
    swatch: '#ec4899',
    slotGroup: 'arcade',
  },

  // Bedroom
  {
    id: 'bed_blue',
    name: 'Standard Twin-Queen Bed',
    category: 'bedroom',
    description: 'Simple blue bedding and wooden frame.',
    price: 0,
    comfort: 10,
    swatch: '#1d4ed8',
    slotGroup: 'bed',
  },
  {
    id: 'bed_king_luxury',
    name: 'Luxury King Canopy Bed',
    category: 'bedroom',
    description: 'Upgraded king mattress that boosts sleep energy recovery.',
    price: 160,
    comfort: 30,
    swatch: '#f5f5f4',
    slotGroup: 'bed',
  },

  // Kitchen & Lighting
  {
    id: 'espresso_bar',
    name: 'Home Dutch Espresso Bar',
    category: 'kitchen',
    description: 'Real stainless espresso machine & mug shelf.',
    price: 95,
    comfort: 18,
    swatch: '#38bdf8',
    slotGroup: 'espresso',
  },
  {
    id: 'floor_lamp',
    name: 'Brass Arc Floor Lamp',
    category: 'lighting',
    description: 'Warm ambient living room floor lamp.',
    price: 45,
    comfort: 12,
    swatch: '#fbbf24',
    slotGroup: 'lamp',
  },
  {
    id: 'neon_sign',
    name: 'TRI-CITIES Neon Wall Sign',
    category: 'lighting',
    description: 'Custom glowing wall sign above the living room.',
    price: 75,
    comfort: 20,
    swatch: '#f43f5e',
    slotGroup: 'neon',
  },

  // Decor
  {
    id: 'bookshelf_oak',
    name: 'Tall Oak Bookshelf',
    category: 'decor',
    description: 'Floor-to-ceiling shelving with books & trophies.',
    price: 68,
    comfort: 14,
    swatch: '#a16207',
    slotGroup: 'shelf',
  },
  {
    id: 'indoor_plants',
    name: 'Indoor Olive & Palm Set',
    category: 'decor',
    description: 'Three extra potted plants around the room.',
    price: 42,
    comfort: 12,
    swatch: '#16a34a',
    slotGroup: 'plants',
  },
  {
    id: 'wall_art',
    name: 'Columbia Gorge Canvas Art',
    category: 'decor',
    description: 'Framed three-panel sunset wall art set.',
    price: 55,
    comfort: 15,
    swatch: '#f97316',
    slotGroup: 'art',
  },
  {
    id: 'mt_hood_print',
    name: 'Mt. Hood Souvenir Print',
    category: 'decor',
    description: 'Brought back from Portland — snow-capped framed peak.',
    price: 65,
    comfort: 22,
    swatch: '#38bdf8',
    slotGroup: 'art',
  },
  {
    id: 'yakima_wine_rack',
    name: 'Yakima Valley Wine Rack',
    category: 'kitchen',
    description: 'Oak rack stocked with Yakima orchard vintages.',
    price: 88,
    comfort: 20,
    swatch: '#9f1239',
    slotGroup: 'wine',
  },
  {
    id: 'pdx_vinyl_shelf',
    name: 'PDX Vinyl & Turntable',
    category: 'tech',
    description: 'Warm hi-fi record shelf inspired by Hawthorne.',
    price: 110,
    comfort: 24,
    swatch: '#7c3aed',
    slotGroup: 'vinyl',
  },
];

export interface GroceryItem {
  id: string;
  name: string;
  description: string;
  price: number;
  hunger: number;
  thirst: number;
  energy: number;
  health: number;
  tag: 'fresh' | 'drink' | 'pantry' | 'meal' | 'snack';
}

export const GROCERY_CATALOG: GroceryItem[] = [
  { id: 'apples', name: 'Yakima Valley Apples', description: 'Crisp local bag of Honeycrisp apples', price: 5, hunger: 22, thirst: 8, energy: 8, health: 8, tag: 'fresh' },
  { id: 'bread', name: 'Sourdough Bread Loaf', description: 'Fresh-baked bakery loaf for toast & sandwiches', price: 4, hunger: 28, thirst: 0, energy: 6, health: 5, tag: 'pantry' },
  { id: 'milk', name: 'Whole Milk (Gallon)', description: 'Cold dairy gallon for your home fridge', price: 4, hunger: 16, thirst: 30, energy: 8, health: 6, tag: 'drink' },
  { id: 'eggs', name: 'Pasture-Raised Eggs (12)', description: 'Hearty breakfast protein for home cooking', price: 5, hunger: 32, thirst: 0, energy: 14, health: 10, tag: 'fresh' },
  { id: 'water_pack', name: 'Bottled Water (6-Pack)', description: 'Stay hydrated on long I-82 & I-84 drives', price: 6, hunger: 0, thirst: 50, energy: 10, health: 4, tag: 'drink' },
  { id: 'steak', name: 'Kirkland Ribeye Steak', description: 'Bulk warehouse cut — huge meal boost', price: 18, hunger: 58, thirst: 0, energy: 16, health: 25, tag: 'meal' },
  { id: 'stir_fry', name: 'Frozen Stir-Fry Bowl', description: 'Quick heat-and-eat dinner meal', price: 9, hunger: 44, thirst: 6, energy: 10, health: 12, tag: 'meal' },
  { id: 'coffee_bag', name: 'Columbia Roast Coffee', description: 'Ground roast to wake up fast before work', price: 11, hunger: 0, thirst: 22, energy: 40, health: 0, tag: 'drink' },
  { id: 'trail_mix', name: 'Trail Mix & Energy Bars', description: 'Great road-trip snack for the glovebox', price: 6, hunger: 20, thirst: 0, energy: 22, health: 6, tag: 'snack' },
  { id: 'voodoo_box', name: 'Voodoo Doughnut Box', description: 'Iconic Portland pink-box assortment', price: 14, hunger: 32, thirst: 0, energy: 28, health: 8, tag: 'snack' },
];

export const DEFAULT_PANTRY: Record<string, number> = {
  apples: 1,
  bread: 1,
  water_pack: 2,
};

export function getDecorComfort(placedIds: string[]): number {
  let score = 0;
  for (const id of placedIds) {
    const item = HOUSE_DECOR_CATALOG.find((x) => x.id === id);
    if (item) score += item.comfort;
  }
  return Math.min(200, score);
}

/** Real-world trash bins & green dumpsters placed across Tri-Cities */
export const TRASH_BIN_SPOTS: Array<{ x: number; z: number; label: string; isDumpster?: boolean }> = [
  { x: -46, z: 266, label: 'Freight Depot Dumpster', isDumpster: true },
  { x: 64, z: 168, label: 'Tri-City Threads Bin' },
  { x: 102, z: 184, label: 'Kennewick Ave Bin' },
  { x: 118, z: 590, label: 'Costco Kennewick Dumpster', isDumpster: true },
  { x: -692, z: 235, label: 'Costco Richland Dumpster', isDumpster: true },
  { x: -242, z: 205, label: 'Columbia Center Mall Bin' },
  { x: -206, z: 222, label: 'Mall Food Court Dumpster', isDumpster: true },
  { x: 228, z: 48, label: 'Clover Island Diner Bin' },
  { x: 256, z: 24, label: 'Clover Island Park Bin' },
  { x: -512, z: 246, label: 'Richland Parkway Bin' },
  { x: -545, z: 48, label: 'Uptown Shopping Bin' },
  { x: -446, z: 170, label: 'Howard Amon Marina Bin' },
  { x: -16, z: -242, label: 'Pasco Farmers Market Bin' },
  { x: 228, z: -178, label: 'Pasco Ave Bin' },
  { x: 332, z: -348, label: 'Walmart Pasco Dumpster', isDumpster: true },
  { x: 158, z: -315, label: 'PSC Airport Terminal Bin' },
  { x: -65, z: 592, label: 'Trios Southridge Bin' },
  { x: -215, z: -312, label: 'Lourdes Medical Bin' },
  // Expanded Yakima, Portland & Highway Rest Stops!
  { x: -2168, z: -1684, label: 'Prosser Rest Stop Dumpster', isDumpster: true },
  { x: -2880, z: -1710, label: 'Yakima Ave Bin' },
  { x: -2680, z: -1680, label: 'Yakima SunDome Bin' },
  { x: -2535, z: -1635, label: 'Yakima Grocery Bin' },
  { x: -2168, z: 1664, label: 'Columbia Gorge Dumpster', isDumpster: true },
  { x: -2896, z: 1712, label: 'Portland Waterfront Bin' },
  { x: -2610, z: 1786, label: 'Hawthorne Food Cart Bin' },
  { x: -2510, z: 1580, label: 'Lloyd Center Bin' },
];

export type TrashKind = 'cup' | 'bag' | 'can' | 'box';

/** Real-world street litter scattered around Tri-Cities parking lots, parks, and sidewalks */
export const TRASH_ITEM_SPOTS: Array<{ x: number; z: number; kind: TrashKind }> = [
  // Near Freight Depot (starting area so player spots trash quickly!)
  { x: -54, z: 268, kind: 'cup' },
  { x: -50, z: 274, kind: 'bag' },
  { x: -72, z: 276, kind: 'can' },
  { x: -66, z: 262, kind: 'box' },
  // Kennewick Ave & Tri-City Threads
  { x: 70, z: 172, kind: 'cup' },
  { x: 76, z: 165, kind: 'can' },
  { x: 88, z: 186, kind: 'bag' },
  { x: 96, z: 175, kind: 'box' },
  { x: 112, z: 182, kind: 'can' },
  // Columbia Center Mall parking lot
  { x: -255, z: 208, kind: 'cup' },
  { x: -232, z: 198, kind: 'bag' },
  { x: -218, z: 212, kind: 'can' },
  { x: -270, z: 202, kind: 'box' },
  { x: -286, z: 214, kind: 'cup' },
  // Costco Kennewick (#486)
  { x: 92, z: 588, kind: 'box' },
  { x: 108, z: 582, kind: 'cup' },
  { x: 122, z: 598, kind: 'bag' },
  { x: 84, z: 596, kind: 'can' },
  // Costco Richland (#1718)
  { x: -698, z: 242, kind: 'box' },
  { x: -710, z: 248, kind: 'cup' },
  { x: -684, z: 230, kind: 'can' },
  // Clover Island & Marina
  { x: 232, z: 42, kind: 'cup' },
  { x: 242, z: 36, kind: 'can' },
  { x: 260, z: 28, kind: 'bag' },
  { x: -450, z: 176, kind: 'can' },
  { x: -438, z: 164, kind: 'cup' },
  // Richland Parkway & Uptown
  { x: -522, z: 244, kind: 'bag' },
  { x: -504, z: 256, kind: 'cup' },
  { x: -550, z: 52, kind: 'box' },
  { x: -538, z: 44, kind: 'can' },
  // Pasco side
  { x: -22, z: -248, kind: 'bag' },
  { x: -10, z: -238, kind: 'cup' },
  { x: 218, z: -182, kind: 'can' },
  { x: 325, z: -344, kind: 'box' },
  { x: 340, z: -355, kind: 'bag' },
  { x: 162, z: -308, kind: 'cup' },
  // Expanded Yakima & Prosser Rest Stop
  { x: -2150, z: -1666, kind: 'cup' },
  { x: -2132, z: -1662, kind: 'bag' },
  { x: -2864, z: -1724, kind: 'can' },
  { x: -2740, z: -1668, kind: 'box' },
  { x: -2690, z: -1686, kind: 'cup' },
  { x: -2540, z: -1626, kind: 'bag' },
  // Expanded Portland & Columbia Gorge Rest Stop
  { x: -2152, z: 1682, kind: 'cup' },
  { x: -2130, z: 1685, kind: 'bag' },
  { x: -2904, z: 1720, kind: 'box' },
  { x: -2620, z: 1794, kind: 'can' },
  { x: -2520, z: 1592, kind: 'cup' },
  { x: -3050, z: 1756, kind: 'bag' },
];
