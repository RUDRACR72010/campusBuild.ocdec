import ira from './assets/ira.webp'
import iraPhoto from './assets/ira-photo.webp'
import avCurly from './assets/avatar-curly.webp'
import avGlasses from './assets/avatar-glasses.webp'
import avHijab from './assets/avatar-hijab.webp'
import avHeadphones from './assets/avatar-headphones.webp'
import avGrey from './assets/avatar-grey.webp'
import avBun from './assets/avatar-bun.webp'
import c1 from './assets/creator-1.webp'
import c2 from './assets/creator-2.webp'
import c3 from './assets/creator-3.webp'
import c4 from './assets/creator-4.webp'
import c5 from './assets/creator-5.webp'
import pCampusMap from './assets/project-campus-map.jpg'
import pAiStudy from './assets/project-ai-study.jpg'
import pHackathon from './assets/project-hackathon.jpg'
import pPlacement from './assets/project-placement.jpg'
import pMessMate from './assets/project-messmate.jpg'

/** Platform brand config — rename here anytime. */
export const BRAND = {
  name: 'CampusBuild',
  tagline: 'Build real projects across colleges.',
  domain: 'campusbuild.in',
  members: '1.8K+',
  stats: [
    { value: '120+', label: 'colleges' },
    { value: '1.8K+', label: 'students' },
    { value: '450+', label: 'projects' },
  ],
}

/** Skills students can pick on sign up to match with teammates. */
export const SKILLS = [
  'Frontend',
  'Backend',
  'Full Stack',
  'UI/UX',
  'App Dev',
  'AI / ML',
  'DevOps',
  'Data',
] as const

/** Sample student persona (also the pre-seeded demo login account). */
export const PERSONA = {
  name: 'Ira Kapoor',
  email: 'ira@iitd.ac.in',
  password: 'Campus2026!',
  username: 'ira.kapoor',
  college: 'IIT Delhi',
  skills: ['Frontend', 'UI/UX'],
  photo: ira,
  joined: 'December 2026',
}

/** Sample photo file for drag-and-drop demo. */
export const PHOTO_FILE = {
  src: iraPhoto,
  name: 'profile_photo.jpg',
  size: 2.4 * 1024 * 1024,
  w: 1600,
  h: 904,
  dims: '4032 × 2268',
}

export interface Avatar {
  id: string
  src: string
  label: string
}

/** Ready-made 3D avatars offered next to "Upload photo". */
export const AVATARS: Avatar[] = [
  { id: 'curly', src: avCurly, label: 'Curly hair' },
  { id: 'glasses', src: avGlasses, label: 'Glasses' },
  { id: 'hijab', src: avHijab, label: 'Hijab' },
  { id: 'headphones', src: avHeadphones, label: 'Headphones' },
  { id: 'grey', src: avGrey, label: 'Grey hair' },
  { id: 'bun', src: avBun, label: 'Hair bun' },
]

export const CREATORS = [
  { name: 'Arjun Mehta', handle: 'arjun.dev', photo: c1 },
  { name: 'Grace Adeyemi', handle: 'grace.ux', photo: c2 },
  { name: 'Kenji Mori', handle: 'kenji.ml', photo: c3 },
  { name: 'Niamh Walsh', handle: 'niamh.app', photo: c4 },
  { name: 'Rohan Iyer', handle: 'rohan.api', photo: c5 },
]

export interface Post {
  id: string
  src: string
  title: string
  by: number // index into CREATORS
  likes: string
}

/** Featured student projects shown on the stage panel. */
export const POSTS: Post[] = [
  { id: 'campus', src: pCampusMap, title: 'Smart Campus Map', by: 0, likes: '142' },
  { id: 'study', src: pAiStudy, title: 'AI Study Buddy', by: 2, likes: '318' },
  { id: 'hack', src: pHackathon, title: 'Hackathon Hub', by: 3, likes: '264' },
  { id: 'split', src: pPlacement, title: 'Placement Tracker', by: 1, likes: '198' },
  { id: 'cup', src: pMessMate, title: 'MessMate App', by: 4, likes: '96' },
]
