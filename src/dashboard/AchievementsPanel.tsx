interface AchievementsPanelProps {
  projectsPostedCount: number
  joinedTeamsCount: number
  connectionsCount: number
  crossCollegeConnectionsCount: number
  hackathonsJoinedCount: number
  userCollege: string
  allCollegesCount: number
}

interface BadgeDef {
  id: string
  emoji: string
  title: string
  desc: string
  current: number
  target: number
  xp: number
}

export function AchievementsPanel({
  projectsPostedCount,
  joinedTeamsCount,
  connectionsCount,
  crossCollegeConnectionsCount,
  hackathonsJoinedCount,
  userCollege,
  allCollegesCount,
}: AchievementsPanelProps) {
  const hasRealCollege = Boolean(userCollege.trim() && userCollege.trim().toLowerCase() !== 'your college')

  const badges: BadgeDef[] = [
    {
      id: 'first-connect',
      emoji: '🤝',
      title: 'First Connection',
      desc: 'Connect with your first student builder',
      current: connectionsCount,
      target: 1,
      xp: 50,
    },
    {
      id: 'cross-college',
      emoji: '🌐',
      title: 'Cross-College Bridge',
      desc: 'Connect with a student from another college',
      current: crossCollegeConnectionsCount,
      target: 1,
      xp: 100,
    },
    {
      id: 'idea-launcher',
      emoji: '💡',
      title: 'Idea Launcher',
      desc: 'Post your first real-world project idea',
      current: projectsPostedCount,
      target: 1,
      xp: 120,
    },
    {
      id: 'team-player',
      emoji: '🚀',
      title: 'Team Player',
      desc: 'Join a collaborative project team',
      current: joinedTeamsCount,
      target: 1,
      xp: 100,
    },
    {
      id: 'hackathon-ready',
      emoji: '🏆',
      title: 'Hackathon Ready',
      desc: 'Join or mark interest in a hackathon',
      current: hackathonsJoinedCount,
      target: 1,
      xp: 80,
    },
    {
      id: 'networker',
      emoji: '⭐',
      title: 'Campus Networker',
      desc: 'Build a network of 5+ connections',
      current: connectionsCount,
      target: 5,
      xp: 150,
    },
  ]

  const unlockedCount = badges.filter((b) => b.current >= b.target).length
  const totalXp = badges.reduce((sum, b) => sum + (b.current >= b.target ? b.xp : 0), 0)
  const level = Math.max(1, Math.floor(totalXp / 150) + 1)

  return (
    <div className="cb-card p-5 sm:p-6 mt-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="su-display text-[18px] font-bold">Achievements &amp; Builder Level</h3>
          <p className="text-[12.5px]" style={{ color: 'var(--cb-ink-2)' }}>
            Earned automatically from your real CampusBuild activity across {allCollegesCount || 1} active college{allCollegesCount === 1 ? '' : 's'}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="rounded-full px-3 py-1 text-[12px] font-bold"
            style={{ background: 'rgba(37,99,235,0.1)', color: '#1D4ED8' }}
          >
            Level {level} · {totalXp} XP
          </span>
          <span
            className="rounded-full px-3 py-1 text-[12px] font-semibold"
            style={{ background: 'rgba(22,163,74,0.1)', color: '#15803d' }}
          >
            {unlockedCount}/{badges.length} Badges
          </span>
        </div>
      </div>

      {!hasRealCollege && (
        <div
          className="mb-4 rounded-xl px-3.5 py-2.5 text-[12.5px] font-medium"
          style={{ background: 'rgba(245,158,11,0.12)', color: '#92400e' }}
        >
          Tip: Set your real college name above to unlock <strong>Cross-College Bridge</strong> badges accurately!
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {badges.map((b) => {
          const unlocked = b.current >= b.target
          const pct = Math.min(100, Math.round((b.current / b.target) * 100))
          return (
            <div
              key={b.id}
              className="rounded-2xl border p-3.5 flex flex-col gap-2 transition"
              style={{
                borderColor: unlocked ? 'rgba(37,99,235,0.3)' : 'var(--cb-line)',
                background: unlocked ? 'rgba(37,99,235,0.04)' : 'var(--cb-field)',
                opacity: unlocked ? 1 : 0.82,
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-[22px] shrink-0">{b.emoji}</span>
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-bold truncate">{b.title}</div>
                    <div className="text-[11.5px]" style={{ color: 'var(--cb-ink-3)' }}>
                      +{b.xp} XP
                    </div>
                  </div>
                </div>
                {unlocked && (
                  <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white shrink-0">
                    Unlocked
                  </span>
                )}
              </div>
              <p className="text-[12px] leading-snug" style={{ color: 'var(--cb-ink-2)' }}>
                {b.desc}
              </p>
              <div className="mt-auto">
                <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, background: unlocked ? '#16a34a' : '#2563EB' }}
                  />
                </div>
                <div className="mt-1 text-[10.5px] font-semibold" style={{ color: 'var(--cb-ink-3)' }}>
                  {Math.min(b.current, b.target)}/{b.target}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
