export interface JobTask {
  label: string;
  durationSec: number;
}

export interface JobDef {
  id: string;
  title: string;
  workplace: string;
  locationLabel: string;
  x: number;
  z: number;
  commuteSec: number;
  pay: number;
  onTimeBonus: number;
  tasks: JobTask[];
}

export const TRI_CITIES_JOBS: JobDef[] = [
  {
    id: 'job_costco_kennewick',
    title: 'Warehouse Associate',
    workplace: 'Costco Kennewick (#486)',
    locationLabel: '8505 W Gage Blvd · Kennewick',
    x: 100,
    z: 615,
    commuteSec: 120,
    pay: 85,
    onTimeBonus: 25,
    tasks: [
      { label: 'Scan inbound freight pallets at receiving dock', durationSec: 4 },
      { label: 'Restock Kirkland bulk aisles & cold room', durationSec: 4 },
      { label: 'Check member receipts at front exit', durationSec: 3.5 },
    ],
  },
  {
    id: 'job_costco_richland',
    title: 'Tire & Fuel Attendant',
    workplace: 'Costco Richland (#1718)',
    locationLabel: '3125 Queensgate Dr · Richland',
    x: -705,
    z: 225,
    commuteSec: 135,
    pay: 92,
    onTimeBonus: 28,
    tasks: [
      { label: 'Inspect 32-pump fuel station & safety cones', durationSec: 4 },
      { label: 'Balance & torque customer tire set', durationSec: 4.5 },
      { label: 'Log EV charger & warehouse closing report', durationSec: 3.5 },
    ],
  },
  {
    id: 'job_dutch_bros',
    title: 'Drive-Thru Barista',
    workplace: 'Dutch Bros Coffee',
    locationLabel: 'Kennewick Ave · Kennewick',
    x: -115,
    z: 255,
    commuteSec: 75,
    pay: 58,
    onTimeBonus: 18,
    tasks: [
      { label: 'Dial in espresso grinder & milk steamers', durationSec: 3.5 },
      { label: 'Serve morning rush iced Rebels at window', durationSec: 4 },
      { label: 'Restock cups, ice bins & wipe counter', durationSec: 3 },
    ],
  },
  {
    id: 'job_threads',
    title: 'Retail Stylist',
    workplace: 'Tri-City Threads',
    locationLabel: 'Kennewick Ave · Kennewick',
    x: 82,
    z: 174,
    commuteSec: 80,
    pay: 64,
    onTimeBonus: 20,
    tasks: [
      { label: 'Unbox new shipment of shirts & snapbacks', durationSec: 3.5 },
      { label: 'Organize sneaker wall & shorts display', durationSec: 3.5 },
      { label: 'Ring up customers & lock register', durationSec: 3 },
    ],
  },
  {
    id: 'job_freight_depot',
    title: 'Freight Dock Loader',
    workplace: 'US-395 Freight Depot',
    locationLabel: 'Hwy 395 · Kennewick',
    x: -20,
    z: 278,
    commuteSec: 75,
    pay: 105,
    onTimeBonus: 32,
    tasks: [
      { label: 'Verify bills of lading for Pasco convoy', durationSec: 4 },
      { label: 'Load & strap cargo inside 53ft trailer', durationSec: 4.5 },
      { label: 'Complete DOT tire & brake pre-trip check', durationSec: 3.5 },
    ],
  },
  {
    id: 'job_kadlec',
    title: 'ER Supply Technician',
    workplace: 'Kadlec Regional Medical',
    locationLabel: 'Richland Waterfront',
    x: -475,
    z: 90,
    commuteSec: 120,
    pay: 98,
    onTimeBonus: 30,
    tasks: [
      { label: 'Prep trauma bays & sanitize stretchers', durationSec: 4 },
      { label: 'Deliver sterile supply carts to 3rd floor', durationSec: 4 },
      { label: 'Sign off Life Flight helipad clearance', durationSec: 3.5 },
    ],
  },
  {
    id: 'job_trios',
    title: 'Hospital Shift Clerk',
    workplace: 'Trios Southridge Hospital',
    locationLabel: 'Southridge · Kennewick',
    x: -85,
    z: 615,
    commuteSec: 115,
    pay: 94,
    onTimeBonus: 28,
    tasks: [
      { label: 'Check in ER patients & assign rooms', durationSec: 4 },
      { label: 'Restock triage medication cabinet', durationSec: 3.5 },
      { label: 'Coordinate ambulance bay handoff', durationSec: 3.5 },
    ],
  },
  {
    id: 'job_lourdes',
    title: 'Medical Logistics Crew',
    workplace: 'Lourdes Medical Center',
    locationLabel: 'Downtown Pasco',
    x: -225,
    z: -335,
    commuteSec: 130,
    pay: 96,
    onTimeBonus: 30,
    tasks: [
      { label: 'Unload blood bank & lab courier crates', durationSec: 4 },
      { label: 'Route clinic charts & emergency radios', durationSec: 4 },
      { label: 'Update night-shift patient handoff log', durationSec: 3.5 },
    ],
  },
  {
    id: 'job_fire_station',
    title: 'Fire Station #1 Duty',
    workplace: 'Kennewick Fire Station #1',
    locationLabel: 'Clearwater · Kennewick',
    x: 120,
    z: 285,
    commuteSec: 90,
    pay: 95,
    onTimeBonus: 30,
    tasks: [
      { label: 'Test ladder truck pumps & air packs', durationSec: 4 },
      { label: 'Flush & rack supply hoses in tower bay', durationSec: 4.5 },
      { label: 'Log county dispatch readiness check', durationSec: 3 },
    ],
  },
  {
    id: 'job_pasco_police',
    title: 'Station Security Officer',
    workplace: 'Pasco Police Station',
    locationLabel: 'Pasco Ave · Pasco',
    x: -120,
    z: -295,
    commuteSec: 130,
    pay: 110,
    onTimeBonus: 35,
    tasks: [
      { label: 'Review active BOLO board & beat map', durationSec: 4 },
      { label: 'Check cruiser dashcams & patrol radios', durationSec: 4 },
      { label: 'Complete precinct lobby watch & sign out', durationSec: 3.5 },
    ],
  },
  {
    id: 'job_uptown',
    title: 'Center Maintenance Crew',
    workplace: 'The Uptown Shopping Center',
    locationLabel: 'George Washington Way · Richland',
    x: -555,
    z: 35,
    commuteSec: 125,
    pay: 72,
    onTimeBonus: 22,
    tasks: [
      { label: 'Sweep outdoor mid-century walkways', durationSec: 3.5 },
      { label: 'Restock storefront signage & lamps', durationSec: 3.5 },
      { label: 'Close courtyard gates & submit report', durationSec: 3 },
    ],
  },
  {
    id: 'job_walmart_pasco',
    title: 'Overnight Stocker',
    workplace: 'Walmart Supercenter',
    locationLabel: 'Road 68 · Pasco',
    x: 350,
    z: -370,
    commuteSec: 145,
    pay: 68,
    onTimeBonus: 20,
    tasks: [
      { label: 'Pull grocery & electronics carts to floor', durationSec: 4 },
      { label: 'Scan shelf labels & rotate stock', durationSec: 3.5 },
      { label: 'Compact cardboard & clock out at desk', durationSec: 3 },
    ],
  },
];

