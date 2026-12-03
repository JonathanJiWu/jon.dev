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
  partTime?: boolean;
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
    'Jonathan Wu is a software engineer focused on simulation software: aircraft systems and cockpit displays in C++ for flight simulators. MS Computer Science student at Northeastern.',
};

export const intro = {
  lead: 'I build simulation software: aircraft systems, cockpit displays and the logic behind them, in C++.',
  sub: 'MS in Computer Science at Northeastern · Robotics instructor in Greater Boston',
};

/** Draft bio, written from the résumé. Rewrite it in your own voice. */
export const about: string[] = [
  "I'm a software engineer focused on simulation software. For more than three years at Military Visualizations (MilViz) I built aircraft systems for flight-simulator add-ons in C++: bleed-air and environmental-control logic, cruise-control algorithms, flight-computer calculations, GPS integration, and cockpit instruments and radar displays drawn with Direct2D, for Lockheed Martin's Prepar3D and Microsoft Flight Simulator. Projects included the C-130J and military aircraft such as the AC-130J, T-6A and TH-1H, and several add-ons became best sellers.",
  "Today I'm working toward an MS in Computer Science at Northeastern University and teaching programming and robotics to K–12 students around Boston.",
  'The route here wasn’t a straight line: English literature in Shanghai, operations in Beijing, public administration and policy research in Chicago, then repairing and upgrading computers in Boston before a software engineering program at Per Scholas.',
];

export const facts: { label: string; value: string }[] = [
  { label: 'Based in', value: 'Greater Boston' },
  { label: 'Focus', value: 'Simulation software, C++, cockpit displays' },
  { label: 'Studying', value: 'MS Computer Science, Northeastern (2026–2028)' },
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
      'MS Computer Science · Northeastern',
    ],
  },
];

/** How I work. */
export const strengths: { title: string; body: string }[] = [
  { title: 'Methodical', body: 'Step by step, and checked before it ships.' },
  { title: 'A careful operator', body: 'In three years at my last job, I never once broke the codebase.' },
  { title: 'Documentation and research', body: 'I read the source, and I write down what I find.' },
  { title: 'A thorough learner', body: 'I learn a system end to end before I change it.' },
  { title: 'Scientific-minded', body: 'A hypothesis, a test, a measurement.' },
  { title: 'A communicator and teacher', body: 'I explain complex systems simply; I teach code and robotics to K–12 students.' },
  { title: 'Proactive', body: 'I raise problems early and see them through.' },
  { title: 'Asks the obvious questions', body: 'Early, before they get expensive.' },
  { title: 'Organized', body: 'Notes, tickets and files where the next person can find them.' },
];

export const interests: string[] = ['Space', 'Science fiction', 'Movies', 'Games', 'Hardware', 'Rock music', 'History', 'Narrative and culture'];

/** The roles I'm looking for. */
export const lookingFor = {
  role: 'Software engineering',
  domains: [
    'Simulation, modeling and CAD',
    'Aerospace and defense',
    'Hardware and consumer electronics',
    'VR and AR',
    'Robotics',
    'Scientific computing',
    'Chip design',
    'Medical devices',
    'Games',
    'Quality assurance and test',
    'Digital education',
    'Finance',
    'SaaS and commercial applications',
  ],
  also: 'Also open to hands-on technician roles: avionics, computer hardware, VR, data centers, IT and networks, semiconductors, manufacturing, and research labs.',
};

export const skills: SkillGroup[] = [
  {
    group: 'Programming',
    items: ['C++ (object-oriented)', 'Python', 'JavaScript', 'Java', 'Visual Studio', 'VS Code'],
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
    group: 'Workflow',
    items: ['Git', 'Jira', 'Agile/Scrum', 'Code review', 'Technical documentation', 'AI-assisted development'],
  },
  {
    group: 'Also',
    items: ['Teaching and mentoring', 'Team leadership', 'Cross-team communication', 'Mandarin (native)'],
  },
];

