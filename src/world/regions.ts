import type { LatLon } from './geo';

/**
 * The places the site can fly: Boston, where every visit starts, and the destinations a
 * visitor can choose after takeoff. Each is a region of its own, flown on a local plane
 * around its airport: real elevation (its own .dem file), real runways, the lights of its
 * towns, and the five portfolio waypoints (the same idents everywhere, so the page's
 * sections work in any region).
 *
 * Simulated, abstracted maps: not for navigation.
 */

export type RegionId = 'BOS' | 'SEA' | 'ORD' | 'PWM' | 'PVG' | 'PEK' | 'NKG' | 'CIF';

/** A waypoint placed by hand. */
export interface FixSpec {
  ident: string;
  section: string;
  lat: number;
  lon: number;
}

/**
 * A waypoint loop generated around a single airport: out on a radial (the first fix 9 NM
 * out on `bearing`), around at 14 to 16 NM, and back in on the opposite radial, turning
 * the way `turn` says (+1 clockwise). The first and last fixes sit on lines to the
 * airport, so the approach to any runway joins without a reversal.
 */
export interface LoopSpec {
  bearing: number;
  turn: 1 | -1;
}

/** Lights of a town: [lat, lon, radius (m), number of lights]. */
export type Town = readonly [number, number, number, number];

export interface RegionDef {
  id: RegionId;
  /** The city, as the destination list shows it. */
  name: string;
  /** Where it is, for the destination list. */
  where: string;
  /** Airport idents: the main airport first; one airport flies circuits from it. */
  airports: readonly string[];
  /** Origin of the local plane. */
  origin: LatLon;
  /** Magnetic variation [deg], east positive. */
  variation: number;
  /** Elevation file under public/data/. */
  dem: string;
  /** The water surface [m]: sea level, or Lake Michigan's 176 m. */
  waterLevel: number;
  /** Contour interval for the map [m]. */
  contour: number;
  route: readonly FixSpec[] | LoopSpec;
  /** The fine part of the terrain mesh: centre and half-size along x (east) and z (south) [m]. */
  mesh: { x: [number, number]; z: [number, number] };
  towns: readonly Town[];
  highways?: readonly (readonly (readonly [number, number])[])[];
}

/** The sections, in page order, and the waypoint each one is. */
export const SECTION_FIXES: readonly { ident: string; section: string }[] = [
  { ident: 'ABOUT', section: 'about' },
  { ident: 'WORKS', section: 'work' },
  { ident: 'LOGBK', section: 'experience' },
  { ident: 'TEACH', section: 'beyond' },
  { ident: 'RADIO', section: 'contact' },
];

const SINGLE_AIRPORT_MESH = { x: [0, 33_000], z: [0, 33_000] } as { x: [number, number]; z: [number, number] };

