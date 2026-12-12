/**
 * Everything the site says about Jonathan, in one place.
 *
 * Source of truth: the résumé. Keep claims here factual and current. To add a role,
 * append to `experience`; to add a project, add a Markdown file in
 * src/content/projects/.
 */

export interface Role {
  title: string;
  org: string;
  /** 'YYYY-MM' */
  start: string;
  /** 'YYYY-MM', or null while current */
  end: string | null;
  location: string;
  /** A short tag beside the dates, such as 'Part-time' or 'Freelance'. */
  tag?: string;
  /** Which group of the Experience section it sits in; the groups show in the order of their first role. */
  group?: string;
  highlights: string[];
}

export interface Credential {
  credential: string;
  school: string;
  years: string;
  note?: string;
}

export interface SkillGroup {
  group: string;
  items: string[];
}

export const profile = {
  name: 'Jonathan Wu',
  title: 'Software Engineer',
  focus: 'Real-time simulation',
  location: 'Greater Boston',
  email: 'jonathanwubrave@gmail.com',
  links: {
    linkedin: 'https://www.linkedin.com/in/jonathanjiwu',
    github: 'https://github.com/JonathanJiWu',
    writing: 'https://criticalbits.substack.com',
  },
  source: 'https://github.com/JonathanJiWu/jon.dev',
  /** Used for <meta name="description"> and social cards. */
  description:
    'Jonathan Wu is a software engineer focused on simulation software: aircraft systems and cockpit displays in C++ for flight simulators. Now studying for an MS in Computer Science at Northeastern.',
};

export const intro = {
  lead: 'I build simulation software: aircraft systems, cockpit displays and the logic behind them, in C++.',
  sub: 'MS in Computer Science at Northeastern · Robotics instructor in Greater Boston',
};

/** Draft bio, written from the résumé. Rewrite it in your own voice. */
export const about: string[] = [
  'I’m a software engineer focused on simulation software. For more than three years at Military Visualizations (MilViz), I built aircraft systems in C++ for flight-simulator add-ons on Lockheed Martin’s Prepar3D and Microsoft Flight Simulator.',
  'That meant bleed-air and environmental-control logic, cruise-control algorithms, flight-computer calculations, GPS integration, and cockpit instruments and radar displays drawn with Direct2D. Projects included the C-130J and other military aircraft such as the AC-130J, T-6A and TH-1H, and several add-ons became best sellers.',
  'Today I’m working toward an MS in Computer Science at Northeastern University and teaching programming and robotics to K–12 students around Boston. I also build my own projects: an AI pipeline that turns Reddit threads into cited digests and podcast-style episodes, a novel-planning app, two games and the flight simulation this site runs on.',
  'The route here wasn’t a straight line: English literature in Shanghai, operations in Beijing, public administration and policy research in Chicago, then repairing and upgrading computers in Boston before a software engineering program at Per Scholas.',
];

export const facts: { label: string; value: string }[] = [
  { label: 'Based in', value: 'Greater Boston' },
  { label: 'Focus', value: 'Simulation software, C++, cockpit displays' },
  { label: 'Studying', value: 'MS in Computer Science, Northeastern (2026 – 2028)' },
  { label: 'Shipped', value: 'Add-ons for Microsoft Flight Simulator and Prepar3D' },
  { label: 'Languages', value: 'Mandarin (native), English (native)' },
];

/**
 * The route here, for the About section's figure: each city, when, and what happened
 * there. A summary of the entries below (experience, earlierExperience, additional,
 * education), not new claims; ICAO codes as on the cockpit's About display.
 */
export const routeHere: { ident: string; city: string; years: string; items: string[] }[] = [
  { ident: 'ZSPD', city: 'Shanghai', years: '2008 – 2012', items: ['BA, English Literature · Shanghai Normal University'] },
  { ident: 'ZBAA', city: 'Beijing', years: '2013 – 2014', items: ['Marketing, then operations management · CapitaLand'] },
  {
    ident: 'KORD',
    city: 'Chicago',
    years: '2014 – 2016',
    items: ['Master of Public Administration · Illinois Tech', 'Policy research · Center for Tax and Budget Accountability', 'Community boards and communications'],
  },
  {
    ident: 'KBOS',
    city: 'Boston',
    years: '2020 – now',
    items: [
      'Hardware technician, then assistant team lead · FY International',
      'Software engineering certificate · Per Scholas',
      'Software engineer, flight-simulator add-ons · MilViz',
      'CS and robotics instructor',
      'MS in Computer Science · Northeastern',
    ],
  },
];