/** In the résumé's order. */
export const experience: Role[] = [
  {
    title: 'Software Engineer',
    org: 'Military Visualizations Inc.',
    start: '2021-11',
    end: '2025-02',
    location: 'Greater Boston / CA',
    highlights: [
      "Developed aircraft systems and avionics for flight-simulator add-ons on Lockheed Martin's Prepar3D and Microsoft Flight Simulator in object-oriented C++, reproducing how real aircraft systems behave inside an existing simulator.",
      'Implemented logic and numerical calculations for bleed-air and environmental-control systems (cabin pressure and temperature), plus cruise-control algorithms.',
      "Built cockpit instruments and displays with Direct2D sprites, including radar display behavior, driven by the simulated aircraft's systems.",
      "Simulated onboard flight-computer functions that compute airspeed and approach information, connected GPS data to the aircraft's displays, 3D behavior and flight model, and built user-adjustable flight-tablet interfaces with JavaScript-based frameworks.",
      'Projects included the C-130J and military aircraft (AC-130J, T-6A, TH-1H), the military work under need-to-know restrictions. Shipped best-selling add-ons with zero codebase-breaking incidents across 3+ years and hundreds of builds.',
    ],
  },
  {
    title: 'Computer Science & Robotics Instructor',
    org: 'Heath Extended Day Program',
    start: '2026-02',
    end: null,
    location: 'Greater Boston',
    partTime: true,
    highlights: [
      'Design and lead an after-school STEM and coding club for high school students, introducing programming and robotics through hands-on activities with LEGO and K’Nex, and guiding students through coding concepts, game creation and small programming assignments in Scratch, EduBlocks, Python and C++.',
      'Facilitate robotics projects that introduce sensor integration, motor control and basic path-planning using Makeblock robotics kits, while maintaining a hands-on robotics lab.',
    ],
  },
  {
    title: 'Computer Science & Robotics Instructor',
    org: 'Vinci STEAM Education',
    start: '2025-09',
    end: null,
    location: 'Greater Boston',
    partTime: true,
    highlights: [
      'Design and deliver project-based CS and robotics curriculum for K–12 students across skill levels, covering Scratch, EduBlocks, Python and C++.',
      'Coach student robotics teams through rapid prototyping, design documentation and time-constrained builds aligned with agile principles.',
    ],
  },
  {
    title: 'AI Training Contributor (freelance, intermittent)',
    org: 'DataAnnotation',
    start: '2025-07',
    end: '2025-10',
    location: 'Greater Boston / CA',
    partTime: true,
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
    highlights: [
      "Restructured the PC upgrade team's workflow, redistributing tasks by skill level across technicians, warehouse and repackaging staff, driving a 40% increase in team productivity.",
      "Integrated the department's order management system with the sales platform and digitized the analog tracking system, reducing faulty returns by 20%.",
      'Mentored 5 new team members and led cross-departmental communication to sustain operational continuity during the transition.',
    ],
  },
  {
    title: 'Computer Hardware Technician',
    org: 'FY International',
    start: '2020-07',
    end: '2021-04',
    location: 'Greater Boston',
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
  { credential: 'Master of Public Administration', school: 'Illinois Institute of Technology', years: '2014 – 2015', note: 'GPA 3.81 / 4.0' },
  { credential: 'BA, English Literature', school: 'Shanghai Normal University', years: '2008 – 2012' },
];

/** The robotics / teaching / hardware section: themes drawn from the roles above. */
export const beyond: { title: string; body: string; source: string }[] = [
  {
    title: 'Robotics lab',
    body: 'Makeblock projects that introduce sensor integration, motor control and basic path-planning; hands-on builds with LEGO and K’Nex; coaching student teams through rapid prototyping, design documentation and time-constrained builds.',
    source: 'Heath Extended Day Program · Vinci STEAM Education',
  },
  {
    title: 'Teaching code',
    body: 'Project-based CS curriculum for K–12 students across skill levels in Scratch, EduBlocks, Python and C++, and an after-school coding club for high schoolers that includes game creation.',
    source: 'Since 2025 · volunteer tech instructor with Tech Goes Home, 2021',
  },
  {
    title: 'Hardware',
    body: 'Examined, repaired and upgraded laptops, desktops and game consoles and tuned their operating systems, then restructured the PC upgrade team’s workflow (+40% productivity) and cut faulty returns by 20%.',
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
