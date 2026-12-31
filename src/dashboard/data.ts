import c1 from '../signup-flow-web/assets/creator-1.webp'
import c2 from '../signup-flow-web/assets/creator-2.webp'
import c3 from '../signup-flow-web/assets/creator-3.webp'
import c4 from '../signup-flow-web/assets/creator-4.webp'
import c5 from '../signup-flow-web/assets/creator-5.webp'
import pCampusMap from '../signup-flow-web/assets/project-campus-map.jpg'
import pAiStudy from '../signup-flow-web/assets/project-ai-study.jpg'
import pHackathon from '../signup-flow-web/assets/project-hackathon.jpg'
import pPlacement from '../signup-flow-web/assets/project-placement.jpg'
import pMessMate from '../signup-flow-web/assets/project-messmate.jpg'

export type DashboardTab = 'home' | 'discover' | 'teammates' | 'teams' | 'messages' | 'hackathons' | 'community' | 'profile' | 'admin'

export interface CommunityPostItem {
  id: string
  userId: string
  authorName: string
  authorCollege: string
  authorRole: string
  authorAvatar: string | null
  topic: 'General' | 'Doubt' | 'Resource' | 'Showcase' | 'Hackathon' | 'Career'
  title: string
  body: string
  createdAt: string
}

export interface HackathonItem {
  id: string
  title: string
  organizer: string
  mode: 'Online' | 'In-Person' | 'Hybrid'
  location: string
  prizePool: string
  deadline: string
  maxTeamSize: number
  description: string
  registerUrl: string
  createdAt: string
  isMine?: boolean
}

export interface ChatMessage {
  id: string
  senderName: string
  senderCollege: string
  senderAvatar: string | null
  text: string
  time: string
  createdAt?: string
  isMe?: boolean
  read?: boolean
  deleted?: boolean
  replyTo?: { id: string; senderName: string; text: string }
  reactions?: Record<string, string[]>
  system?: boolean
}

export interface ChatMember {
  id?: string
  name: string
  college: string
  role: string
  avatar: string | null
  online?: boolean
  isAdmin?: boolean
}

export interface ChatGroup {
  id: string
  name: string
  subtitle: string
  description?: string
  avatar: string
  unread: number
  isDirect?: boolean
  members: ChatMember[]
  messages: ChatMessage[]
}

export interface TeamSlot {
  label: string
  skill: string
}

export interface ProjectItem {
  id: string
  title: string
  summary: string
  description: string
  image: string
  college: string
  ownerName: string
  ownerHandle: string
  ownerAvatar: string | null
  ownerSkills: string[]
  lookingFor: string[]
  teamSlots?: TeamSlot[]
  membersCount: number
  maxMembers: number
  stage: 'Idea' | 'Building' | 'Prototype'
  timeline: string
  isMine?: boolean
  githubUrl?: string
  figmaUrl?: string
  demoUrl?: string
  category?: 'Project' | 'Hackathon' | 'Startup' | 'Research'
  visibility?: 'public' | 'college_only'
  memberRole?: 'Student' | 'Senior' | 'Alumni' | 'Mentor'
}

export interface ProjectCommentItem {
  id: string
  projectId: string
  userId: string
  authorName: string
  authorCollege: string
  authorAvatar: string | null
  text: string
  createdAt: string
}

export interface ProjectMilestoneItem {
  id: string
  projectId: string
  title: string
  dueDate: string
  completed: boolean
  createdAt: string
}

export interface ProjectTaskItem {
  id: string
  projectId: string
  title: string
  status: 'todo' | 'in_progress' | 'done'
  assigneeName: string
  createdAt: string
}

export interface TeammateItem {
  id: string
  name: string
  handle: string
  college: string
  year: string
  avatar: string
  skills: string[]
  bio: string
  projects: number
  availability: 'Open to team up' | 'Weekends only' | 'Busy right now'
  githubUrl?: string
  linkedinUrl?: string
  portfolioUrl?: string
  visibility?: 'public' | 'college_only'
  memberRole?: 'Student' | 'Senior' | 'Alumni' | 'Mentor'
}

