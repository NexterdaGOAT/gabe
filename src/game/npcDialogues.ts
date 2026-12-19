export interface NpcPersona {
  name: string;
  role: string;
  lines: string[];
  questId?: string;
}

export interface SideQuestDef {
  id: string;
  title: string;
  giver: string;
  intro: string;
  objective: string;
  targetX: number;
  targetZ: number;
  radius: number;
  reward: number;
  requiresFast?: boolean; // Must be driving >= 45 MPH near target or any vehicle
  requiresVehicle?: boolean;
  wantedBurst?: number;
}

export const SIDE_QUESTS: SideQuestDef[] = [
  {
    id: 'sq_coffee_run',
    title: 'Dutch Bros Rush',
    giver: 'Elena · Barista',
    intro: 'Gabe! The night shift at Kadlec Medical is falling asleep. Grab these iced Rebels and get to Kadlec Hospital fast!',
    objective: 'Deliver coffee run to Kadlec Medical Center',
    targetX: -480,
    targetZ: 120,
    radius: 30,
    reward: 1800,
  },
  {
    id: 'sq_school_rival',
    title: 'Cross-River Rivalry',
    giver: 'Coach Miller · Kamiakin',
    intro: 'Someone swiped our playbook before Friday night lights! Race north across the river to Pasco High and grab it back.',
    objective: 'Reach Pasco High School',
    targetX: -120,
    targetZ: -310,
    radius: 30,
    reward: 2200,
  },
  {
    id: 'sq_winery_vip',
    title: 'Red Mountain Vintage',
    giver: 'Sofia · Sommelier',
    intro: 'Our top buyer is landing at Tri-Cities Airport in minutes. Run this reserve crate to the Red Mountain Winery patio first!',
    objective: 'Reach Red Mountain Winery in West Richland',
    targetX: -610,
    targetZ: 340,
    radius: 32,
    reward: 2400,
  },
  {
    id: 'sq_casino_drop',
    title: 'Wild River High Roller',
    giver: 'Vinny · Pit Boss',
    intro: 'Bring a slick ride straight up to Wild River Casino on Highway 395—big tip waiting if WSP doesn’t clip your bumper!',
    objective: 'Arrive at Wild River Casino in any vehicle',
    targetX: 280,
    targetZ: 340,
    radius: 30,
    reward: 3200,
    requiresVehicle: true,
    wantedBurst: 1,
  },
  {
    id: 'sq_arena_night',
    title: 'Game Night at Toyota Center',
    giver: 'Tyler · Hockey Fan',
    intro: 'Puck drop is in two minutes! Haul over to Toyota Center Arena next to Columbia Center Mall and let’s make some noise.',
    objective: 'Reach Toyota Center Arena',
    targetX: -395,
    targetZ: 280,
    radius: 34,
    reward: 2000,
  },
  {
    id: 'sq_winco_haul',
    title: 'WinCo Midnight Restock',
    giver: 'Ray · Pasco Chef',
    intro: 'We’re completely out of salsa and bulk tortillas! Hit WinCo Foods in Kennewick and keep the engine humming.',
    objective: 'Reach WinCo Foods Supermarket',
    targetX: 165,
    targetZ: 305,
    radius: 32,
    reward: 1900,
  },
  {
    id: 'sq_wsu_intel',
    title: 'Cougar Campus Drop',
    giver: 'Dr. Patel · WSU Labs',
    intro: 'Get this river telemetry drive straight to WSU Tri-Cities on the Richland bank before the sunset fog rolls in.',
    objective: 'Deliver drive to WSU Tri-Cities',
    targetX: -560,
    targetZ: -120,
    radius: 32,
    reward: 2600,
  },
  {
    id: 'sq_library_books',
    title: 'Overdue Since ’09',
    giver: 'Mrs. Alvarez · Librarian',
    intro: 'I’ve got fifty bucks says you can’t return a box of dusty maps to Mid-Columbia Library without scratching that hypercar.',
    objective: 'Reach Mid-Columbia Library',
    targetX: -12,
    targetZ: 360,
    radius: 28,
    reward: 1600,
  },
  {
    id: 'sq_fire_drill',
    title: 'Three-Alarm Haul',
    giver: 'Chief Brooks · KFD #1',
    intro: 'We need extra hoses at Columbia Park Lodge—hit the gas over to the Kennewick Fire Station right now!',
    objective: 'Report to Kennewick Fire Station #1',
    targetX: 120,
    targetZ: 270,
    radius: 30,
    reward: 2500,
  },
  {
    id: 'sq_sagewood_run',
    title: 'Sagewood Supply Run',
    giver: 'Principal Rivera · Sagewood',
    intro: 'We’re waiting on art boxes out in Sagewood in South Richland! Swing past Sagewood Elementary before the bell rings.',
    objective: 'Deliver supplies to Sagewood Elementary',
    targetX: -610,
    targetZ: 455,
    radius: 32,
    reward: 2100,
  },
  {
    id: 'sq_southridge_cup',
    title: 'Southridge Championship Run',
    giver: 'Coach Vance · Southridge',
    intro: 'The tournament trophy is still across I-182! Haul down to Southridge High School and bring home the hardware.',
    objective: 'Reach Southridge High School',
    targetX: -285,
    targetZ: 590,
    radius: 34,
    reward: 2300,
  },
  {
    id: 'sq_gesa_game',
    title: 'Dust Devils First Pitch',
    giver: 'Dusty Mike · Gesa Stadium',
    intro: 'First pitch is almost here in East Pasco! Race a ride up to Gesa Stadium and beat the highway rush.',
    objective: 'Arrive at Gesa Stadium in any vehicle',
    targetX: 240,
    targetZ: -335,
    radius: 36,
    reward: 2800,
    requiresVehicle: true,
  },
];