/** How I work. */
export const strengths: { title: string; body: string }[] = [
  { title: 'Methodical', body: 'I work step by step: a hypothesis, a test, a measurement, and a check before anything ships.' },
  { title: 'Careful', body: 'In more than three years at MilViz, I never once broke the codebase.' },
  { title: 'Thorough', body: 'I learn a system end to end, from its source, before I change it, and I write down what I find.' },
  { title: 'Proactive', body: 'I ask the obvious questions and raise problems early, before they get expensive, then see them through.' },
  { title: 'Articulate', body: 'I explain complex systems simply, and I teach code and robotics to K–12 students.' },
  { title: 'Organized', body: 'I keep notes, tickets and files where the next person can find them.' },
];

export const interests: string[] = ['Space', 'Science fiction', 'Movies', 'Games', 'Hardware', 'Rock music', 'History', 'The stories cultures tell'];

/** The roles I’m looking for: the fields I’d most like to work in first, then the others. */
export const lookingFor = {
  role: 'Software engineering',
  domains: ['Simulation, modeling and CAD', 'Aerospace and defense', 'Robotics', 'Games', 'Scientific computing'],
  more: [
    'Hardware and consumer electronics',
    'VR and AR',
    'Chip design',
    'Medical devices',
    'Quality assurance and test',
    'Digital education',
    'Finance',
    'SaaS and commercial applications',
  ],
  also: 'Open to hands-on technician roles too: avionics, computer hardware, VR, data centers, IT and networks, semiconductors, manufacturing and research labs.',
};

export const skills: SkillGroup[] = [
  {
    group: 'Programming',
    items: ['C++', 'Python', 'JavaScript', 'TypeScript (personal)', 'Java', 'Kotlin (personal)'],
  },
  {
    group: 'Engineering',
    items: ['Aircraft systems logic', 'Cockpit instruments and displays', 'Radar display behavior', 'Object-oriented design', 'Debugging and troubleshooting'],
  },
  {
    group: 'Simulation & graphics',
    items: ['Prepar3D', 'Microsoft Flight Simulator', 'Direct2D', 'Godot (personal)', 'Unreal Engine (personal)', 'Three.js (personal)', 'Raylib (personal)'],
  },
  {
    group: 'Web & apps (personal)',
    items: ['React and React Native', 'Node.js', 'FastAPI'],
  },
  {
    group: 'Testing & CI (personal)',
    items: ['Playwright', 'pytest', 'Vitest', 'GitHub Actions'],
  },
  {
    group: 'Workflow',
    items: ['Git', 'Jira', 'Agile/Scrum', 'Code review', 'Technical documentation', 'AI-assisted development', 'Visual Studio', 'VS Code'],
  },
  {
    group: 'Also',
    items: ['Teaching and mentoring', 'Team leadership', 'Cross-team communication', 'Mandarin (native)'],
  },
];

/**
 * In the résumé’s order: software engineering first, then teaching, then other roles, each
 * group newest first. The Experience section labels the groups.
 */
export const experience: Role[] = [
  {
    title: 'Software Engineer',
    org: 'Military Visualizations Inc.',
    start: '2021-11',
    end: '2025-02',
    location: 'Remote (company in California)',
    group: 'Software engineering',
    highlights: [
      'Developed aircraft systems and avionics for flight-simulator add-ons on Lockheed Martin’s Prepar3D and Microsoft Flight Simulator in object-oriented C++, reproducing how real aircraft systems behave inside an existing simulator.',
      'Implemented logic and numerical calculations for bleed-air and environmental-control systems (cabin pressure and temperature), plus cruise-control algorithms.',
      'Built cockpit instruments and displays with Direct2D sprites, including radar display behavior, driven by the simulated aircraft’s systems.',
      'Simulated onboard flight-computer functions that compute airspeed and approach information, connected GPS data to the aircraft’s displays, 3D behavior and flight model, and built user-adjustable flight-tablet interfaces with JavaScript-based frameworks.',
      'Projects included the C-130J and other military aircraft (AC-130J, T-6A, TH-1H), the latter under need-to-know restrictions. Shipped best-selling add-ons with zero codebase-breaking incidents across more than three years and hundreds of builds.',
    ],
  },
  {
    title: 'Computer Science & Robotics Instructor',
    org: 'Heath Extended Day Program',
    start: '2026-02',
    end: null,
    location: 'Greater Boston',
    tag: 'Part-time',
    group: 'Teaching',
    highlights: [
      'Design and lead an after-school STEM and coding club for K–8 students, introducing programming and robotics through hands-on activities with LEGO and K’Nex, and guiding students through coding concepts, game creation and small programming assignments in Scratch, EduBlocks, Python and C++.',
      'Facilitate robotics projects that introduce sensor integration, motor control and basic path-planning using Makeblock robotics kits, while maintaining a hands-on robotics lab.',
    ],
  },
  {
    title: 'Computer Science & Robotics Instructor',
    org: 'Vinci STEAM Education',
    start: '2025-09',
    end: null,
    location: 'Greater Boston',
    tag: 'Part-time',
    group: 'Teaching',
    highlights: [
      'Design and deliver project-based CS and robotics curriculum for K–12 students across skill levels, covering Scratch, EduBlocks, Python and C++.',
      'Coach student robotics teams through rapid prototyping, design documentation and time-constrained builds aligned with agile principles.',
    ],
  },
  {
    title: 'AI Training Contributor',
    org: 'DataAnnotation',
    start: '2025-07',
    end: '2025-10',
    location: 'Remote',
    tag: 'Freelance',
    group: 'Other roles',
    highlights: [
      'Evaluated AI model outputs for accuracy and quality, including occasional code-related tasks.',
    ],
  },
  {
    title: 'Assistant Team Lead',
    org: 'FY International',
    start: '2021-04',
    end: '2021-11',
    location: 'Greater Boston',
    group: 'Other roles',
    highlights: [
      'Restructured the PC upgrade team’s workflow, redistributing tasks by skill level across technicians, warehouse and repackaging staff, driving a 40% increase in team productivity.',
      'Integrated the department’s order management system with the sales platform and digitized the analog tracking system, reducing faulty returns by 20%.',
      'Mentored 5 new team members and led cross-departmental communication to sustain operational continuity during the transition.',
    ],
  },
  {
    title: 'Computer Hardware Technician',
    org: 'FY International',
    start: '2020-07',
    end: '2021-04',
    location: 'Greater Boston',
    group: 'Other roles',
    highlights: [
      'Performed hardware examinations, repairs and upgrades on laptops, desktops and gaming consoles to customer specifications; installed and optimized operating systems on reconfigured systems.',
    ],
  },
];

