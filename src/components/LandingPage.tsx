import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { Logo } from '../signup-flow-web/parts'
import pCampusMap from '../signup-flow-web/assets/project-campus-map.jpg'
import pAiStudy from '../signup-flow-web/assets/project-ai-study.jpg'
import pHackathon from '../signup-flow-web/assets/project-hackathon.jpg'
import pMessMate from '../signup-flow-web/assets/project-messmate.jpg'

interface LandingPageProps {
  onGetStarted: () => void
  onSignIn: () => void
}

const FEATURES = [
  {
    icon: '🎯',
    accent: '#2563EB',
    bg: 'rgba(37, 99, 235, 0.1)',
    title: 'Smart Team Matching',
    desc: 'Find students with complementary skills—frontend, backend, design, or AI—across colleges.',
    points: ['Skill-based discovery', 'Role-specific openings', 'Instant join requests'],
  },
  {
    icon: '💡',
    accent: '#0284C7',
    bg: 'rgba(2, 132, 199, 0.1)',
    title: 'Idea Launchpad',
    desc: 'Pitch your rough idea in under a minute and list the exact roles you need to build it.',
    points: ['Custom project covers', 'Clear team capacity', 'Live stage tracking'],
  },
  {
    icon: '💬',
    accent: '#059669',
    bg: 'rgba(5, 150, 105, 0.1)',
    title: 'Real-Time Chat & Friends',
    desc: 'Connect with friend requests, direct messages, and live group chats built right in.',
    points: ['Live WebSocket sync', 'Accept/decline requests', 'Reactions & replies'],
  },
  {
    icon: '🚀',
    accent: '#7C3AED',
    bg: 'rgba(124, 58, 237, 0.1)',
    title: 'Team Workspaces',
    desc: 'Turn talk into shipping with pinned repo links and a shared real-time task board.',
    points: ['To Do / Doing / Done', 'GitHub, Figma & Demo links', 'Live progress bar'],
  },
]

const DIFFERENCES = [
  {
    icon: '🏫',
    color: '#2563EB',
    bg: 'rgba(37, 99, 235, 0.1)',
    title: 'Cross-College Network',
    desc: 'Collaborate beyond your campus with builders from any college or branch.',
  },
  {
    icon: '⚡',
    color: '#059669',
    bg: 'rgba(5, 150, 105, 0.1)',
    title: 'Real-Time Collaboration',
    desc: 'Messages, join requests, and tasks sync live with zero refresh needed.',
  },
  {
    icon: '🗂️',
    color: '#D97706',
    bg: 'rgba(217, 119, 6, 0.1)',
    title: 'Dedicated Workspaces',
    desc: 'Every project gets its own chat, links, milestones, and Kanban task board.',
  },
  {
    icon: '🤝',
    color: '#7C3AED',
    bg: 'rgba(124, 58, 237, 0.1)',
    title: 'Student-First Design',
    desc: 'Built specifically for hackathons, semester projects, and student startups.',
  },
]

const STEPS = [
  {
    num: '01',
    icon: '👤',
    title: 'Create Your Profile',
    desc: 'Add your college, skills, GitHub, LinkedIn, and portfolio in under 2 minutes.',
  },
  {
    num: '02',
    icon: '🔍',
    title: 'Discover Projects',
    desc: 'Browse real student ideas matching your skills or post your own project pitch.',
  },
  {
    num: '03',
    icon: '🤝',
    title: 'Connect & Team Up',
    desc: 'Send join or friend requests and jump into live group chat once accepted.',
  },
  {
    num: '04',
    icon: '🚀',
    title: 'Build Together',
    desc: 'Pin links, assign tasks in the Team Workspace, and ship your project.',
  },
]

const SKILL_CARDS = [
  { name: 'Frontend', sub: 'React, Next.js, Tailwind', icon: '💻' },
  { name: 'Backend', sub: 'Node.js, Python, APIs', icon: '⚙️' },
  { name: 'Full Stack', sub: 'End-to-end web apps', icon: '🧱' },
  { name: 'UI / UX', sub: 'Figma, Design systems', icon: '🎨' },
  { name: 'AI / ML', sub: 'LLMs, RAG, Data Science', icon: '🤖' },
  { name: 'App Dev', sub: 'Flutter, React Native', icon: '📱' },
]