export const INITIAL_PROJECTS: ProjectItem[] = [
  {
    id: 'campus-map',
    title: 'Smart Campus Map',
    summary: 'Interactive indoor & outdoor campus navigation with live lab availability.',
    description:
      'Building a web & mobile map tailored for large university campuses. Students can locate lecture halls, quiet study zones, and live event stalls. Frontend map layer is ready — we need a backend engineer to build the real-time occupancy API and auth.',
    image: pCampusMap,
    college: 'IIT Bombay',
    ownerName: 'Arjun Mehta',
    ownerHandle: 'arjun.dev',
    ownerAvatar: c1,
    ownerSkills: ['Frontend', 'UI/UX'],
    lookingFor: ['Backend', 'DevOps'],
    membersCount: 2,
    maxMembers: 4,
    stage: 'Building',
    timeline: '6 weeks',
  },
  {
    id: 'ai-study',
    title: 'AI Study Buddy',
    summary: 'Upload lecture PDFs and generate instant flashcards, quizzes, and doubt chats.',
    description:
      'Helping students revise faster before semester exams using RAG over their own course notes. The ML pipeline works locally; looking for a React frontend builder and a UI/UX designer to ship a crisp public beta.',
    image: pAiStudy,
    college: 'NIT Trichy',
    ownerName: 'Kenji Mori',
    ownerHandle: 'kenji.ml',
    ownerAvatar: c3,
    ownerSkills: ['AI / ML', 'Data'],
    lookingFor: ['Frontend', 'UI/UX'],
    membersCount: 2,
    maxMembers: 4,
    stage: 'Prototype',
    timeline: '4 weeks',
  },
  {
    id: 'hackathon-hub',
    title: 'Hackathon Hub',
    summary: 'Cross-college team matching and deadline tracker built for student hackathons.',
    description:
      'A lightweight workspace where solo builders pitch ideas, match complementary skills, and track submission checklists with teammates from any college before hackathon weekends.',
    image: pHackathon,
    college: 'BITS Pilani',
    ownerName: 'Niamh Walsh',
    ownerHandle: 'niamh.app',
    ownerAvatar: c4,
    ownerSkills: ['App Dev', 'Frontend'],
    lookingFor: ['Backend', 'AI / ML'],
    membersCount: 3,
    maxMembers: 5,
    stage: 'Building',
    timeline: '8 weeks',
  },
  {
    id: 'placement-tracker',
    title: 'Placement Tracker',
    summary: 'Shared Kanban board for interview prep, company drives, and alumni referrals.',
    description:
      'Tired of scattered spreadsheets during placement season? We are building a clean dashboard to track applications, DSA streaks, and peer-verified interview experiences across campuses.',
    image: pPlacement,
    college: 'DTU Delhi',
    ownerName: 'Grace Adeyemi',
    ownerHandle: 'grace.ux',
    ownerAvatar: c2,
    ownerSkills: ['UI/UX', 'Frontend'],
    lookingFor: ['Full Stack', 'Backend'],
    membersCount: 1,
    maxMembers: 3,
    stage: 'Idea',
    timeline: '5 weeks',
  },
  {
    id: 'messmate',
    title: 'MessMate App',
    summary: 'Daily hostel menu ratings, split bills, and food-waste alerts for student messes.',
    description:
      'A React Native companion for hostel residents to preview menus, vote on weekly specials, and split late-night canteen orders with friends. Need a data/backend partner to wire analytics.',
    image: pMessMate,
    college: 'VIT Vellore',
    ownerName: 'Rohan Iyer',
    ownerHandle: 'rohan.api',
    ownerAvatar: c5,
    ownerSkills: ['Backend', 'DevOps'],
    lookingFor: ['App Dev', 'Data'],
    membersCount: 2,
    maxMembers: 4,
    stage: 'Building',
    timeline: '6 weeks',
  },
]

export const TEAMMATES: TeammateItem[] = [
  {
    id: 't1',
    name: 'Arjun Mehta',
    handle: 'arjun.dev',
    college: 'IIT Bombay',
    year: '3rd Year · CS',
    avatar: c1,
    skills: ['Frontend', 'UI/UX'],
    bio: 'Builds fast React + Tailwind interfaces. Looking for backend partners for hackathon season.',
    projects: 6,
    availability: 'Open to team up',
  },
  {
    id: 't2',
    name: 'Grace Adeyemi',
    handle: 'grace.ux',
    college: 'DTU Delhi',
    year: '4th Year · Design',
    avatar: c2,
    skills: ['UI/UX', 'Frontend'],
    bio: 'Product designer focused on clean SaaS dashboards, design systems, and user flows.',
    projects: 9,
    availability: 'Open to team up',
  },
  {
    id: 't3',
    name: 'Kenji Mori',
    handle: 'kenji.ml',
    college: 'NIT Trichy',
    year: '3rd Year · AI',
    avatar: c3,
    skills: ['AI / ML', 'Data', 'Backend'],
    bio: 'Works on LLMs, Python FastAPI, and RAG apps. Happy to handle the model and API side.',
    projects: 5,
    availability: 'Open to team up',
  },
  {
    id: 't4',
    name: 'Niamh Walsh',
    handle: 'niamh.app',
    college: 'BITS Pilani',
    year: '2nd Year · ECE',
    avatar: c4,
    skills: ['App Dev', 'Full Stack'],
    bio: 'React Native & Flutter developer shipping student utility apps. Love fast weekend builds.',
    projects: 4,
    availability: 'Weekends only',
  },
  {
    id: 't5',
    name: 'Rohan Iyer',
    handle: 'rohan.api',
    college: 'VIT Vellore',
    year: '4th Year · IT',
    avatar: c5,
    skills: ['Backend', 'DevOps', 'Data'],
    bio: 'Node.js, Postgres, Docker, and cloud deployments. I turn prototypes into reliable apps.',
    projects: 8,
    availability: 'Open to team up',
  },
]

