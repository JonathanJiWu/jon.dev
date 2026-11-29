/**
 * Real airports, from OurAirports (public domain, https://ourairports.com/data/),
 * extracted for the airports this site flies from and to. Runway ends are the
 * published threshold positions; lengths and widths in metres, elevations in metres.
 * Chifeng's runway has no published coordinates there: it is placed on the airport
 * reference point along its designator's heading (see terrain.ts), at its current length.
 * Simulated use only.
 */
export interface RunwayData {
  /** Designators of the two ends, low end first, e.g. ['04L', '22R']. */
  ends: [string, string];
  /** Latitude, longitude of each end [deg]; empty when not published. */
  le: [number, number] | [];
  he: [number, number] | [];
  length: number;
  width: number;
}

export interface AirportData {
  ident: string;
  name: string;
  city: string;
  lat: number;
  lon: number;
  elevation: number;
  runways: RunwayData[];
}

export const AIRPORT_DATA: readonly AirportData[] = [
  {
    ident: 'KBOS',
    name: "Boston Logan International Airport",
    city: "Boston",
    lat: 42.36197,
    lon: -71.0079,
    elevation: 6.1,
    runways: [
      { ends: ['04L', '22R'], le: [42.357997, -71.014344], he: [42.378322, -71.004511], length: 2397, width: 46 },
      { ends: ['04R', '22L'], le: [42.351064, -71.011801], he: [42.376923, -70.999288], length: 3050, width: 46 },
      { ends: ['09', '27'], le: [42.35580063, -71.01290131], he: [42.36019897, -70.98770142], length: 2134, width: 46 },
      { ends: ['14', '32'], le: [42.35660171508789, -71.02330017089844], he: [42.34859848022461, -71.0082015991211], length: 1524, width: 30 },
      { ends: ['15L', '33R'], le: [42.373195, -71.008612], he: [42.368216, -71.001945], length: 779, width: 30 },
      { ends: ['15R', '33L'], le: [42.374298095703125, -71.01789855957031], he: [42.35459899902344, -70.9916000366211], length: 3073, width: 46 }
    ],
  },
  {
    ident: 'KBED',
    name: "Laurence G Hanscom Field",
    city: "Bedford",
    lat: 42.470001,
    lon: -71.289001,
    elevation: 40.5,
    runways: [
      { ends: ['05', '23'], le: [42.46340179, -71.29689789], he: [42.47460175, -71.28540039], length: 1557, width: 46 },
      { ends: ['11', '29'], le: [42.47180176, -71.30039978], he: [42.4693985, -71.27459717], length: 2137, width: 46 }
    ],
  },
  {
    ident: 'KSEA',
    name: "Seattle\u2013Tacoma International Airport",
    city: "Seattle",
    lat: 47.447943,
    lon: -122.310276,
    elevation: 132.0,
    runways: [
      { ends: ['16C', '34C'], le: [47.463799, -122.310997], he: [47.438, -122.310997], length: 2873, width: 46 },
      { ends: ['16L', '34R'], le: [47.463799, -122.307999], he: [47.431198, -122.307999], length: 3627, width: 46 },
      { ends: ['16R', '34L'], le: [47.463799, -122.318001], he: [47.440498, -122.318001], length: 2591, width: 46 }
    ],
  },
  {
    ident: 'KORD',
    name: "Chicago O'Hare International Airport",
    city: "Chicago",
    lat: 41.9786,
    lon: -87.9048,
    elevation: 207.3,
    runways: [
      { ends: ['04L', '22R'], le: [41.9817008972168, -87.91390228271484], he: [41.997501373291016, -87.89640045166016], length: 2286, width: 46 },
      { ends: ['04R', '22L'], le: [41.95330047607422, -87.89939880371094], he: [41.96989822387695, -87.87979888916016], length: 2461, width: 46 },
      { ends: ['09C', '27C'], le: [41.98831, -87.931584], he: [41.988326, -87.890211], length: 3427, width: 61 },
      { ends: ['09L', '27R'], le: [42.002830505371094, -87.92667388916016], he: [42.002830505371094, -87.89908599853516], length: 2286, width: 46 },
      { ends: ['09R', '27L'], le: [41.983894, -87.931569], he: [41.9839, -87.890155], length: 3432, width: 46 },
      { ends: ['10C', '28C'], le: [41.96569824, -87.9315033], he: [41.96569824, -87.89179993], length: 3292, width: 61 },
      { ends: ['10L', '28R'], le: [41.96900177001953, -87.93150329589844], he: [41.96910095214844, -87.88369750976562], length: 3962, width: 46 },
      { ends: ['10R', '28L'], le: [41.95719909667969, -87.92790222167969], he: [41.957244873046875, -87.9002914428711], length: 2286, width: 46 }
    ],
  },
  {
    ident: 'KPWM',
    name: "Portland International Jetport",
    city: "Portland",
    lat: 43.646198,
    lon: -70.309303,
    elevation: 23.2,
    runways: [
      { ends: ['11', '29'], le: [43.64590072631836, -70.32610321044922], he: [43.64400100708008, -70.29900360107422], length: 2195, width: 46 },
      { ends: ['18', '36'], le: [43.654499, -70.307297], he: [43.638451, -70.300664], length: 1859, width: 46 }
    ],
  },
  {
    ident: 'ZSPD',
    name: "Shanghai Pudong International Airport",
    city: "Shanghai (Pudong)",
    lat: 31.1434,
    lon: 121.805,
    elevation: 4.0,
    runways: [
      { ends: ['16L', '34R'], le: [31.160175323486328, 121.816162109375], he: [31.127574920654297, 121.82846069335938], length: 3800, width: 60 },
      { ends: ['16R', '34L'], le: [31.159000396728516, 121.81199645996094], he: [31.126399993896484, 121.8239974975586], length: 3800, width: 60 },
      { ends: ['17L', '35R'], le: [31.161300659179688, 121.78600311279297], he: [31.12700080871582, 121.79900360107422], length: 4000, width: 60 },
      { ends: ['17R', '35L'], le: [31.15483283996582, 121.78316497802734], he: [31.12566566467285, 121.7941665649414], length: 3400, width: 60 }
    ],
  },
  {
    ident: 'ZBAA',
    name: "Beijing Capital International Airport",
    city: "Beijing",
    lat: 40.077349,
    lon: 116.596702,
    elevation: 35.4,
    runways: [
      { ends: ['01', '19'], le: [40.058914, 116.617599], he: [40.092834, 116.612297], length: 3800, width: 60 },
      { ends: ['18L', '36R'], le: [40.089359, 116.594833], he: [40.055527, 116.600166], length: 3800, width: 60 },
      { ends: ['18R', '36L'], le: [40.102112, 116.569695], he: [40.073479, 116.574165], length: 3200, width: 50 }
    ],
  },
  {
    ident: 'ZSNJ',
    name: "Nanjing Lukou International Airport",
    city: "Nanjing",
    lat: 31.735032,
    lon: 118.865949,
    elevation: 14.9,
    runways: [
      { ends: ['06', '24'], le: [31.733400344848633, 118.84600067138672], he: [31.750600814819336, 118.87799835205078], length: 3600, width: 45 },
      { ends: ['07', '25'], le: [31.713510513305664, 118.84811401367188], he: [31.730710983276367, 118.88032531738281], length: 3600, width: 60 }
    ],
  },
  {
    ident: 'ZBCF',
    name: "Chifeng Yulong Airport",
    city: "Chifeng",
    lat: 42.159723,
    lon: 118.840971,
    elevation: 615.1,
    // OurAirports still has the old 1,760 m runway; it was lengthened to 2,800 m × 55 m
    // (CAAC statistics, via Wikipedia's "Chifeng Yulong Airport").
    runways: [{ ends: ['03', '21'], le: [], he: [], length: 2800, width: 55 }],
  },
];
