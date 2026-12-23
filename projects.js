/* ================================================================
   PROJECT DATA — single source of truth.

   Both the homepage grid and the generated per-project pages read from
   this file. After editing, run:

       node build.js

   to regenerate the standalone project pages under /<id>/.

   ↓↓↓  PASTE YOUR GOOGLE DRIVE LINKS HERE  ↓↓↓
   Every project has a `links:` array. Paste a URL into a slot's
   `url: ''` and a button with that slot's `label` appears on the
   project page. Leave a url empty and its button stays hidden.

   Optional extras:
     clip: 'clips/x.mp4'   short muted video, plays when the card is hovered
     wip: true             "In Progress" label; use a sentence instead of true to set the page's message
     hero: false           no large photo at the top; the page opens on the text
     figure, video, more   captioned image, YouTube embed, closing link (see Blastoise)
     log:  [{ date: 'Nov 2025', src: 'images/web/x.jpg', caption: 'What changed and why' }]
           progress photos, oldest first, in a "Build log" drawer on the right edge.
           For a clip, use an .mp4 src plus a poster image. No entries, no drawer.
     cad:  { src, poster, label, rotate? }   interactive 3D model on the project page
================================================================ */
const PROJECTS = [
  {
    id: 'dugtrio',
    blurb: "The world's only robot with three shooters on a turret — three independent flywheels fire at once instead of bottlenecking on sorting.",
    title: 'Dugtrio',
    year: '2025–26',
    meta: 'FTC DECODE · Team 6417 Blu Cru',
    cats: ['mechatronics', 'controls', 'mechanical'],
    tags: [['Mechatronics','mechatronics'], ['Controls','controls']],
    img: 'images/web/dugtrio.jpg',
    clip: 'clips/dugtrio-card.mp4',
    cad: { robot: 'dugtrio', src: 'models/dugtrio.glb', poster: 'images/web/dugtrio-cad.webp', label: 'Dugtrio' },
    hero: false,
    summary: "The only robot in the world with three shooters on a turret. Three independent flywheels fire three balls at once, and the turret auto-aims them at the goal. I solely owned the drivetrain, the turret, and the electronics systems.",
    figure: { wide: true, src: 'images/web/dugtrio-iterations.webp', w: 1840, h: 880, alt: 'Three versions of Dugtrio. V1, November: 50 lb six-wheel drivetrain, linked triple shooter, 18-inch lift, 3-channel intake. V2, January: single-channel intake, independent flywheels with 40% better accuracy, 90% more scoring. V3, April: linked hoods, 70% faster turret, more consistent auto-aim, and a ramp that prevents over-possession.', caption: 'Three versions in one season, from November to the World Championship in April.' },
    more: { label: 'Read our technical portfolio (PDF)', url: 'files/dugtrio-technical-portfolio.pdf' },
    video: { id: 'ZEzRZXUkgEI', start: 25170, title: '2026 FIRST Championship, Goodall Division, Qualification 46 (6417 on blue)' },   // 6:59:30
    stats: [
      ['2nd in the world', 'Of 8,000+ FTC teams, and 1st in the US'],
      ['Worlds Division Inspire Winner', 'Top award, given to 6 of 8,000+ teams'],
      ['Team USA Qualification', 'FIRST Global Challenge'],
      ['Chesapeake Inspire Winner', 'Top award in a region of 250+ teams']
    ],
    links: [
      { label: 'Files', url: '' }
    ]
  },
  {
    id: 'blastoise',
    blurb: 'All-in-one robot that intakes and scores with a single 34-inch telescoping arm, eliminating the transfer mechanism entirely.',
    title: 'Blastoise',
    year: '2024–25',
    meta: 'Team 6417 Blu Cru',
    cats: ['mechatronics', 'controls', 'mechanical'],
    tags: [['Mechatronics','mechatronics'], ['Controls','controls']],
    img: 'images/web/blastoise.jpg',
    clip: 'clips/blastoise.mp4',
    cad: { robot: 'robot', src: 'models/blastoise.glb', poster: 'images/web/blastoise-cad.webp', label: 'Blastoise' },
    hero: false,
    summary: 'I designed and built Blastoise with my team for the 2024–25 FTC season. I fully owned the design and hardware of its rebuild for the Multinational Tech Invitational (MTI), an event for the top 40 teams in the world. The rebuild added 3 new mechanisms and 8 degrees of freedom.',
    figure: { src: 'images/web/blastoise-labels.webp', w: 1364, h: 1060, alt: 'Labelled CAD render: active intake with clamping latch, 3-stage telescoping tube with 34 inches of extension, chain-driven pivot, 2-stage hanger, and custom drivetrain', caption: 'Subsystem overview of Wartortle, our States robot.' },
    video: { id: 'mvo7TYptbuo', start: 15, title: 'Multinational Tech Invitational 2025, driver’s view (412 points)' },
    more: { label: 'Read our full States portfolio (PDF)', url: 'files/blucru-states-portfolio.pdf' },
    stats: [
      ['7th in the world', 'Peak OPR (Offensive Power Rating)'],
      ['13th of 40', 'Multinational Tech Invitational (MTI)'],
      ['Worlds Innovate Award', 'Top 0.15% of teams for innovation']
    ],
    links: [
      { label: 'Files', url: '' }
    ]
  },
  {
    id: 'david',
    blurb: 'FTC robot built around a 360°+ turret, coaxial belt-driven linear rails on a pivot, and a differential claw — 10 degrees of freedom in all.',
    title: 'David',
    year: '2023–24',
    meta: 'FTC CENTERSTAGE',
    cats: ['mechatronics', 'controls', 'mechanical'],
    tags: [['Mechatronics','mechatronics'], ['Controls','controls']],
    img: 'images/web/david.jpg',
    gallery: [
      { src: 'images/DAVID_claw.jpg', caption: 'Differential claw and turret assembly in carbon fiber', crop: '1/1' },
      { src: 'images/DAVID_hang.jpg', caption: 'Hang test, with both hooks on the bar', crop: '1/1' }
    ],
    cad: { robot: 'david', src: 'models/david.glb', poster: 'images/web/david-cad.webp', label: 'David' },
    hero: false,
    summary: 'A robot built for reach and dexterity: a turret that turns past 360°, coaxial belt-driven linear rails on a pivot, and a differential claw that can set two pixels at any angle. I fully owned all of the design and software on this robot. It never saw competition because of a time crunch.',
    stats: [
      ['10 degrees of freedom', '6 of them in the arm'],
      ['360°+ turret', 'Turns past a full rotation'],
      ['Coaxial slides', 'Belt-driven linear rails on a pivot'],
      ['Differential claw', 'Two servos share pitch and roll']
    ],
    links: [
      { label: 'Files', url: '' }
    ]
  },
  {
    id: 'recycla',
    title: 'Recycla',
    year: '2024–25',
    meta: 'Personal project',
    cats: ['manufacturing', 'product'],
    tags: [['Manufacturing','manufacturing'], ['Product','product']],
    img: 'images/web/recycla.jpg',
    clip: 'clips/recycla.mp4',
    summary: 'Bottle-to-filament recycler that turns used plastic bottles into usable 3D-printer filament.',
    hero: false,
    figure: { src: 'images/web/recycla.jpg', w: 2000, h: 1546, alt: 'Recycla: a white and coral desktop machine with a spool, a heated nozzle, a screen with a control knob, and a bottle cutter', caption: 'The finished machine: bottle cutter, heated nozzle, controls and spool in one box.' },
    stats: [
      ['90% faster', 'Than the open-source PolyFormer in our testing'],
      ['Custom extruder', 'Paired with a planetary gearbox']
    ],
    gallery: [
      { src: 'clips/recycla-cutting.mp4', poster: 'images/web/recycla-cutting.jpg', caption: 'Cutting a bottle into a long, even strip' },
      { src: 'clips/recycla-pulling.mp4', poster: 'images/web/recycla-pulling.jpg', caption: 'Pulling the strip through the hot nozzle and onto the spool' },
      { src: 'images/web/recycla-electronics.jpg', caption: 'Inside the case: power supply, wiring and the spool motor' },
      { src: 'images/web/recycla-hotend.jpg', caption: 'CAD of the nozzle housing, with a cooling fan underneath' },
      { src: 'images/web/recycla-airflow.jpg', caption: 'Air duct seen from the fan side, with two side channels and a smaller center slot' },
      { src: 'images/web/recycla-cfd.jpg', caption: 'Airflow simulation of the duct in SimScale. The two side channels each carry about 36.5% of the air, within 1% of each other, and the center slot carries the other 27%.' }
    ],
    links: [
      { label: 'Files', url: '' }
    ]
  },
  {
    id: 'pipsqueak',
    title: 'Pipsqueak',
    year: '2026',
    meta: 'Contract work for Nostopharma',
    wip: 'Pipsqueak is being built right now. More photos and test results are on the way.',
    cats: ['mechatronics', 'product', 'research'],
    tags: [['Mechatronics','mechatronics'], ['Product','product']],
    img: 'images/web/pipsqueak.jpg',
    hero: false,
    summary: 'Contracted design for a biopharmaceutical company: an automated pipetting platform that generates experimental chemical compound variants.',
    figure: { src: 'images/web/pipsqueak.jpg', w: 1106, h: 1440, alt: 'Pipsqueak partly assembled: a black aluminum gantry with ball screws, yellow 3D-printed mounts and a metal deck', caption: 'Mid-build: the gantry, the pipetting head and the deck' },
    stats: [
      ['3-axis gantry', 'Ball screws and linear rails on every axis'],
      ['Custom PCB', 'Slots for four stepper drivers on one board']
    ],
    points: [
      'Two matched ball screws move the gantry from both sides, so it stays square',
      'Printed locators on the metal deck hold labware in the same spot every run',
      'Servo-driven linkages move parts at the deck, separate from the main gantry',
      'Power and control sit in their own 3D-printed, fan-cooled case'
    ],
    links: [
      { label: 'Project write-up', url: '' }
    ]
  },
  {
    id: 'diffy-pto',
    title: 'Differential Power Takeoff',
    year: '2024',
    meta: 'Mechanism design',
    cats: ['mechanical'],
    tags: [['Mechanical Design','mechanical']],
    img: 'images/web/diffy-pto.jpg',
    summary: 'Multi-input gearbox that enables dynamic torque sharing between synchronized output mechanisms.',
    points: [],
    links: [
      { label: 'Files', url: '' }
    ]
  },
  {
    id: 'linear-odo',
    title: 'Linear Odometry',
    year: '2023–24',
    meta: 'Robot localization',
    cats: ['mechatronics', 'controls'],
    tags: [['Controls','controls'], ['Mechatronics','mechatronics']],
    img: 'images/web/linear-odo.jpg',
    summary: 'Robust, high-precision linear-rail-based robot localization designed to hold accuracy in a high-vibration environment.',
    points: [],
    links: [
      { label: 'Files', url: '' }
    ]
  },
  /* --- Hidden for now: cycloidal. Delete this comment wrapper to bring it back. ---
  {
    id: 'cycloidal',
    title: 'Cycloidal Gearbox',
    year: '2026',
    meta: 'Mechanism design',
    cats: ['mechanical', 'manufacturing'],
    tags: [['Mechanical Design','mechanical'], ['Manufacturing','manufacturing']],
    img: '',
    summary: 'Bearing-based 3D-printed gearbox for high-torque, low-backlash power transmission.',
    points: [],
    links: [
      { label: 'Files', url: '' }
    ]
  },
  --- end cycloidal --- */
  /* --- Hidden for now: bambu. Delete this comment wrapper (and restore the trailing comma) to bring it back. ---
  {
    id: 'bambu',
    title: 'Bambu Lab',
    meta: 'Summer 2026 · Work experience',
    cats: ['mechatronics', 'mechanical', 'product'],
    tags: [['Product','product'], ['Mechatronics','mechatronics']],
    img: '',
    summary: 'Developed toolchangers and toolheads for 3D printers.',
    points: [],
    links: [
      { label: 'Files', url: '' }
    ]
  }
  --- end bambu --- */
  {
    id: 'spaghetti-bridge',
    blurb: 'Spaghetti-and-epoxy truss bridge built to strict height and weight limits — carried the highest load of any entry that stayed in spec.',
    title: 'Spaghetti Bridge',
    year: '2024',
    meta: 'Johns Hopkins Explore Engineering Innovation Program',
    cats: ['mechanical'],
    tags: [['Mechanical Design','mechanical']],
    img: 'images/BRIDGE_complete.jpg',
    gallery: [
      { src: 'images/BRIDGE_calcs.jpg', caption: 'Calculating loads and estimated weights before construction.' },
      { src: 'images/BRIDGE_build.jpg', caption: 'Finishing up the build, so much epoxy..' },
      { src: 'images/BRIDGE_test.jpg', caption: 'Testing to failure with buckets of sand; could have held a lot more if one strut cured fully.' }
    ],
    summary: 'A truss bridge built from spaghetti and epoxy under strict height and weight limits. It carried more load than any other entry that stayed within the constraints, placing 3rd overall.',
    points: [
      'Held the highest load of any bridge that met the height and weight requirements',
      'Placed 3rd overall',
      'Bundled spaghetti into triangular tube sections to raise bending stiffness across the span',
      'Fully triangulated webbing keeps members in tension and compression rather than bending'
    ],
    links: [
      { label: 'Files', url: '' }
    ]
  },
  {
    id: 'jhu',
    title: 'Nanoparticle Drug Delivery',
    year: '2025',
    meta: 'Johns Hopkins School of Medicine',
    cats: ['research'],
    tags: [['Research','research']],
    img: '',
    summary: 'Interned with the Green Group, focusing on ocular nanoparticle drug delivery.',
    points: [
      'Ran a full in-vitro study on drug efficacy under varying storage conditions',
      'Presented findings at the BMES 2025 Annual Conference',
      'Co-authored a publication on ovarian cancer immune-profiling'
    ],
    links: [
      { label: 'Publication', url: '' },
      { label: 'BMES Poster', url: '' }
    ]
  },
  {
    id: 'geneimmune',
    title: 'Influenza Protein Purification',
    year: '2024',
    meta: 'GeneImmune Biotechnology LLC',
    cats: ['research'],
    tags: [['Research','research']],
    img: '',
    summary: 'Measured and purified influenza proteins to supply research labs with the materials needed to help prevent future flu outbreaks.',
    points: [],
    links: [
      { label: 'Publication', url: '' }
    ]
  },
  /* --- Hidden for now: team-usa. Delete this comment wrapper (and restore the trailing comma) to bring it back. ---
  {
    id: 'team-usa',
    title: 'FIRST Global — Team USA',
    meta: '2021–Present · Captain, FTC 6417/19818',
    cats: ['misc'],
    tags: [['Misc','misc']],
    img: '',
    summary: 'Selected as one of five members of Team USA, representing 70,000+ competitors at the FIRST Global Challenge.',
    points: [
      'Oversaw all aspects of a 20-member organization',
      'Coordinated the mechanical, software, and outreach subteams',
      'Guided all engineering and operational decisions'
    ],
    links: [
      { label: 'Files', url: '' }
    ]
  }
  --- end team-usa --- */
  {
    id: 'minime',
    blurb: 'A robotics kit that costs 60 cents to make, designed as the lowest-barrier first step into STEM for kids aged 4–10.',
    title: 'MiniMe',
    year: '2025',
    meta: 'Rockville Science Center · STEM outreach',
    cats: ['product'],
    tags: [['Product','product']],
    img: '',
    summary: 'A robotics kit that costs 60 cents to make, designed as the lowest-possible-barrier first step into STEM for kids aged 4–10.',
    points: [
      '400+ kits donated, reaching 100+ kids',
      'Distributed free at the Rockville Science Center'
    ],
    stats: [
      ['60¢', 'cost to make'],
      ['400+', 'kits donated'],
      ['4–10', 'age range']
    ],
    sections: [
      {
        heading: 'Why 60 Cents Matters',
        points: [
          'Keeping the unit cost at 60¢ makes the initiative financially self-sustaining — kits can be given away free indefinitely',
          'Low cost means no gatekeeping: easy, accessible, and a genuinely fun "first step in the door"',
          'Designed to be handed out at science-center events rather than requiring a program signup'
        ]
      },
      {
        heading: 'Part of a Pipeline',
        points: [
          'MiniMe is the entry point of a four-stage STEM ladder: MiniMe (ages 3–12) → RSC classes (5–12) → FLL (8–12) → Green Gang JV team (13–16)',
          'Structured technical skills at later stages build directly on the initial MiniMe exposure',
          'Offseason goal is to partner with other FTC teams and expand MiniMe globally'
        ]
      }
    ],
    links: [
      { label: 'Files', url: '' }
    ]
  },
  /* --- Hidden for now: kenya-uganda. Delete this comment wrapper (and restore the trailing comma) to bring it back. ---
  {
    id: 'kenya-uganda',
    blurb: "Launched Uganda's FIRST Tech Challenge region — building the coaching and competition infrastructure, not just running a workshop.",
    title: 'Kenya–Uganda Robotics Initiative',
    meta: 'Winter 2025–Present · Curriculum Developer & Educational Program Lead',
    cats: ['misc'],
    tags: [['Misc','misc']],
    img: 'images/UG BOT.png',
    summary: "Launched Uganda's FIRST Tech Challenge region from scratch — not just teaching a workshop, but building the coaching and competition infrastructure for the program to run without us.",
    points: [
      'Raised $6,000+ individually toward the program',
      'Taught basic robotics to 400+ students, half of them girls',
      'Visited 7+ schools across the region'
    ],
    stats: [
      ['400+', 'students reached'],
      ['50%', 'were girls'],
      ['$10K', 'raised to launch the region'],
      ['7+', 'schools visited']
    ],
    sections: [
      {
        heading: 'Launching the Region',
        points: [
          'Three team members traveled to Uganda in summer 2025 to start a new FTC region',
          '$10,000 raised in total to establish the region — $6,000+ of it individually',
          'Ran FTC camps for coaches as well as students, so the program could sustain itself locally',
          'Visited 7+ schools to grow FTC and support the FLL program launched previously',
          'Half of the 400+ students reached were girls'
        ]
      }
    ],
    quote: {
      text: "Blu Cru's tireless efforts have been instrumental in transforming our vision into reality.",
      cite: 'Hannah Mellon Kenyangi, FIRST Uganda Director'
    },
    links: [
      { label: 'Files', url: '' }
    ]
  }
  --- end kenya-uganda --- */
];

// Usable both in the browser (as a global) and from build.js under Node.
if (typeof module !== 'undefined' && module.exports) module.exports = PROJECTS;
