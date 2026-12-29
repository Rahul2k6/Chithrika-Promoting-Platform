export type ScreenCategory = 'all' | 'onboarding' | 'pre-production' | 'production';

export interface AppScreen {
  id: string;
  index: string;
  title: string;
  shortLabel: string;
  category: Exclude<ScreenCategory, 'all'>;
  categoryLabel: string;
  description: string;
  src: string;
  downloadName: string;
  resolution: string;
  alt: string;
}

export const SCREEN_CATEGORIES: { id: ScreenCategory; label: string }[] = [
  { id: 'all', label: 'All Screens' },
  { id: 'onboarding', label: 'Start & Home' },
  { id: 'pre-production', label: 'Pre-production' },
  { id: 'production', label: 'Production & Post' },
];

export const APP_SCREENS: AppScreen[] = [
  {
    id: 'welcome',
    index: '01',
    title: 'Welcome',
    shortLabel: 'Welcome',
    category: 'onboarding',
    categoryLabel: 'Start & Home',
    description:
      'Opens directly into the filmmaking story canvas with one-tap entry into the studio workspace.',
    src: '/assets/screens/01-welcome.webp',
    downloadName: 'chithrika-01-welcome-4k.webp',
    resolution: '2086 × 3840',
    alt: 'Chithrika welcome screen showing filmmakers on set with the headline Your story. Your cinema. and a Continue button',
  },
  {
    id: 'signin',
    index: '02',
    title: 'Sign in',
    shortLabel: 'Sign in',
    category: 'onboarding',
    categoryLabel: 'Start & Home',
    description:
      'Sign in with email or Google to sync across devices, or jump straight in offline with full local storage.',
    src: '/assets/screens/02-signin.webp',
    downloadName: 'chithrika-02-signin-4k.webp',
    resolution: '2086 × 3840',
    alt: 'Chithrika sign in screen with email input, Continue with Google button, and Continue offline option',
  },
  {
    id: 'home',
    index: '03',
    title: 'Home Dashboard',
    shortLabel: 'Home',
    category: 'onboarding',
    categoryLabel: 'Start & Home',
    description:
      'Resume your latest film instantly and switch between Pre-production tools and live Production & Post.',
    src: '/assets/screens/03-home.webp',
    downloadName: 'chithrika-03-home-4k.webp',
    resolution: '2096 × 3840',
    alt: 'Chithrika home dashboard displaying recent project 11 Seconds alongside Pre-production and Production & Post cards',
  },
  {
    id: 'project-overview',
    index: '04',
    title: 'Project Hub',
    shortLabel: 'Project Hub',
    category: 'pre-production',
    categoryLabel: 'Pre-production',
    description:
      'Central command for every film project linking Screenplay, Storyboard, Pitch Deck, Budget, and recent scenes.',
    src: '/assets/screens/04-project-overview.webp',
    downloadName: 'chithrika-04-project-overview-4k.webp',
    resolution: '2074 × 3840',
    alt: 'Chithrika project hub for 11 Seconds with Screenplay, Storyboard, Pitch Deck, and Budget tiles above recent scenes',
  },
  {
    id: 'screenplay',
    index: '05',
    title: 'Screenplay Editor',
    shortLabel: 'Screenplay',
    category: 'pre-production',
    categoryLabel: 'Pre-production',
    description:
      'Distraction-free typewriter script surface with quick Scene, Action, Character, and Dialogue formatting.',
    src: '/assets/screens/05-screenplay.webp',
    downloadName: 'chithrika-05-screenplay-4k.webp',
    resolution: '2096 × 3840',
    alt: 'Chithrika screenplay editor showing INT. BEDROOM NIGHT scene formatting with Scene, Action, Character, and Dialogue controls',
  },
  {
    id: 'storyboard',
    index: '06',
    title: 'Storyboard',
    shortLabel: 'Storyboard',
    category: 'pre-production',
    categoryLabel: 'Pre-production',
    description:
      'Frame each shot visually with swappable character poses, backgrounds, and props before stepping onto set.',
    src: '/assets/screens/06-storyboard.webp',
    downloadName: 'chithrika-06-storyboard-4k.webp',
    resolution: '1948 × 3840',
    alt: 'Chithrika storyboard screen displaying a sketched frame for Scene 01 Shot 01 with character pose library',
  },
  {
    id: 'pitch-deck',
    index: '07',
    title: 'Pitch Deck',
    shortLabel: 'Pitch Deck',
    category: 'pre-production',
    categoryLabel: 'Pre-production',
    description:
      'Package your cover frame, logline, synopsis, and visual mood references into a share-ready PDF deck.',
    src: '/assets/screens/07-pitch-deck.webp',
    downloadName: 'chithrika-07-pitch-deck-4k.webp',
    resolution: '1920 × 3840',
    alt: 'Chithrika pitch deck screen featuring 11 Seconds cover art, logline, synopsis, visual references, and Export PDF button',
  },
  {
    id: 'budget',
    index: '08',
    title: 'Budget Breakdown',
    shortLabel: 'Budget',
    category: 'pre-production',
    categoryLabel: 'Pre-production',
    description:
      'Track production costs across equipment, cast & crew, locations, and food with live category percentages.',
    src: '/assets/screens/08-budget.webp',
    downloadName: 'chithrika-08-budget-4k.webp',
    resolution: '1892 × 3840',
    alt: 'Chithrika budget screen showing total budget 8500 rupees with donut chart and category breakdown',
  },
  {
    id: 'new-shoot',
    index: '09',
    title: 'New Shoot & QR Pairing',
    shortLabel: 'New Shoot',
    category: 'production',
    categoryLabel: 'Production & Post',
    description:
      'Set scene and take numbers, choose Director or Camera mode, and pair extra phones wirelessly with one QR scan.',
    src: '/assets/screens/09-new-shoot.webp',
    downloadName: 'chithrika-09-new-shoot-4k.webp',
    resolution: '1892 × 3840',
    alt: 'Chithrika new shoot setup screen with Director and Camera toggle, QR pairing code, and two connected cameras',
  },
  {
    id: 'director-monitor',
    index: '10',
    title: 'Director Monitor',
    shortLabel: 'Monitor',
    category: 'production',
    categoryLabel: 'Production & Post',
    description:
      'Monitor wide and close camera angles live over local Wi-Fi with recording timecode, shutter, aperture, and ISO.',
    src: '/assets/screens/10-director-monitor.webp',
    downloadName: 'chithrika-10-director-monitor-4k.webp',
    resolution: '1910 × 3840',
    alt: 'Chithrika director monitor screen with live recording feed, dual camera previews, and camera exposure settings',
  },
  {
    id: 'edit',
    index: '11',
    title: 'Timeline & Export',
    shortLabel: 'Edit & Export',
    category: 'production',
    categoryLabel: 'Production & Post',
    description:
      'Review multi-cam takes, trim clips along the audio waveform, and export finished cuts in MP4, MOV, or MKV.',
    src: '/assets/screens/11-edit.webp',
    downloadName: 'chithrika-11-edit-4k.webp',
    resolution: '1902 × 3840',
    alt: 'Chithrika video edit screen displaying multi-track timeline, audio waveform, camera switcher, and MP4 MOV MKV export options',
  },
];
