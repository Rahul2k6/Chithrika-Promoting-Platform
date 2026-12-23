export const MEDIA_ASSETS = {
  logo: '/assets/aistudio/splash_logo_b22b67db.png',
  heroCinemaSet: '/src/assets/images/hero_cinema_set_1798035645967.jpg',
  screenplay: '/src/assets/images/journey_screenplay_1798035643942.jpg',
  storyboard: '/src/assets/images/journey_storyboard_1798035644375.jpg',
  cameraRig: '/src/assets/images/workspace_camera_rig_1798035644813.jpg',
  directorSet: '/src/assets/images/cinelink_director_set_1798035644287.jpg',
  offlineFilmmaker: '/src/assets/images/offline_filmmaker_1798035646523.jpg',
  pitchDeck: '/src/assets/images/journey_pitch_deck_1798038347560.jpg',
  budgetPlan: '/src/assets/images/workspace_budget_plan_1798038347904.jpg',
  pdfExport: '/src/assets/images/workspace_pdf_export_1798038348590.jpg',
} as const;

export interface JourneyStage {
  index: string;
  phase: string;
  headline: string;
  description: string;
  deliverable: string;
  image?: string;
  imageAlt?: string;
  visualType: 'photo' | 'screenplay' | 'pitch' | 'produce' | 'edit';
}

export const JOURNEY_STAGES: JourneyStage[] = [
  {
    index: '01',
    phase: 'Write',
    headline: 'Develop stories and organize screenplays.',
    description:
      'Structure scenes, refine dialogue, and keep every draft organized inside a calm environment built for writers rather than word processors.',
    deliverable: 'Structured drafts & scene breakdown',
    image: MEDIA_ASSETS.screenplay,
    imageAlt: 'Printed screenplay manuscript pages and brass fountain pen on a warm travertine desk',
    visualType: 'screenplay',
  },
  {
    index: '02',
    phase: 'Visualize',
    headline: 'Transform scenes into visual storyboards.',
    description:
      'Translate written beats into ordered frames, camera angles, and visual pacing so the film exists clearly before the first lens is mounted.',
    deliverable: 'Shot sequences & visual frames',
    image: MEDIA_ASSETS.storyboard,
    imageAlt: 'Hand-drawn charcoal storyboard sketches beside an optical director viewfinder',
    visualType: 'photo',
  },
  {
    index: '03',
    phase: 'Plan',
    headline: 'Build pitch decks, budgets, and production plans.',
    description:
      'Move smoothly from creative vision to financing and scheduling with cohesive pitch presentations, line-item budgets, and exportable PDF packets.',
    deliverable: 'Pitch decks, budgets & PDF exports',
    visualType: 'pitch',
  },
  {
    index: '04',
    phase: 'Produce',
    headline: 'Coordinate production and monitor filming.',
    description:
      'Connect cameras, director monitoring, and crew devices on location using CineLink over local LAN or hotspot — keeping recording dependable.',
    deliverable: 'Live monitoring & local master capture',
    image: MEDIA_ASSETS.directorSet,
    imageAlt: 'Film director reviewing a wireless field monitor on a dimly lit soundstage',
    visualType: 'produce',
  },
  {
    index: '05',
    phase: 'Create',
    headline: 'Bring workflows together through editing and export.',
    description:
      'Consolidate synchronized multicamera footage, resilient media transfers, and final documentation inside one unified filmmaking archive.',
    deliverable: 'Synchronized multicam edit & export',
    visualType: 'edit',
  },
];

export interface WorkspaceModule {
  id: string;
  index: string;
  title: string;
  shortDesc: string;
  summary: string;
  capabilities: string[];
  outputs: string;
  offlineMode: string;
  image?: string;
  imageAlt?: string;
  featured?: boolean;
  visualKind: 'photo' | 'screenplay' | 'pitch' | 'budget' | 'pdf';
}