export const NPC_PERSONAS: NpcPersona[] = [
  {
    name: 'Elena',
    role: 'Dutch Bros Barista',
    questId: 'sq_coffee_run',
    lines: [
      'Double-blended Golden Eagle? Coming right up—try not to spill it drifting off the Cable Bridge!',
      'It’s 102 degrees in Kennewick and somehow the drive-thru line still wraps around Clearwater.',
      'Hit me up with T anytime if you need a coffee run side hustle for quick cash.',
    ],
  },
  {
    name: 'Coach Miller',
    role: 'Kamiakin Braves',
    questId: 'sq_school_rival',
    lines: [
      'Blue Bridge traffic is wild today, kid. Kamiakin vs Richland Friday night is gonna be electric!',
      'Tell Gabe and Lucas to stay off the school turf with those semi trucks!',
      'Press E at any school doorway if you want to peek inside the classrooms and lockers.',
    ],
  },
  {
    name: 'Ray',
    role: 'Pasco Taco Chef',
    questId: 'sq_winco_haul',
    lines: [
      'Best carne asada east of the Cascades, guaranteed. Don’t believe what Richland says.',
      'Every trucker rolling down Highway 395 knows where the real late-night tacos are.',
      'If WSP chases you past my stand, tell ‘em I never saw your red Freightliner!',
    ],
  },
  {
    name: 'Sofia',
    role: 'Red Mountain Sommelier',
    questId: 'sq_winery_vip',
    lines: [
      'Sunset over the Columbia with a glass of Cabernet—better than any place in California.',
      'Watch out for the speed traps heading west toward Red Mountain Winery!',
      'Step inside the tasting room anytime—there’s usually a cash tip jar behind the bar.',
    ],
  },
  {
    name: 'Tyler',
    role: 'Tri-City Americans Fan',
    questId: 'sq_arena_night',
    lines: [
      'Let’s go Ams! Toyota Center is gonna be packed right next to Columbia Center Mall tonight.',
      'Bro is that a Leonida GT-X? Let me hear that twin-turbo rip down Kennewick Ave!',
      'If you lose the cops inside the arena or mall, they usually give up fast.',
    ],
  },
  {
    name: 'Dr. Patel',
    role: 'WSU Tri-Cities Researcher',
    questId: 'sq_wsu_intel',
    lines: [
      'Go Cougs! We’re tracking river currents between the Blue Bridge and Clover Island.',
      'That glowing blue reactor hall inside the Hanford tower? Totally check it out—just don’t touch the rod!',
      'You can walk inside literally every house, shop, school, and tower in town now.',
    ],
  },
  {
    name: 'Vinny',
    role: 'Wild River Pit Boss',
    questId: 'sq_casino_drop',
    lines: [
      'The blackjack table inside Wild River Casino is hot tonight—keep your eyes open.',
      'Need bail money after WSP busts you? Try collecting all 10 hidden golden briefcases around town.',
      'Gabe drives like a freight train; Lucas shoots like a sniper. Heck of a crew.',
    ],
  },
  {
    name: 'Mrs. Alvarez',
    role: 'Mid-Columbia Librarian',
    questId: 'sq_library_books',
    lines: [
      'Keep the horn volume down near the library, Gabe—some of us are reading!',
      'Fun fact: the Ed Hendler Cable Bridge lit up the whole river when it opened in 1978.',
      'I heard someone stashed extra cash in the back of almost every office lobby.',
    ],
  },
  {
    name: 'Chief Brooks',
    role: 'Kennewick Fire #1',
    questId: 'sq_fire_drill',
    lines: [
      'Keep those RPG rockets away from the grain elevators, okay pal? My crew is busy enough.',
      'We’ve got a shiny red engine parked inside Station #1 if you want to check out the bay.',
      'Summer dust storms roll off the Horse Heaven Hills fast—keep your lights on.',
    ],
  },
  {
    name: 'Marcus',
    role: 'Mall Shopper',
    lines: [
      'Columbia Center Mall still hits different—the skylight food court inside is super clean.',
      'I saw a purple hypercar doing 130 down I-182 five minutes ago. Was that you?',
      'Hit P on your phone if you need a fresh car dropped straight onto the curb.',
    ],
  },
  {
    name: 'Grandpa Hank',
    role: 'Clover Island Regular',
    lines: [
      'Walk up the lighthouse doorway and watch that giant brass Fresnel beam spin!',
      'Nothing beats golden hour looking across the river at Pasco.',
      'Back in my day we didn’t have helicopters landing right next to the lighthouse.',
    ],
  },
  {
    name: 'Chloe',
    role: 'Richland Runner',
    lines: [
      'Howard Amon Park is the best trail in Washington—as long as nobody’s setting off rockets!',
      'Have you seen the houses down the neighborhood streets? You can actually walk right inside them.',
      'Press Tab for the full GPS map and click anywhere to drop a purple waypoint.',
    ],
  },
  {
    name: 'Principal Rivera',
    role: 'Sagewood Elementary',
    questId: 'sq_sagewood_run',
    lines: [
      'Welcome to Sagewood! Best quiet neighborhood in South Richland—well, until you roll by in a hypercar.',
      'Sage Crest and Sagebrush are right around the bend too, and every single school has an interior you can explore.',
      'Check the houses along Sagewood St—you can walk right through the front doors with E.',
    ],
  },
  {
    name: 'Coach Vance',
    role: 'Southridge Suns',
    questId: 'sq_southridge_cup',
    lines: [
      'Southridge Sports Complex and the high school stay packed all weekend long!',
      'If you’re cutting down I-182 past Costco and Target, watch out for WSP cruisers.',
      'Gabe and Lucas have to swing by Desert Hills Middle and Chiawana High before sunset.',
    ],
  },
  {
    name: 'Dusty Mike',
    role: 'Gesa Stadium Announcer',
    questId: 'sq_gesa_game',
    lines: [
      'Welcome to Gesa Stadium, home of the Tri-City Dust Devils! Grab a hot dog inside the concourse.',
      'Right next door is Delta STEM High and Walmart—East Pasco’s blowing up!',
      'Take the long way past Sacagawea State Park and B Reactor Museum if you want a wild drive.',
    ],
  },
  {
    name: 'Keton',
    role: 'US-395 Crew',
    lines: [
      'Yo Gabe! Ready to run Highway 395? Me and Jamalrius got the whole Tri-Cities scoped out.',
      'Check out Tri-City Threads on Kennewick Ave if you want fresh shirts, caps, shorts, or kicks.',
      'When you hit Clover Island in a chopper, call it on the radio—we’ll be watching from the lighthouse!',
    ],
  },
  {
    name: 'Jamalrius',
    role: 'Richland Lookout',
    lines: [
      'What’s good! Stay sharp—WSP has officers walking beats on foot now and they join any chase fast.',
      'Me and Keton heard the Wild River Casino slots are paying out hot tonight.',
      'Let’s show Sheriff Vance that Gabe, Lucas, Keton, and Jamalrius run Kennewick, Pasco, and Richland!',
    ],
  },
];

export const HOSTILE_COP_LINES = [
  'WSP! Freeze right there and drop the weapon!',
  'All units, suspect spotted along Highway 395—box ‘em in!',
  'End of the line, Gabe! Pull over before we bring in the chopper!',
];