export const REGIONS: Record<RegionId, RegionDef> = {
  BOS: {
    id: 'BOS',
    name: 'Boston',
    where: 'Massachusetts',
    airports: ['KBOS', 'KBED'],
    origin: { lat: 42.3656, lon: -71.0096 },
    variation: -14,
    dem: 'bos.dem',
    waterLevel: 0,
    contour: 10,
    // A U up the North Shore, west along the Merrimack Valley and back down to Hanscom.
    route: [
      { ident: 'ABOUT', section: 'about', lat: 42.5387, lon: -71.0479 }, // Lynnfield
      { ident: 'WORKS', section: 'work', lat: 42.6583, lon: -71.1368 }, // Andover
      { ident: 'LOGBK', section: 'experience', lat: 42.6912, lon: -71.2529 }, // Dracut
      { ident: 'TEACH', section: 'beyond', lat: 42.664, lon: -71.3624 }, // North Chelmsford
      { ident: 'RADIO', section: 'contact', lat: 42.5917, lon: -71.3867 }, // Chelmsford
    ],
    // Logan and Hanscom with every approach and base leg, and the route's U.
    mesh: { x: [-13_500, 31_000], z: [-11_500, 29_000] },
    towns: [
      [42.357, -71.059, 1400, 700], // Downtown Boston
      [42.3503, -71.081, 900, 300], // Back Bay
      [42.3381, -71.0476, 900, 260], // South Boston
      [42.3016, -71.0676, 1500, 380], // Dorchester
      [42.3152, -71.0914, 1000, 250], // Roxbury
      [42.3097, -71.1151, 900, 200], // Jamaica Plain
      [42.375, -71.039, 700, 180], // East Boston
      [42.3782, -71.0602, 600, 150], // Charlestown
      [42.3736, -71.1097, 1500, 450], // Cambridge
      [42.3876, -71.0995, 1100, 330], // Somerville
      [42.3318, -71.1212, 1000, 250], // Brookline
      [42.3918, -71.0328, 600, 170], // Chelsea
      [42.4084, -71.0537, 700, 170], // Everett
      [42.4084, -71.012, 900, 200], // Revere
      [42.3751, -70.9828, 500, 100], // Winthrop
      [42.4251, -71.0662, 900, 220], // Malden
      [42.4184, -71.1062, 1000, 220], // Medford
      [42.2529, -71.0023, 1500, 330], // Quincy
      [42.337, -71.2092, 2000, 330], // Newton
      [42.3709, -71.1828, 800, 170], // Watertown
      [42.3765, -71.2356, 1200, 240], // Waltham
      [42.4154, -71.1565, 1000, 180], // Arlington
      [42.4473, -71.2245, 1300, 150], // Lexington
      [42.4906, -71.276, 900, 80], // Bedford
      [42.5048, -71.1956, 1100, 140], // Burlington
      [42.4793, -71.1523, 1100, 180], // Woburn
      [42.4523, -71.137, 800, 110], // Winchester
      [42.4584, -71.0662, 700, 120], // Melrose
      [42.4801, -71.0995, 700, 100], // Stoneham
      [42.4648, -71.0101, 900, 120], // Saugus
      [42.4668, -70.9495, 1300, 300], // Lynn
      [42.4709, -70.9176, 600, 80], // Swampscott
      [42.5195, -70.8967, 1100, 200], // Salem
      [42.5279, -70.9287, 1300, 200], // Peabody
      [42.5584, -70.88, 1300, 180], // Beverly
      [42.5001, -70.8578, 700, 90], // Marblehead
      [42.5751, -70.9301, 1000, 110], // Danvers
      [42.5387, -71.0479, 800, 60], // Lynnfield
      [42.5065, -71.0723, 900, 120], // Wakefield
      [42.5257, -71.0953, 900, 110], // Reading
      [42.5465, -71.1737, 1000, 90], // Wilmington
      [42.5584, -71.2689, 1300, 120], // Billerica
      [42.6107, -71.2342, 1100, 110], // Tewksbury
      [42.6583, -71.1368, 1300, 140], // Andover
      [42.6987, -71.1351, 1100, 110], // North Andover
      [42.707, -71.1631, 1100, 260], // Lawrence
      [42.7262, -71.1909, 1200, 160], // Methuen
      [42.7762, -71.0773, 1400, 200], // Haverhill
      [42.6334, -71.3162, 1500, 330], // Lowell
      [42.6704, -71.302, 1100, 110], // Dracut
      [42.5998, -71.3673, 1200, 130], // Chelmsford
      [42.6765, -71.4245, 900, 60], // Tyngsborough
      [42.7654, -71.4676, 1500, 250], // Nashua
      [42.5793, -71.4378, 1100, 80], // Westford
      [42.4604, -71.3489, 1100, 80], // Concord
      [42.4851, -71.4328, 1100, 80], // Acton
      [42.4259, -71.304, 900, 40], // Lincoln
      [42.3834, -71.4162, 1100, 70], // Sudbury
      [42.3626, -71.3614, 1000, 70], // Wayland
      [42.3667, -71.3031, 1100, 50], // Weston
      [42.2968, -71.2924, 1100, 120], // Wellesley
      [42.2809, -71.2378, 1100, 120], // Needham
      [42.2418, -71.1662, 1000, 110], // Dedham
      [42.2495, -71.0662, 1100, 100], // Milton
      [42.2079, -71.004, 1200, 120], // Braintree
      [42.2181, -70.941, 1300, 140], // Weymouth
      [42.302, -70.9078, 500, 60], // Hull
      [42.2793, -71.4162, 1500, 220], // Framingham
      [42.2834, -71.3495, 1100, 130], // Natick
    ],
    // I-93, Route 128/I-95, the Pike, Route 1, I-495, Route 3, Route 2 (simplified).
    highways: [
      [[42.22, -71.02], [42.255, -71.03], [42.29, -71.045], [42.32, -71.056], [42.348, -71.06], [42.37, -71.064], [42.393, -71.08], [42.415, -71.1], [42.45, -71.105], [42.49, -71.112], [42.53, -71.13], [42.58, -71.16], [42.64, -71.18], [42.7, -71.195]],
      [[42.22, -71.03], [42.23, -71.16], [42.29, -71.23], [42.34, -71.26], [42.39, -71.26], [42.44, -71.25], [42.49, -71.2], [42.51, -71.15], [42.51, -71.07], [42.53, -71.03], [42.55, -70.96]],
      [[42.348, -71.06], [42.35, -71.1], [42.355, -71.15], [42.35, -71.2], [42.33, -71.25], [42.31, -71.32], [42.3, -71.4]],
      [[42.39, -71.035], [42.42, -71.015], [42.47, -71.01], [42.53, -70.99], [42.58, -70.96]],
      [[42.5, -71.5], [42.57, -71.43], [42.62, -71.33], [42.66, -71.18], [42.72, -71.13], [42.77, -71.08]],
      [[42.49, -71.2], [42.54, -71.26], [42.59, -71.33], [42.67, -71.43]],
      [[42.395, -71.14], [42.415, -71.17], [42.435, -71.26], [42.46, -71.35], [42.47, -71.43]],
    ],
  },
  SEA: {
    id: 'SEA',
    name: 'Seattle',
    where: 'Washington',
    airports: ['KSEA'],
    origin: { lat: 47.447943, lon: -122.310276 },
    variation: 15,
    dem: 'sea.dem',
    waterLevel: 0,
    contour: 20,
    // North over downtown Seattle, east by Bellevue to the Cascade foothills, back from the south.
    route: { bearing: 0, turn: 1 },
    mesh: SINGLE_AIRPORT_MESH,
    towns: [
      [47.6062, -122.3321, 1400, 600], // Downtown
      [47.6253, -122.3222, 800, 200], // Capitol Hill
      [47.6687, -122.3847, 900, 180], // Ballard
      [47.6614, -122.3133, 900, 200], // University District
      [47.5667, -122.3868, 1200, 200], // West Seattle
      [47.56, -122.29, 1300, 240], // Beacon Hill, Rainier Valley
      [47.6101, -122.2015, 1300, 300], // Bellevue
      [47.674, -122.1215, 1200, 180], // Redmond
      [47.6769, -122.206, 1000, 150], // Kirkland
      [47.4829, -122.2171, 1100, 200], // Renton
      [47.3809, -122.2348, 1300, 220], // Kent
      [47.4704, -122.3468, 900, 150], // Burien
      [47.474, -122.261, 700, 120], // Tukwila
      [47.3223, -122.3126, 1300, 200], // Federal Way
      [47.3073, -122.2285, 1100, 160], // Auburn
      [47.2529, -122.4443, 1700, 380], // Tacoma
      [47.5301, -122.0326, 900, 90], // Issaquah
      [47.5673, -122.6326, 1100, 150], // Bremerton
      [47.7557, -122.3415, 1000, 150], // Shoreline
      [47.8209, -122.3151, 1000, 140], // Lynnwood
      [47.979, -122.2021, 1400, 220], // Everett
      [47.1854, -122.2929, 1000, 140], // Puyallup
      [47.5707, -122.2221, 700, 80], // Mercer Island
      [47.4473, -122.4599, 800, 30], // Vashon
    ],
  },
  ORD: {
    id: 'ORD',
    name: 'Chicago',
    where: 'Illinois',
    airports: ['KORD'],
    origin: { lat: 41.9786, lon: -87.9048 },
    variation: -3.5,
    dem: 'ord.dem',
    waterLevel: 176,
    contour: 5,
    // South-east over Cicero to the Loop, up the lakefront to Evanston, back from the north.
    route: { bearing: 150, turn: -1 },
    mesh: SINGLE_AIRPORT_MESH,
    towns: [
      [41.8819, -87.6278, 1300, 650], // The Loop
      [41.9214, -87.6513, 1300, 350], // Lincoln Park
      [41.95, -87.66, 1300, 320], // Lakeview, Uptown
      [41.88, -87.72, 1800, 350], // West Side
      [41.8, -87.62, 2200, 420], // South Side
      [41.7943, -87.5907, 800, 140], // Hyde Park
      [41.72, -87.63, 2000, 300], // Far South Side
      [41.95, -87.77, 1800, 320], // Northwest Side
      [42.0451, -87.6877, 1100, 200], // Evanston
      [42.0324, -87.7416, 1000, 160], // Skokie
      [42.0334, -87.8834, 1000, 150], // Des Plaines
      [42.0111, -87.8406, 800, 110], // Park Ridge
      [42.0334, -88.0834, 1300, 200], // Schaumburg
      [42.0884, -87.9806, 1200, 180], // Arlington Heights
      [42.0039, -87.9703, 1000, 130], // Elk Grove Village
      [41.885, -87.7845, 800, 150], // Oak Park
      [41.8456, -87.7539, 800, 150], // Cicero
      [41.8328, -87.929, 900, 110], // Oak Brook
      [41.7508, -88.1535, 1500, 220], // Naperville
      [41.8995, -87.9403, 900, 130], // Elmhurst
      [41.8089, -88.0112, 1000, 130], // Downers Grove
      [41.525, -88.0817, 1500, 200], // Joliet
      [41.8661, -88.107, 1000, 120], // Wheaton
      [42.1103, -88.0342, 1000, 130], // Palatine
      [42.0698, -87.7878, 1000, 130], // Glenview
      [41.6303, -87.8539, 1100, 140], // Orland Park
      [41.5934, -87.3464, 1300, 180], // Gary
    ],
  },
  PWM: {
    id: 'PWM',
    name: 'Portland',
    where: 'Maine',
    airports: ['KPWM'],
    origin: { lat: 43.646198, lon: -70.309303 },
    variation: -15.5,
    dem: 'pwm.dem',
    waterLevel: 0,
    contour: 10,
    // Inland: Westbrook and Gorham, south-west to the coast at Saco, back over Cape Elizabeth.
    route: { bearing: 330, turn: -1 },
    mesh: SINGLE_AIRPORT_MESH,
    towns: [
      [43.6591, -70.2568, 900, 300], // Downtown Portland
      [43.6415, -70.2409, 900, 180], // South Portland
      [43.677, -70.3712, 800, 120], // Westbrook
      [43.729, -70.242, 900, 80], // Falmouth
      [43.5781, -70.3217, 1000, 100], // Scarborough
      [43.5637, -70.2, 800, 60], // Cape Elizabeth
      [43.6795, -70.4442, 900, 70], // Gorham
      [43.5009, -70.4428, 900, 110], // Saco
      [43.4926, -70.4534, 900, 130], // Biddeford
      [43.5173, -70.3776, 700, 80], // Old Orchard Beach
      [43.8006, -70.1867, 700, 60], // Yarmouth
      [43.857, -70.1031, 700, 60], // Freeport
      [43.8001, -70.4069, 900, 70], // Windham
      [43.7362, -70.5509, 900, 40], // Standish
      [44.1004, -70.2148, 1100, 160], // Lewiston
      [43.9145, -69.9653, 900, 100], // Brunswick
    ],
  },
  PVG: {
    id: 'PVG',
    name: 'Shanghai',
    where: 'China',
    airports: ['ZSPD'],
    origin: { lat: 31.1434, lon: 121.805 },
    variation: -6.5,
    dem: 'pvg.dem',
    waterLevel: 0,
    contour: 5,
    // West over Pudong's towns, south toward Lingang, back in from the sea.
    route: { bearing: 270, turn: -1 },
    mesh: SINGLE_AIRPORT_MESH,
    towns: [
      [31.2397, 121.4998, 1500, 600], // Lujiazui
      [31.2304, 121.4737, 1300, 550], // The Bund, Huangpu
      [31.229, 121.448, 1300, 450], // Jing'an
      [31.188, 121.437, 1500, 420], // Xuhui
      [31.22, 121.42, 1200, 320], // Changning
      [31.249, 121.397, 1300, 320], // Putuo
      [31.27, 121.52, 1500, 420], // Hongkou, Yangpu
      [31.205, 121.59, 1500, 280], // Zhangjiang
      [31.26, 121.6, 1300, 220], // Jinqiao
      [31.19, 121.7, 1100, 200], // Chuansha
      [31.05, 121.76, 1100, 150], // Huinan
      [30.9, 121.93, 1300, 150], // Lingang
      [31.11, 121.57, 1100, 180], // Zhoupu
      [31.11, 121.38, 1800, 320], // Minhang
      [31.4, 121.49, 1700, 280], // Baoshan
      [31.35, 121.59, 1000, 120], // Gaoqiao
      [30.92, 121.47, 1500, 180], // Fengxian
      [31.03, 121.22, 1600, 200], // Songjiang
      [31.38, 121.26, 1400, 180], // Jiading
      [31.15, 121.11, 1300, 140], // Qingpu
      [31.197, 121.336, 1100, 200], // Hongqiao
      [31.38, 121.75, 1000, 60], // Changxing Island
    ],
  },
  PEK: {
    id: 'PEK',
    name: 'Beijing',
    where: 'China',
    airports: ['ZBAA'],
    origin: { lat: 40.077349, lon: 116.596702 },
    variation: -7.5,
    dem: 'pek.dem',
    waterLevel: 0,
    contour: 10,
    // South past the CBD, west over Haidian, north toward the hills, home from Shunyi.
    route: { bearing: 180, turn: 1 },
    mesh: SINGLE_AIRPORT_MESH,
    towns: [
      [39.915, 116.397, 2000, 700], // Dongcheng, Xicheng
      [39.915, 116.46, 1800, 550], // Chaoyang CBD
      [39.99, 116.47, 1800, 420], // Sanlitun, Wangjing
      [39.96, 116.3, 2200, 500], // Haidian
      [39.86, 116.29, 2000, 380], // Fengtai
      [39.91, 116.2, 1300, 220], // Shijingshan
      [39.91, 116.66, 1800, 320], // Tongzhou
      [40.13, 116.65, 1500, 240], // Shunyi
      [40.22, 116.23, 1600, 240], // Changping
      [39.73, 116.34, 1800, 280], // Daxing
      [39.79, 116.51, 1300, 200], // Yizhuang
      [40.32, 116.63, 1100, 120], // Huairou
      [40.38, 116.84, 1100, 110], // Miyun
      [40.14, 117.12, 1000, 100], // Pinggu
      [39.94, 116.1, 1000, 110], // Mentougou
      [39.73, 116.14, 1300, 150], // Fangshan
      [39.95, 116.82, 1200, 160], // Yanjiao
      [39.54, 116.68, 1500, 200], // Langfang
    ],
  },
  NKG: {
    id: 'NKG',
    name: 'Nanjing',
    where: 'China',
    airports: ['ZSNJ'],
    origin: { lat: 31.735032, lon: 118.865949 },
    variation: -5.5,
    dem: 'nkg.dem',
    waterLevel: 0,
    contour: 10,
    // North toward the city's south side, west to the Ma'anshan border, back from the south.
    route: { bearing: 0, turn: -1 },
    mesh: SINGLE_AIRPORT_MESH,
    towns: [
      [32.042, 118.784, 1800, 650], // Xinjiekou
      [32.066, 118.769, 1500, 420], // Gulou
      [32.05, 118.8, 1300, 320], // Xuanwu
      [32.01, 118.79, 1500, 380], // Qinhuai
      [32.0, 118.73, 1500, 300], // Jianye
      [31.99, 118.78, 1200, 220], // Yuhuatai
      [32.1, 118.91, 1500, 240], // Qixia
      [32.06, 118.63, 1500, 240], // Pukou
      [31.95, 118.84, 1800, 320], // Jiangning
      [31.65, 119.03, 1300, 150], // Lishui
      [32.32, 118.83, 1300, 150], // Luhe
      [31.95, 119.17, 1200, 140], // Jurong
      [31.69, 118.5, 1500, 240], // Ma'anshan
      [32.19, 119.43, 1600, 260], // Zhenjiang
      [31.33, 118.88, 1100, 110], // Gaochun
      [31.56, 118.5, 900, 80], // Dangtu
      [32.3, 118.31, 1500, 200], // Chuzhou
    ],
  },
  CIF: {
    id: 'CIF',
    name: 'Chifeng',
    where: 'Inner Mongolia, China',
    airports: ['ZBCF'],
    origin: { lat: 42.159723, lon: 118.840971 },
    variation: -8.5,
    dem: 'cif.dem',
    waterLevel: 0,
    contour: 20,
    // North past the city, east over the hills, back in from the south-east.
    route: { bearing: 330, turn: 1 },
    mesh: SINGLE_AIRPORT_MESH,
    towns: [
      [42.27, 118.96, 1500, 420], // Hongshan, central Chifeng
      [42.29, 118.92, 1400, 300], // Songshan
      [42.04, 119.29, 1100, 120], // Yuanbaoshan
      [42.03, 119.28, 900, 80], // Pingzhuang
      [41.6, 119.34, 1000, 100], // Ningcheng
      [41.93, 118.7, 1000, 100], // Harqin
      [42.29, 119.92, 1000, 80], // Aohan
      [42.93, 119.02, 1000, 80], // Ongniud
      [42.21, 118.8, 700, 40], // Xiaoniuqun
    ],
  },
};

/** The destinations, in the order the list shows them (Boston, home, first). */
export const REGION_ORDER: readonly RegionId[] = ['BOS', 'SEA', 'ORD', 'PWM', 'PVG', 'PEK', 'NKG', 'CIF'];

export function isRegionId(id: string | null | undefined): id is RegionId {
  return !!id && id in REGIONS;
}