export const WORKSPACE_MODULES: WorkspaceModule[] = [
  {
    id: 'screenplay',
    index: '01',
    title: 'Screenplay Studio',
    shortDesc: 'A dedicated environment for developing and organizing screenplays.',
    summary:
      'Write scenes, dialogue, and action lines in an organized studio tailored for narrative structure. Keep revisions, character arcs, and scene sequences linked directly to your production plan.',
    capabilities: [
      'Scene-by-scene screenplay organization and structural outlining',
      'Clean formatting focused on readability on mobile and tablet screens',
      'Local-first project storage designed for uninterrupted writing anywhere',
      'Optional Gemini AI assistance when connected to the internet',
    ],
    outputs: 'Structured script drafts · Clean PDF screenplays',
    offlineMode: 'Core writing & organization work offline',
    image: MEDIA_ASSETS.screenplay,
    imageAlt: 'Screenplay manuscript resting on a minimalist desk in natural light',
    featured: true,
    visualKind: 'photo',
  },
  {
    id: 'storyboard',
    index: '02',
    title: 'Storyboard Studio',
    shortDesc: 'Visualize scenes before stepping onto the production floor.',
    summary:
      'Plan compositions, frame sequences, and visual transitions scene by scene. Align cinematographers and directors around the visual grammar of the film before shooting day begins.',
    capabilities: [
      'Ordered storyboard boards linked to screenplay scenes',
      'Frame composition notes, shot types, and camera direction context',
      'Exportable storyboard sequences for crew review on set',
    ],
    outputs: 'Visual frame sequences · Printable shot sheets',
    offlineMode: 'Available fully offline',
    image: MEDIA_ASSETS.storyboard,
    imageAlt: 'Charcoal storyboard frames arranged beside a director viewfinder',
    visualKind: 'photo',
  },
  {
    id: 'pitch-decks',
    index: '03',
    title: 'Pitch Decks',
    shortDesc: 'Turn creative ideas into professional presentations.',
    summary:
      'Assemble loglines, visual direction, character notes, and production scope into composed presentation decks ready for producers, collaborators, and festivals.',
    capabilities: [
      'Editorial slide structure tailored for film treatments and pitches',
      'Cohesive pairing of narrative overview and visual mood framing',
      'Direct export into shareable presentation PDF documents',
    ],
    outputs: 'Presentation decks · PDF lookbooks',
    offlineMode: 'Deck editing works offline',
    image: MEDIA_ASSETS.pitchDeck,
    imageAlt: 'Luxury film pitch deck lookbook open on a dark studio table',
    visualKind: 'photo',
  },
  {
    id: 'planning',
    index: '04',
    title: 'Production Planning',
    shortDesc: 'Organize budgets and production requirements.',
    summary:
      'Track production costs, equipment needs, department allocations, and logistics alongside your script so creative ambition stays aligned with practical execution.',
    capabilities: [
      'Structured film budgeting across production departments',
      'Scene requirement notes and shooting preparation checklists',
      'Unified reference shared across pre-production documents',
    ],
    outputs: 'Department budgets · Production plans',
    offlineMode: 'Available fully offline',
    image: MEDIA_ASSETS.budgetPlan,
    imageAlt: 'Film clapperboard slate, production schedules, and light meter on dark stone',
    visualKind: 'photo',
  },
  {
    id: 'export',
    index: '05',
    title: 'Document Export',
    shortDesc: 'Generate professional PDF documents.',
    summary:
      'Produce clean, legible PDF deliverables directly from your project workspace — ready to print for set binders or distribute digitally to cast and crew.',
    capabilities: [
      'Clean typographic PDF generation from scripts and planning records',
      'Consistent formatting across screenplays, budgets, and pitch decks',
      'On-device generation with no cloud upload required',
    ],
    outputs: 'Production-ready PDF documents',
    offlineMode: 'On-device export works offline',
    image: MEDIA_ASSETS.pdfExport,
    imageAlt: 'Printed screenplay binder and production notebook beside a sleek tablet',
    visualKind: 'photo',
  },
  {
    id: 'camera-monitoring',
    index: '06',
    title: 'Camera & Director Monitoring',
    shortDesc: 'Support production and monitoring workflows.',
    summary:
      'Bridge pre-production and the camera floor with capture workflows, wireless director monitoring, and CineLink device coordination designed around independent and studio sets.',
    capabilities: [
      'Dedicated camera capture workflows paired with local master recording',
      'Low-latency adaptive live preview for directors on set',
      'Multi-camera coordination anchored on CineLink connectivity',
    ],
    outputs: 'Local master recordings · Multi-camera monitoring feeds',
    offlineMode: 'Primary LAN / hotspot workflow operates offline',
    image: MEDIA_ASSETS.cameraRig,
    imageAlt: 'Matte-black digital cinema camera with prime lens against obsidian backdrop',
    featured: true,
    visualKind: 'photo',
  },
];

