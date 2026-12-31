import type { ProjectItem, TeammateItem } from './data'

export const MARKETPLACE_SKILLS: string[] = [
  'Frontend',
  'Backend',
  'Full Stack',
  'UI/UX',
  'App Dev',
  'AI / ML',
  'DevOps',
  'Data',
  'Cybersecurity',
  'Blockchain',
  'Cloud',
  'IoT',
  'Game Dev',
  'AR / VR',
  'Hardware',
  'QA / Testing',
  'No-Code',
  'Prompt Eng',
  'Product Mgmt',
  'Marketing',
  'Content Writing',
  'Copywriting',
  'Video Editing',
  'Graphic Design',
  'Photography',
  'Research',
  'Business',
  'Finance',
  'Sales',
  'Public Speaking',
  'Community',
  'Event Mgmt',
  'Strategy',
  'Operations',
]

export const PROJECT_CATEGORIES: ('Project' | 'Hackathon' | 'Startup' | 'Research')[] = [
  'Project',
  'Hackathon',
  'Startup',
  'Research',
]

const norm = (s?: string | null) => (s || '').trim().toLowerCase()

/** Computes a smart 0–99% match score between a student and an open project. */
export function computeProjectMatch(
  userSkills: string[],
  userCollege: string,
  project: ProjectItem,
): number {
  const mySkills = new Set(userSkills.map(norm))
  const needed = project.lookingFor.map(norm).filter(Boolean)
  let skillHits = 0
  for (const r of needed) {
    if (mySkills.has(r)) skillHits += 1
  }
  const skillScore = needed.length > 0 ? (skillHits / needed.length) * 52 : 20
  const myCol = norm(userCollege)
  const projCol = norm(project.college)
  const collegeBoost =
    myCol && myCol !== 'your college' && myCol === projCol ? 12 : 6
  const openSpots = Math.max(0, project.maxMembers - project.membersCount)
  const spotBoost = openSpots > 0 ? 10 : 0
  const stageBoost = project.stage === 'Building' ? 8 : project.stage === 'Idea' ? 6 : 7
  const raw = Math.round(18 + skillScore + collegeBoost + spotBoost + stageBoost)
  return Math.max(40, Math.min(99, raw))
}

/** Computes a complementary-skills compatibility score (40–99%) between two students. */
export function computeTeammateMatch(
  userSkills: string[],
  userCollege: string,
  student: TeammateItem,
): number {
  const mySkills = new Set(userSkills.map(norm))
  const theirSkills = student.skills.map(norm).filter(Boolean)
  let shared = 0
  let complementary = 0
  for (const s of theirSkills) {
    if (mySkills.has(s)) shared += 1
    else complementary += 1
  }
  // Complementary skills are great for building full teams!
  const compScore = Math.min(2, complementary) * 18
  const sharedScore = Math.min(2, shared) * 9
  const myCol = norm(userCollege)
  const stCol = norm(student.college)
  const colBoost = myCol && myCol !== 'your college' && myCol === stCol ? 10 : 8
  const availBoost = student.availability === 'Open to team up' ? 12 : 6
  const raw = Math.round(28 + compScore + sharedScore + colBoost + availBoost)
  return Math.max(42, Math.min(99, raw))
}