export const PROJECT_COVERS = [pCampusMap, pAiStudy, pHackathon, pPlacement, pMessMate]

export const INITIAL_GROUPS: ChatGroup[] = [
  {
    id: 'campus-map',
    name: 'Smart Campus Map',
    subtitle: 'IIT Bombay · NIT Trichy · 3 members',
    description: 'Building an interactive campus map with live room availability.',
    avatar: pCampusMap,
    unread: 2,
    members: [
      { id: 't1', name: 'Arjun Mehta', college: 'IIT Bombay', role: 'Frontend Lead', avatar: c1, online: true, isAdmin: true },
      { id: 't5', name: 'Rohan Iyer', college: 'VIT Vellore', role: 'Backend API', avatar: c5, online: true },
      { id: 't2', name: 'Grace Adeyemi', college: 'DTU Delhi', role: 'UI/UX', avatar: c2, online: false },
    ],
    messages: [
      {
        id: 'm1',
        senderName: 'Arjun Mehta',
        senderCollege: 'IIT Bombay',
        senderAvatar: c1,
        text: 'Hey team! Just pushed the interactive map pins branch to GitHub 🚀',
        time: '10:12 AM',
        reactions: { '🚀': ['Rohan Iyer', 'Grace Adeyemi'] },
      },
      {
        id: 'm2',
        senderName: 'Rohan Iyer',
        senderCollege: 'VIT Vellore',
        senderAvatar: c5,
        text: 'Nice! I will wire up the live room-occupancy endpoint by tonight.',
        time: '10:18 AM',
        replyTo: { id: 'm1', senderName: 'Arjun Mehta', text: 'Hey team! Just pushed the interactive map pins branch to GitHub 🚀' },
      },
      {
        id: 'm3',
        senderName: 'Grace Adeyemi',
        senderCollege: 'DTU Delhi',
        senderAvatar: c2,
        text: 'Uploading the updated sidebar filters and mobile sheet in Figma shortly.',
        time: '10:25 AM',
      },
    ],
  },
  {
    id: 'ai-study',
    name: 'AI Study Buddy',
    subtitle: 'NIT Trichy · BITS Pilani · 2 members',
    description: 'RAG flashcards and doubt-solving assistant for semester exams.',
    avatar: pAiStudy,
    unread: 1,
    members: [
      { id: 't3', name: 'Kenji Mori', college: 'NIT Trichy', role: 'AI / ML', avatar: c3, online: true, isAdmin: true },
      { id: 't4', name: 'Niamh Walsh', college: 'BITS Pilani', role: 'App Dev', avatar: c4, online: false },
    ],
    messages: [
      {
        id: 'm4',
        senderName: 'Kenji Mori',
        senderCollege: 'NIT Trichy',
        senderAvatar: c3,
        text: 'PDF chunking + quiz generation is working locally. Accuracy looks solid!',
        time: '09:40 AM',
      },
      {
        id: 'm5',
        senderName: 'Niamh Walsh',
        senderCollege: 'BITS Pilani',
        senderAvatar: c4,
        text: 'Awesome — let’s do a quick sync call at 7 PM to connect the frontend chat UI.',
        time: '09:52 AM',
      },
    ],
  },
  {
    id: 'hackathon-hub',
    name: 'Hackathon Hub Squad',
    subtitle: 'Cross-college · 4 members',
    description: 'Weekend hackathon team coordination and submission tracking.',
    avatar: pHackathon,
    unread: 0,
    members: [
      { id: 't4', name: 'Niamh Walsh', college: 'BITS Pilani', role: 'Team Lead', avatar: c4, online: true, isAdmin: true },
      { id: 't1', name: 'Arjun Mehta', college: 'IIT Bombay', role: 'Frontend', avatar: c1, online: true },
      { id: 't3', name: 'Kenji Mori', college: 'NIT Trichy', role: 'ML', avatar: c3, online: true },
      { id: 't5', name: 'Rohan Iyer', college: 'VIT Vellore', role: 'Backend', avatar: c5, online: false },
    ],
    messages: [
      {
        id: 'm6',
        senderName: 'Niamh Walsh',
        senderCollege: 'BITS Pilani',
        senderAvatar: c4,
        text: 'Welcome everyone! Drop your GitHub usernames here so I can add you to the repo.',
        time: 'Yesterday',
      },
    ],
  },
]