export interface CineLinkPillar {
  title: string;
  detail: string;
  tag: string;
}

export const CINELINK_PILLARS: CineLinkPillar[] = [
  {
    tag: 'Primary link',
    title: 'Offline LAN & hotspot connectivity',
    detail:
      'Designed first for real locations with unreliable coverage. Connect cameras and monitoring devices directly over a local network or mobile hotspot.',
  },
  {
    tag: 'Secondary link',
    title: 'Internet & WebRTC fallback',
    detail:
      'When remote collaboration is required and internet access is available, WebRTC serves as the secondary connection method.',
  },
  {
    tag: 'Preview stream',
    title: 'Low-latency adaptive live preview',
    detail:
      'Monitor framing, blocking, and performances in real time with preview quality that adapts to local link conditions.',
  },
  {
    tag: 'Capture safety',
    title: 'Separate local master recording',
    detail:
      'High-quality master footage records locally on each camera device — intentionally isolated from the live preview stream.',
  },
  {
    tag: 'Continuity',
    title: 'Resilient media transfer',
    detail:
      'Move takes across production devices with transfer workflows built to handle real-world set interruptions gracefully.',
  },
  {
    tag: 'Post-production',
    title: 'Director monitoring & multicam sync',
    detail:
      'Bring multiple camera angles into synchronized multicamera editing and export once production wraps.',
  },
];

export interface CreatorAudience {
  index: string;
  role: string;
  headline: string;
  description: string;
  focus: string;
}

export const CREATOR_AUDIENCES: CreatorAudience[] = [
  {
    index: '01',
    role: 'Independent filmmakers',
    headline: 'Carry an entire production desk in one bag.',
    description:
      'When budgets are lean and every crew member wears multiple hats, fragmented apps slow the story down. Chithrika keeps the script, visual plan, budget, and camera floor connected inside one calm workspace.',
    focus: 'Screenplay · Budget · On-set monitoring',
  },
  {
    index: '02',
    role: 'Film students & aspiring directors',
    headline: 'Learn the complete discipline of cinema.',
    description:
      'Filmmaking is more than pressing record. Organize ideas from first page to storyboard, pitch treatments clearly to classmates, and coordinate multi-camera exercises without studio infrastructure.',
    focus: 'Visual planning · Pitch decks · Practice sets',
  },
  {
    index: '03',
    role: 'Professional production teams',
    headline: 'Keep every camera and department aligned.',
    description:
      'From PDF call packets and line-item budgets to offline LAN director monitoring via CineLink, Chithrika brings structured collaboration directly onto location shoots.',
    focus: 'CineLink · Multicam workflow · PDF exports',
  },
];

export interface CapabilityRow {
  capability: string;
  offline: string;
  notes: string;
}

export const OFFLINE_CAPABILITY_MATRIX: CapabilityRow[] = [
  {
    capability: 'Screenplay writing & organization',
    offline: 'Offline',
    notes: 'Full drafting and scene structuring on device.',
  },
  {
    capability: 'Storyboarding & pitch decks',
    offline: 'Offline',
    notes: 'Build and review visual plans without connectivity.',
  },
  {
    capability: 'Budgets & PDF document export',
    offline: 'Offline',
    notes: 'Generate shareable PDFs directly on Android.',
  },
  {
    capability: 'Camera capture & local master recording',
    offline: 'Offline',
    notes: 'High-quality recordings stay local to each device.',
  },
  {
    capability: 'CineLink LAN & hotspot monitoring',
    offline: 'Offline',
    notes: 'Primary local connection method on set.',
  },
  {
    capability: 'Optional Gemini AI assistance',
    offline: 'Requires internet',
    notes: 'Opt-in cloud assistance when connected.',
  },
  {
    capability: 'CineLink WebRTC relay',
    offline: 'Requires internet',
    notes: 'Secondary connection method for remote sessions.',
  },
];