const USE_CASES = [
  {
    icon: '🏆',
    title: 'Hackathon Teams',
    desc: 'Find teammates with complementary skills ahead of your next weekend hackathon.',
  },
  {
    icon: '🚀',
    title: 'Startup Founders',
    desc: 'Connect with student co-founders who share your vision and drive to build.',
  },
  {
    icon: '🔬',
    title: 'College Projects',
    desc: 'Team up across branches for major semester builds and research prototypes.',
  },
  {
    icon: '📈',
    title: 'Skill Growth',
    desc: 'Learn faster by shipping real products with other motivated student builders.',
  },
]

export function LandingPage({ onGetStarted, onSignIn }: LandingPageProps) {
  return (
    <div className="min-h-[100dvh] w-full overflow-y-auto bg-white text-[#0f172a]">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1160px] items-center justify-between gap-4 px-4 sm:px-6">
          <a href="#top" className="flex items-center shrink-0">
            <Logo />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-[13.5px] font-semibold text-slate-600">
            <a href="#features" className="hover:text-[#2563EB] transition">Features</a>
            <a href="#how" className="hover:text-[#2563EB] transition">How it Works</a>
            <a href="#skills" className="hover:text-[#2563EB] transition">Skills</a>
            <a href="#use-cases" className="hover:text-[#2563EB] transition">Use Cases</a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              className="h-9 rounded-full border border-slate-200 bg-white px-4 text-[13px] font-semibold text-slate-800 hover:bg-slate-50 transition cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={onGetStarted}
              className="h-9 rounded-full px-4 text-[13px] font-semibold text-white cursor-pointer transition hover:brightness-105"
              style={{
                background: 'linear-gradient(180deg, #3b82f6 0%, #2563eb 100%)',
                boxShadow: '0 8px 18px -8px rgba(37, 99, 235, 0.7)',
              }}
            >
              Join CampusBuild
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section
        id="top"
        className="relative overflow-hidden text-white"
        style={{
          background: 'radial-gradient(90% 80% at 85% 20%, rgba(59,130,246,0.38) 0%, rgba(15,23,42,0) 60%), linear-gradient(135deg, #0f172a 0%, #172554 55%, #0f172a 100%)',
        }}
      >
        <div className="mx-auto grid max-w-[1160px] grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] items-center gap-10 px-4 sm:px-6 py-14 sm:py-20">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/15 px-3.5 py-1 text-[12px] font-semibold text-blue-200">
              <span>⚡</span> Student Collaboration Network
            </div>

            <h1 className="su-display mt-5 text-[40px] sm:text-[56px] leading-[1.06] font-extrabold tracking-[-0.03em]">
              Find Your People.
              <br />
              <span
                style={{
                  background: 'linear-gradient(90deg, #60a5fa 0%, #93c5fd 50%, #38bdf8 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                Build Your Future.
              </span>
            </h1>

            <p className="mt-5 max-w-[520px] text-[15.5px] sm:text-[17px] leading-relaxed text-slate-300">
              Where college students connect, share project ideas, form balanced teams, and ship real-world projects together—in one live workspace.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onGetStarted}
                className="h-12 rounded-full px-6 text-[14.5px] font-semibold text-white cursor-pointer transition hover:brightness-105"
                style={{
                  background: 'linear-gradient(180deg, #3b82f6 0%, #2563eb 100%)',
                  boxShadow: '0 14px 28px -10px rgba(37, 99, 235, 0.85)',
                }}
              >
                Create Your Free Account →
              </button>
              <button
                type="button"
                onClick={onSignIn}
                className="h-12 rounded-full border border-white/25 bg-white/10 px-6 text-[14.5px] font-semibold text-white backdrop-blur-sm hover:bg-white/15 transition cursor-pointer"
              >
                Sign In
              </button>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12.5px] font-medium text-slate-300">
              <span>✓ Free for all students</span>
              <span>✓ Real-time chat &amp; tasks</span>
              <span>✓ 2-minute setup</span>
            </div>
          </motion.div>

          {/* Animated floating project cards collage */}
          <div className="relative h-[280px] sm:h-[340px] w-full">
            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute left-0 sm:left-4 top-6 w-[48%] max-w-[230px] overflow-hidden rounded-2xl border border-white/20 bg-white p-1.5 shadow-2xl -rotate-6"
            >
              <img src={pCampusMap} alt="Campus Map project" className="h-28 sm:h-36 w-full rounded-xl object-cover" />
              <div className="px-2 py-2">
                <div className="text-[12.5px] font-bold text-slate-900 truncate">Smart Campus Map</div>
                <div className="text-[10.5px] font-medium text-blue-600">Looking for Backend</div>
              </div>
            </motion.div>

            <motion.div
              animate={{ y: [0, -10, 0] }}
              transition={{ duration: 5.1, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
              className="absolute right-0 sm:right-2 top-0 w-[48%] max-w-[220px] overflow-hidden rounded-2xl border border-white/20 bg-white p-1.5 shadow-2xl rotate-6"
            >
              <img src={pHackathon} alt="Hackathon Hub project" className="h-24 sm:h-32 w-full rounded-xl object-cover" />
              <div className="px-2 py-2">
                <div className="text-[12.5px] font-bold text-slate-900 truncate">Hackathon Hub</div>
                <div className="text-[10.5px] font-medium text-emerald-600">3/5 joined · Live</div>
              </div>
            </motion.div>

            <motion.div
              animate={{ y: [0, -7, 0] }}
              transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut', delay: 0.2 }}
              className="absolute left-1/2 bottom-0 w-[56%] max-w-[250px] -translate-x-1/2 overflow-hidden rounded-2xl border border-white/30 bg-white p-1.5 shadow-2xl rotate-1"
              style={{ zIndex: 3 }}
            >
              <img src={pAiStudy} alt="AI Study Buddy project" className="h-28 sm:h-36 w-full rounded-xl object-cover" />
              <div className="px-2 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[12.5px] font-bold text-slate-900 truncate">AI Study Buddy</div>
                  <div className="text-[10.5px] font-medium text-slate-500">Live Workspace ON</div>
                </div>
                <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white shrink-0">
                  Join
                </span>
              </div>
            </motion.div>

            <motion.img
              src={pMessMate}
              alt=""
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 5.6, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
              className="hidden sm:block absolute right-8 bottom-4 h-16 w-24 rounded-xl border-2 border-white object-cover shadow-xl rotate-12 opacity-95"
            />
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="mx-auto max-w-[1160px] px-4 sm:px-6 py-16 sm:py-20">
        <div className="text-center max-w-[660px] mx-auto">
          <div className="text-[11.5px] font-bold uppercase tracking-[0.12em] text-[#2563EB]">
            Why CampusBuild
          </div>
          <h2 className="su-display mt-2 text-[30px] sm:text-[40px] leading-tight font-extrabold tracking-[-0.025em]">
            Built for Modern{' '}
            <span className="text-[#2563EB]">Student Collaboration</span>
          </h2>
          <p className="mt-3 text-[15px] text-slate-600">
            Everything you need to find teammates, share ideas, and build real-world projects—all in one place.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition hover:-translate-y-1 hover:shadow-md"
            >
              <div
                className="grid h-12 w-12 place-items-center rounded-xl text-[22px]"
                style={{ background: f.bg, color: f.accent }}
              >
                {f.icon}
              </div>
              <h3 className="su-display mt-4 text-[17.5px] font-bold">{f.title}</h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600">{f.desc}</p>
              <ul className="mt-4 space-y-1.5 text-[12.5px] font-medium text-slate-600">
                {f.points.map((pt) => (
                  <li key={pt} className="flex items-center gap-2">
                    <span className="text-[#2563EB]">•</span> {pt}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* What Makes Us Different */}
      <section className="bg-slate-50 border-y border-slate-200/70">
        <div className="mx-auto max-w-[1160px] px-4 sm:px-6 py-16 sm:py-20">
          <div className="text-center max-w-[620px] mx-auto">
            <div className="text-[11.5px] font-bold uppercase tracking-[0.12em] text-[#2563EB]">
              What Makes Us Different
            </div>
            <h2 className="su-display mt-2 text-[30px] sm:text-[38px] leading-tight font-extrabold tracking-[-0.025em]">
              Designed for <span className="text-[#2563EB]">Real College Life</span>
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {DIFFERENCES.map((d) => (
              <div key={d.title} className="text-center px-3">
                <div
                  className="mx-auto grid h-14 w-14 place-items-center rounded-2xl text-[24px] shadow-xs"
                  style={{ background: d.bg, color: d.color }}
                >
                  {d.icon}
                </div>
                <h3 className="su-display mt-4 text-[16.5px] font-bold">{d.title}</h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600">{d.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4 Simple Steps — Scroll-Driven Animated Roadmap */}
      <RoadmapSteps />

      {/* Diverse Talents / Skills */}
      <section id="skills" className="bg-slate-50 border-y border-slate-200/70">
        <div className="mx-auto max-w-[1160px] px-4 sm:px-6 py-16 sm:py-20">
          <div className="text-center max-w-[620px] mx-auto">
            <div className="text-[11.5px] font-bold uppercase tracking-[0.12em] text-[#2563EB]">
              Diverse Talents
            </div>
            <h2 className="su-display mt-2 text-[30px] sm:text-[38px] leading-tight font-extrabold tracking-[-0.025em]">
              Find Any <span className="text-[#2563EB]">Skill You Need</span>
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {SKILL_CARDS.map((sk) => (
              <div
                key={sk.name}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 text-center shadow-xs hover:border-blue-300 transition"
              >
                <div className="text-[26px]">{sk.icon}</div>
                <div className="su-display mt-2.5 text-[15px] font-bold">{sk.name}</div>
                <div className="mt-1 text-[11.5px] text-slate-500">{sk.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Use Cases */}
      <section id="use-cases" className="mx-auto max-w-[1160px] px-4 sm:px-6 py-16 sm:py-20">
        <div className="text-center max-w-[640px] mx-auto">
          <div className="text-[11.5px] font-bold uppercase tracking-[0.12em] text-[#2563EB]">
            Perfect For
          </div>
          <h2 className="su-display mt-2 text-[30px] sm:text-[38px] leading-tight font-extrabold tracking-[-0.025em]">
            Whatever You’re Building,{' '}
            <span className="text-[#2563EB]">We’ve Got Your Back</span>
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {USE_CASES.map((u) => (
            <div key={u.title} className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-[20px]">
                {u.icon}
              </div>
              <h3 className="su-display mt-4 text-[16.5px] font-bold">{u.title}</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600">{u.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Final Full-Width CTA Banner */}
      <section
        className="text-white"
        style={{
          background: 'linear-gradient(125deg, #1d4ed8 0%, #2563eb 50%, #0ea5e9 100%)',
        }}
      >
        <div className="mx-auto max-w-[900px] px-4 sm:px-6 py-16 sm:py-20 text-center">
          <h2 className="su-display text-[32px] sm:text-[44px] leading-tight font-extrabold tracking-[-0.025em]">
            Ready to Find Your People?
          </h2>
          <p className="mt-3 text-[15.5px] sm:text-[17px] text-blue-100">
            Join CampusBuild to connect with students and start building real-world projects that matter.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onGetStarted}
              className="h-12 rounded-full bg-white px-7 text-[14.5px] font-bold text-[#1d4ed8] shadow-lg hover:bg-blue-50 transition cursor-pointer"
            >
              Create Your Free Account →
            </button>
            <button
              type="button"
              onClick={onSignIn}
              className="h-12 rounded-full border border-white/40 bg-white/10 px-7 text-[14.5px] font-semibold text-white hover:bg-white/20 transition cursor-pointer"
            >
              Sign In
            </button>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[12.5px] font-medium text-blue-100">
            <span>✓ Free for students</span>
            <span>✓ Real-time chat &amp; workspaces</span>
            <span>✓ 2-minute setup</span>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#0f172a] text-slate-400">
        <div className="mx-auto flex flex-col sm:flex-row max-w-[1160px] items-center justify-between gap-4 px-4 sm:px-6 py-8 text-[13px]">
          <div className="rounded-full bg-white px-2.5 py-1">
            <Logo />
          </div>
          <div>© {new Date().getFullYear()} CampusBuild · Built for student builders</div>
        </div>
      </footer>
    </div>
  )
}

function RoadmapSteps() {
  const sectionRef = useRef<HTMLElement>(null)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const compute = () => {
      const el = sectionRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const vh = window.innerHeight || 800
      // Start at 0% once the section enters the comfortable middle of the viewport,
      // and reach 100% smoothly as the user scrolls past the cards.
      const start = vh * 0.58
      const end = vh * 0.06
      const raw = (start - rect.top) / Math.max(1, start - end)
      setProgress(Math.max(0, Math.min(1, raw)))
    }
    compute()
    window.addEventListener('scroll', compute, { passive: true, capture: true })
    window.addEventListener('resize', compute, { passive: true })
    return () => {
      window.removeEventListener('scroll', compute, true)
      window.removeEventListener('resize', compute)
    }
  }, [])

  const thresholds = [0.02, 0.33, 0.66, 0.94]

  return (
    <section ref={sectionRef} id="how" className="mx-auto max-w-[1160px] px-4 sm:px-6 py-16 sm:py-24">
      <div className="text-center max-w-[640px] mx-auto">
        <div className="text-[11.5px] font-bold uppercase tracking-[0.12em] text-[#2563EB]">
          Simple Process
        </div>
        <h2 className="su-display mt-2 text-[30px] sm:text-[38px] leading-tight font-extrabold tracking-[-0.025em]">
          From Solo to Squad in{' '}
          <span className="text-[#2563EB]">Four Simple Steps</span>
        </h2>
        <p className="mt-2.5 text-[14px] text-slate-500">
          Scroll down to see how your idea turns into a live cross-college team.
        </p>
      </div>

      {/* Desktop Horizontal Scroll-Connected Roadmap */}
      <div className="hidden lg:block relative mt-14">
        {/* Background track connecting centers of 01 -> 04 */}
        <div className="relative h-10 mb-5">
          <div
            className="absolute top-1/2 -translate-y-1/2 h-1 rounded-full bg-slate-200"
            style={{ left: '12.5%', right: '12.5%' }}
          />
          {/* Animated gradient fill line */}
          <div
            className="absolute top-1/2 -translate-y-1/2 h-1 rounded-full transition-all duration-150 ease-out"
            style={{
              left: '12.5%',
              width: `${progress * 75}%`,
              background: 'linear-gradient(90deg, #2563EB 0%, #6366F1 55%, #16A34A 100%)',
              boxShadow: progress > 0.02 ? '0 0 14px rgba(37,99,235,0.45)' : 'none',
            }}
          />
          {/* Glowing leading dot */}
          {progress > 0.01 && progress < 0.99 && (
            <div
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3.5 w-3.5 rounded-full bg-white border-[3px] border-[#2563EB] shadow-md transition-all duration-150 ease-out"
              style={{
                left: `${12.5 + progress * 75}%`,
                boxShadow: '0 0 0 6px rgba(37,99,235,0.18)',
              }}
            />
          )}

          {/* 4 Step Nodes */}
          <div className="grid grid-cols-4 relative z-10 h-full">
            {STEPS.map((s, idx) => {
              const active = progress >= thresholds[idx]!
              return (
                <div key={s.num} className="grid place-items-center">
                  <motion.span
                    animate={{
                      scale: active ? 1.12 : 0.95,
                      backgroundColor: active ? (idx === 3 ? '#16A34A' : '#2563EB') : '#ffffff',
                      color: active ? '#ffffff' : '#64748b',
                      borderColor: active ? (idx === 3 ? '#16A34A' : '#2563EB') : '#cbd5e1',
                    }}
                    transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border-2 text-[12px] font-bold shadow-sm"
                    style={{
                      boxShadow: active
                        ? idx === 3
                          ? '0 0 0 6px rgba(22,163,74,0.16), 0 8px 18px -6px rgba(22,163,74,0.55)'
                          : '0 0 0 6px rgba(37,99,235,0.16), 0 8px 18px -6px rgba(37,99,235,0.55)'
                        : undefined,
                    }}
                  >
                    {s.num}
                  </motion.span>
                </div>
              )
            })}
          </div>
        </div>

        {/* 4 Connected Step Cards */}
        <div className="grid grid-cols-4 gap-6">
          {STEPS.map((s, idx) => {
            const active = progress >= thresholds[idx]!
            return (
              <motion.div
                key={s.num}
                animate={{
                  y: active ? 0 : 18,
                  opacity: active ? 1 : 0.42,
                }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="relative rounded-2xl border bg-white p-6 text-center transition-shadow"
                style={{
                  borderColor: active ? (idx === 3 ? 'rgba(22,163,74,0.4)' : 'rgba(37,99,235,0.35)') : 'rgba(15,23,42,0.08)',
                  boxShadow: active
                    ? idx === 3
                      ? '0 18px 36px -18px rgba(22,163,74,0.28)'
                      : '0 18px 36px -18px rgba(37,99,235,0.24)'
                    : '0 4px 12px -6px rgba(15,23,42,0.06)',
                }}
              >
                <div
                  className="mx-auto grid h-12 w-12 place-items-center rounded-2xl text-[22px] transition-colors"
                  style={{ background: active ? (idx === 3 ? '#dcfce7' : '#eff6ff') : '#f1f5f9' }}
                >
                  {s.icon}
                </div>
                <h3 className="su-display mt-4 text-[16.5px] font-bold">{s.title}</h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600">{s.desc}</p>
              </motion.div>
            )
          })}
        </div>
      </div>

      {/* Mobile / Tablet Vertical Scroll-Connected Roadmap */}
      <div className="lg:hidden relative mt-12 pl-12">
        {/* Background vertical line */}
        <div className="absolute left-[18px] top-5 bottom-5 w-1 rounded-full bg-slate-200" />
        {/* Animated gradient vertical line */}
        <div
          className="absolute left-[18px] top-5 w-1 rounded-full transition-all duration-150 ease-out"
          style={{
            height: `calc((100% - 40px) * ${progress})`,
            background: 'linear-gradient(180deg, #2563EB 0%, #6366F1 55%, #16A34A 100%)',
            boxShadow: progress > 0.02 ? '0 0 12px rgba(37,99,235,0.4)' : 'none',
          }}
        />

        <div className="space-y-5">
          {STEPS.map((s, idx) => {
            const active = progress >= thresholds[idx]!
            return (
              <div key={s.num} className="relative">
                {/* Node circle */}
                <span
                  className="absolute -left-[46px] top-5 inline-flex h-8 w-8 items-center justify-center rounded-full border-2 text-[11px] font-bold transition-all duration-300"
                  style={{
                    backgroundColor: active ? (idx === 3 ? '#16A34A' : '#2563EB') : '#ffffff',
                    color: active ? '#ffffff' : '#64748b',
                    borderColor: active ? (idx === 3 ? '#16A34A' : '#2563EB') : '#cbd5e1',
                    boxShadow: active ? '0 0 0 5px rgba(37,99,235,0.14)' : undefined,
                  }}
                >
                  {s.num}
                </span>

                <motion.div
                  animate={{ x: active ? 0 : 12, opacity: active ? 1 : 0.45 }}
                  transition={{ duration: 0.3 }}
                  className="rounded-2xl border bg-white p-5 transition-shadow"
                  style={{
                    borderColor: active ? (idx === 3 ? 'rgba(22,163,74,0.38)' : 'rgba(37,99,235,0.32)') : 'rgba(15,23,42,0.08)',
                    boxShadow: active ? '0 12px 26px -14px rgba(37,99,235,0.22)' : '0 2px 8px -4px rgba(15,23,42,0.06)',
                  }}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="grid h-10 w-10 place-items-center rounded-xl text-[20px] shrink-0"
                      style={{ background: active ? (idx === 3 ? '#dcfce7' : '#eff6ff') : '#f1f5f9' }}
                    >
                      {s.icon}
                    </div>
                    <h3 className="su-display text-[16px] font-bold">{s.title}</h3>
                  </div>
                  <p className="mt-2 text-[13px] leading-relaxed text-slate-600">{s.desc}</p>
                </motion.div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