/** Before software. Collapsed by default on the page. */
export const earlierExperience: Role[] = [
  {
    title: 'Policy Researcher',
    org: 'Center for Tax and Budget Accountability',
    start: '2016-06',
    end: '2016-12',
    location: 'Chicago',
    highlights: [
      'Researched education, pension and labor policy at the state level; analyzed budgets and demographic data to produce legislative memos and briefings for staff and decision-makers.',
    ],
  },
  {
    title: 'Operations Manager',
    org: 'CapitaLand',
    start: '2014-02',
    end: '2014-11',
    location: 'Beijing',
    highlights: [
      'Managed daily operations of 397,000+ sq ft of commercial real estate with 182 diverse lessees; coordinated across government, contractor and internal stakeholder channels.',
      'Produced 100+ quantitative analyses for the C-suite; streamlined departmental archive and data entry systems to improve operational efficiency.',
    ],
  },
];

export const additional: { title: string; org: string; location: string; year: string }[] = [
  { title: 'Tech Instructor (volunteer)', org: 'Tech Goes Home', location: 'Boston', year: '2021' },
  { title: 'Executive Board Member', org: 'Chinese American Service League', location: 'Chicago', year: '2016' },
  { title: 'Communications Specialist', org: 'Asian Development Service Group NFP', location: 'Chicago', year: '2016' },
  { title: 'Marketing Assistant', org: 'CapitaLand', location: 'Beijing', year: '2013' },
];

export const education: Credential[] = [
  { credential: 'MS, Computer Science', school: 'Northeastern University', years: '2026 – 2028', note: 'In progress' },
  { credential: 'Certificate, Software Engineering', school: 'Per Scholas', years: '2021 – 2022', note: 'GPA 4.0 / 4.0' },
  { credential: 'Master of Public Administration', school: 'Illinois Institute of Technology', years: 'Nov 2014 – 2015', note: 'GPA 3.81 / 4.0' },
  { credential: 'BA, English Literature', school: 'Shanghai Normal University', years: '2008 – 2012' },
];

/** The robotics / teaching / hardware section: themes drawn from the roles above. */
export const beyond: { title: string; body: string; source: string }[] = [
  {
    title: 'Robotics lab',
    body: 'Makeblock robots with sensors, motors and basic path-planning; LEGO and K’Nex builds; student teams coached through time-boxed builds and their design documents.',
    source: 'Heath Extended Day Program · Vinci STEAM Education',
  },
  {
    title: 'Teaching code',
    body: 'Scratch, EduBlocks, Python and C++, taught project by project to K–12 students at every level, with game-making in an after-school club.',
    source: 'Vinci STEAM Education and Heath Extended Day Program, since 2025 · Tech Goes Home (volunteer), 2021',
  },
  {
    title: 'Hardware',
    body: 'Examined, repaired and upgraded laptops, desktops and game consoles, then helped lead the PC upgrade team.',
    source: 'FY International · 2020 – 2021',
  },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 'YYYY-MM' → 'Nov 2021' */
export function formatMonth(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS[(m ?? 1) - 1]} ${y}`;
}

export function formatRange(r: Pick<Role, 'start' | 'end'>): string {
  return `${formatMonth(r.start)} – ${r.end ? formatMonth(r.end) : 'Present'}`;
}