export function matchJobForBuilding(label: string, fallbackX: number, fallbackZ: number): JobDef {
  const lbl = label.toLowerCase();
  if (lbl.includes('costco') && lbl.includes('richland')) return TRI_CITIES_JOBS[1];
  if (lbl.includes('costco')) return TRI_CITIES_JOBS[0];
  if (lbl.includes('dutch') || lbl.includes('coffee')) return TRI_CITIES_JOBS[2];
  if (lbl.includes('threads') || lbl.includes('drip') || lbl.includes('clothing')) return TRI_CITIES_JOBS[3];
  if (lbl.includes('depot') || lbl.includes('grain')) return TRI_CITIES_JOBS[4];
  if (lbl.includes('kadlec')) return TRI_CITIES_JOBS[5];
  if (lbl.includes('trios')) return TRI_CITIES_JOBS[6];
  if (lbl.includes('lourdes')) return TRI_CITIES_JOBS[7];
  if (lbl.includes('fire station')) return TRI_CITIES_JOBS[8];
  if (lbl.includes('police')) return TRI_CITIES_JOBS[9];
  if (lbl.includes('uptown')) return TRI_CITIES_JOBS[10];
  if (lbl.includes('walmart')) return TRI_CITIES_JOBS[11];

  return {
    id: `job_custom_${label.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
    title: 'Local Shift Worker',
    workplace: label,
    locationLabel: 'Tri-Cities, WA',
    x: fallbackX,
    z: fallbackZ,
    commuteSec: 95,
    pay: 68,
    onTimeBonus: 20,
    tasks: [
      { label: `Check in & prep ${label} front desk`, durationSec: 3.5 },
      { label: 'Complete main floor inventory & customer orders', durationSec: 4 },
      { label: 'Clean station & sign timecard with supervisor', durationSec: 3 },
    ],
  };
}
