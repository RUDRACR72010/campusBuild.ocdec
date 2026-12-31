import { useEffect, useMemo, useState } from 'react'
import type { CommunityPostItem, ProjectItem, TeammateItem } from './data'
import {
  dbCreateCommunityPost,
  dbDeleteCommunityPost,
  dbFetchCommunityPosts,
  dbToggleCommunityUpvote,
} from '../lib/supabaseDb'
import { PlusIcon, TrashIcon, VerifiedIcon, XIcon } from './icons'

interface CommunityHubProps {
  userId: string | null
  userName: string
  userCollege: string
  userRole: string
  userAvatar: string | null
  isLiveDb: boolean
  contacts: TeammateItem[]
  projects: ProjectItem[]
  friendIdsCount: number
  myProjectsCount: number
  onNotify: (msg: string) => void
  onOpenStudent?: (student: TeammateItem) => void
}

const TOPICS: ('All' | CommunityPostItem['topic'])[] = [
  'All',
  'General',
  'Doubt',
  'Resource',
  'Showcase',
  'Hackathon',
  'Career',
]

const LOCAL_POSTS_KEY = 'cb_community_posts_v1'

const initialsOf = (name: string) =>
  name
    .replace(/\s*\(you\)\s*/gi, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0]!.toUpperCase())
    .slice(0, 2)
    .join('')

const KNOWN_ACRONYMS = new Set(['iit', 'nit', 'iiit', 'bits', 'dtu', 'vit', 'srm', 'aktu', 'lpcps', 'bhu', 'du', 'jnu', 'nsut', 'amity', 'cu', 'lpu'])
const formatCollege = (raw?: string | null) => {
  const clean = (raw || '').trim().replace(/\s+/g, ' ')
  if (!clean) return 'College not set'
  const low = clean.toLowerCase()
  if (low === 'your college' || low === 'not set' || low === 'college not set') return 'College not set'
  if (KNOWN_ACRONYMS.has(low)) return low.toUpperCase()
  if (/^[a-z0-9]{1,8}$/i.test(low) && /\d/.test(low) && !/\s/.test(low)) return 'College not set'
  return clean
}

export function CommunityHub({
  userId,
  userName,
  userCollege,
  userRole,
  userAvatar,
  isLiveDb,
  contacts,
  projects,
  friendIdsCount,
  myProjectsCount,
  onNotify,
  onOpenStudent,
}: CommunityHubProps) {
  const [subTab, setSubTab] = useState<'forum' | 'leaderboard'>('forum')
  const [topicFilter, setTopicFilter] = useState<'All' | CommunityPostItem['topic']>('All')
  const [showCompose, setShowCompose] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [topic, setTopic] = useState<CommunityPostItem['topic']>('General')

  const [posts, setPosts] = useState<CommunityPostItem[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_POSTS_KEY)
      return raw ? (JSON.parse(raw) as CommunityPostItem[]) : []
    } catch {
      return []
    }
  })
  const [upvoteCounts, setUpvoteCounts] = useState<Record<string, number>>({})
  const [myUpvotedIds, setMyUpvotedIds] = useState<string[]>([])
  const [liveForum, setLiveForum] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_POSTS_KEY, JSON.stringify(posts))
    } catch {
      /* ignore */
    }
  }, [posts])

  useEffect(() => {
    if (!isLiveDb || !userId) return
    let cancelled = false
    void dbFetchCommunityPosts(userId).then((res) => {
      if (cancelled || !res) return
      setLiveForum(true)
      setPosts(res.posts)
      setUpvoteCounts(res.counts)
      setMyUpvotedIds(res.myUpvotedIds)
    })
    return () => {
      cancelled = true
    }
  }, [isLiveDb, userId])

  const filteredPosts = useMemo(
    () =>
      posts
        .filter((p) => topicFilter === 'All' || p.topic === topicFilter)
        .sort((a, b) => (upvoteCounts[b.id] ?? 0) - (upvoteCounts[a.id] ?? 0) || b.createdAt.localeCompare(a.createdAt)),
    [posts, topicFilter, upvoteCounts],
  )

  const handleCreatePost = () => {
    if (title.trim().length < 3) return
    const next: CommunityPostItem = {
      id: `post-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: userId ?? 'me',
      authorName: userName,
      authorCollege: userCollege || 'College not set',
      authorRole: userRole || 'Student',
      authorAvatar: userAvatar,
      topic,
      title: title.trim(),
      body: body.trim(),
      createdAt: new Date().toISOString(),
    }
    setPosts((prev) => [next, ...prev])
    setTitle('')
    setBody('')
    setTopic('General')
    setShowCompose(false)
    if (liveForum && userId) {
      void dbCreateCommunityPost(next).then((ok) => {
        onNotify(ok ? 'Post published to Community!' : 'Saved locally')
      })
      return
    }
    onNotify('Post published!')
  }

  const handleToggleUpvote = (postId: string) => {
    const already = myUpvotedIds.includes(postId)
    const next = !already
    setMyUpvotedIds((prev) => (next ? [...prev, postId] : prev.filter((id) => id !== postId)))
    setUpvoteCounts((prev) => ({ ...prev, [postId]: Math.max(0, (prev[postId] ?? 0) + (next ? 1 : -1)) }))
    if (liveForum && userId) {
      void dbToggleCommunityUpvote(postId, userId, next)
    }
  }

  const handleDeletePost = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId))
    if (liveForum) {
      void dbDeleteCommunityPost(postId)
    }
    onNotify('Post deleted')
  }

  // Real-data Global Builders Leaderboard (ranked by posted projects + forum posts + upvotes + skills)
  const leaderboard = useMemo(() => {
    const projCountByHandle = new Map<string, number>()
    const projCountByName = new Map<string, number>()
    for (const p of projects) {
      projCountByHandle.set(p.ownerHandle.toLowerCase(), (projCountByHandle.get(p.ownerHandle.toLowerCase()) ?? 0) + 1)
      projCountByName.set(p.ownerName.toLowerCase(), (projCountByName.get(p.ownerName.toLowerCase()) ?? 0) + 1)
    }
    const postCountByUser = new Map<string, number>()
    const upvoteSumByUser = new Map<string, number>()
    for (const post of posts) {
      postCountByUser.set(post.userId, (postCountByUser.get(post.userId) ?? 0) + 1)
      upvoteSumByUser.set(post.userId, (upvoteSumByUser.get(post.userId) ?? 0) + (upvoteCounts[post.id] ?? 0))
    }

    const entries = contacts.map((t) => {
      const pCount = Math.max(
        projCountByHandle.get(t.handle.toLowerCase()) ?? 0,
        projCountByName.get(t.name.toLowerCase()) ?? 0,
      )
      const fCount = postCountByUser.get(t.id) ?? 0
      const upCount = upvoteSumByUser.get(t.id) ?? 0
      const score = pCount * 120 + fCount * 40 + upCount * 20 + t.skills.length * 15
      return { id: t.id, student: t, name: t.name, college: t.college, role: t.memberRole || 'Student', avatar: t.avatar, projects: pCount, posts: fCount, score, isMe: false }
    })

    // Include current logged-in user
    const myPosts = userId ? postCountByUser.get(userId) ?? 0 : 0
    const myUps = userId ? upvoteSumByUser.get(userId) ?? 0 : 0
    const myScore = myProjectsCount * 120 + friendIdsCount * 50 + myPosts * 40 + myUps * 20 + 30
    entries.push({
      id: userId ?? 'me',
      student: null as unknown as TeammateItem,
      name: `${userName} (You)`,
      college: userCollege || 'College not set',
      role: (userRole || 'Student') as 'Student' | 'Senior' | 'Alumni' | 'Mentor',
      avatar: userAvatar || '',
      projects: myProjectsCount,
      posts: myPosts,
      score: myScore,
      isMe: true,
    })

    return entries.sort((a, b) => b.score - a.score)
  }, [contacts, projects, posts, upvoteCounts, userId, userName, userCollege, userRole, userAvatar, myProjectsCount, friendIdsCount])

  const collegeRankings = useMemo(() => {
    const map = new Map<string, { college: string; builders: number; projects: number; score: number }>()
    for (const row of leaderboard) {
      const clean = formatCollege(row.college)
      const norm = clean.toLowerCase()
      if (!clean || norm === 'college not set') continue
      const cur = map.get(norm) ?? { college: clean, builders: 0, projects: 0, score: 0 }
      cur.builders += 1
      cur.projects += row.projects
      cur.score += row.score
      map.set(norm, cur)
    }
    return Array.from(map.values()).sort((a, b) => b.score - a.score)
  }, [leaderboard])

  return (
    <div className="mx-auto max-w-[1160px]">
      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border" style={{ borderColor: 'var(--cb-line)' }}>
          <button
            type="button"
            className="px-4 py-1.5 rounded-full text-[13px] font-semibold cursor-pointer transition"
            style={subTab === 'forum' ? { background: '#0f172a', color: '#fff' } : { color: 'var(--cb-ink-2)' }}
            onClick={() => setSubTab('forum')}
          >
            💬 Forum ({posts.length})
          </button>
          <button
            type="button"
            className="px-4 py-1.5 rounded-full text-[13px] font-semibold cursor-pointer transition"
            style={subTab === 'leaderboard' ? { background: '#0f172a', color: '#fff' } : { color: 'var(--cb-ink-2)' }}
            onClick={() => setSubTab('leaderboard')}
          >
            🏅 Leaderboard
          </button>
        </div>

        {subTab === 'forum' && (
          <button type="button" className="cb-btn-primary" onClick={() => setShowCompose(true)}>
            <PlusIcon size={15} /> New Post
          </button>
        )}
      </div>

      {subTab === 'forum' ? (
        <>
          <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-5">
            {TOPICS.map((t) => (
              <button
                key={t}
                type="button"
                className="cb-chip shrink-0"
                data-on={topicFilter === t ? '' : undefined}
                onClick={() => setTopicFilter(t)}
              >
                {t}
              </button>
            ))}
          </div>

          {filteredPosts.length === 0 ? (
            <div className="cb-card p-10 text-center">
              <div className="text-[28px] mb-2">💬</div>
              <p className="text-[15px] font-semibold">No discussions yet</p>
              <p className="mt-1 text-[13px]" style={{ color: 'var(--cb-ink-3)' }}>
                Ask a doubt, share a useful resource, showcase a build, or start a cross-college discussion!
              </p>
              <button type="button" className="cb-btn-primary mt-4" onClick={() => setShowCompose(true)}>
                <PlusIcon size={15} /> Start First Discussion
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredPosts.map((p) => {
                const upvoted = myUpvotedIds.includes(p.id)
                const isMine = Boolean(userId && p.userId === userId) || p.userId === 'me'
                return (
                  <div key={p.id} className="cb-card p-4 sm:p-5 flex gap-3.5 items-start">
                    <button
                      type="button"
                      onClick={() => handleToggleUpvote(p.id)}
                      className="flex flex-col items-center justify-center rounded-xl border w-12 py-2 cursor-pointer shrink-0 transition"
                      style={
                        upvoted
                          ? { background: 'rgba(37,99,235,0.12)', borderColor: '#2563EB', color: '#1D4ED8' }
                          : { background: 'var(--cb-field)', borderColor: 'var(--cb-line-2)', color: 'var(--cb-ink-2)' }
                      }
                    >
                      <span className="text-[12px] leading-none">▲</span>
                      <span className="text-[12.5px] font-bold mt-0.5">{upvoteCounts[p.id] ?? 0}</span>
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="rounded-full px-2 py-0.5 text-[10.5px] font-bold"
                          style={{ background: 'rgba(37,99,235,0.1)', color: '#1D4ED8' }}
                        >
                          {p.topic}
                        </span>
                        <span className="text-[12px] font-semibold">{p.authorName}</span>
                        {p.authorRole && p.authorRole !== 'Student' && (
                          <span className="rounded-full px-2 py-0.5 text-[10px] font-bold bg-amber-50 text-amber-700">
                            {p.authorRole}
                          </span>
                        )}
                        <span className="text-[11.5px]" style={{ color: 'var(--cb-ink-3)' }}>
                          · {p.authorCollege}
                        </span>
                      </div>
                      <h3 className="su-display mt-1.5 text-[16.5px] font-bold leading-snug">{p.title}</h3>
                      {p.body && (
                        <p className="mt-1.5 text-[13.5px] leading-relaxed whitespace-pre-line" style={{ color: 'var(--cb-ink-2)' }}>
                          {p.body.replace(/\\n/g, '\n')}
                        </p>
                      )}
                    </div>

                    {isMine && (
                      <button
                        type="button"
                        onClick={() => handleDeletePost(p.id)}
                        className="text-slate-300 hover:text-red-500 cursor-pointer shrink-0 p-1"
                        aria-label="Delete post"
                      >
                        <TrashIcon size={14} />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-5">
          {/* Top Builders */}
          <div className="cb-card p-5">
            <h2 className="su-display text-[17px] font-bold mb-1">Top Student Builders</h2>
            <p className="text-[12.5px] mb-4" style={{ color: 'var(--cb-ink-3)' }}>
              Ranked live by projects posted, forum contributions, upvotes, and skills.
            </p>
            <div className="space-y-2.5">
              {leaderboard.slice(0, 15).map((row, idx) => (
                <div
                  key={row.id}
                  onClick={() => row.student && onOpenStudent?.(row.student)}
                  className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 ${row.student ? 'cursor-pointer hover:bg-slate-50' : ''}`}
                  style={{
                    borderColor: row.isMe ? 'rgba(37,99,235,0.35)' : 'var(--cb-line)',
                    background: row.isMe ? 'rgba(37,99,235,0.05)' : '#fff',
                  }}
                >
                  <span
                    className="grid size-7 place-items-center rounded-full text-[12px] font-bold shrink-0"
                    style={{
                      background: idx === 0 ? '#fef3c7' : idx === 1 ? '#e2e8f0' : idx === 2 ? '#ffedd5' : '#f1f5f9',
                      color: idx === 0 ? '#b45309' : idx === 1 ? '#334155' : idx === 2 ? '#c2410c' : '#64748b',
                    }}
                  >
                    {idx + 1}
                  </span>
                  {row.avatar ? (
                    <img src={row.avatar} alt={row.name} className="size-9 rounded-full object-cover shrink-0" />
                  ) : (
                    <span
                      className="grid size-9 place-items-center rounded-full text-[12px] font-bold text-white shrink-0"
                      style={{ background: 'linear-gradient(140deg, #0f172a, #2563eb)' }}
                    >
                      {initialsOf(row.name)}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[13.5px] font-bold truncate">{row.name}</span>
                      <VerifiedIcon size={13} />
                      {row.role !== 'Student' && (
                        <span className="rounded-full px-1.5 py-0.5 text-[9.5px] font-bold bg-amber-50 text-amber-700">
                          {row.role}
                        </span>
                      )}
                    </div>
                    <div className="text-[11.5px] truncate" style={{ color: 'var(--cb-ink-3)' }}>
                      {formatCollege(row.college)} · {row.projects} {row.projects === 1 ? 'project' : 'projects'} · {row.posts} {row.posts === 1 ? 'post' : 'posts'}
                    </div>
                  </div>
                  <span className="rounded-full px-2.5 py-1 text-[11.5px] font-bold text-[#1D4ED8] bg-blue-50 shrink-0">
                    {row.score} pts
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Top Colleges */}
          <div className="cb-card p-5">
            <h2 className="su-display text-[17px] font-bold mb-1">Top Active Colleges</h2>
            <p className="text-[12.5px] mb-4" style={{ color: 'var(--cb-ink-3)' }}>
              Campuses ranked by builder activity and projects launched.
            </p>
            {collegeRankings.length === 0 ? (
              <div className="py-8 text-center text-[13px]" style={{ color: 'var(--cb-ink-3)' }}>
                Set real college names in Profile Settings to unlock Campus Rankings!
              </div>
            ) : (
              <div className="space-y-2.5">
                {collegeRankings.map((c, idx) => (
                  <div
                    key={c.college}
                    className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 bg-slate-50"
                    style={{ borderColor: 'var(--cb-line)' }}
                  >
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold truncate">
                        #{idx + 1} {c.college}
                      </div>
                      <div className="text-[11.5px]" style={{ color: 'var(--cb-ink-3)' }}>
                        {c.builders} {c.builders === 1 ? 'builder' : 'builders'} · {c.projects} {c.projects === 1 ? 'project' : 'projects'}
                      </div>
                    </div>
                    <span className="text-[12px] font-bold text-[#1D4ED8] shrink-0">{c.score} pts</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Compose Post Modal */}
      {showCompose && (
        <div className="cb-backdrop" onClick={() => setShowCompose(false)}>
          <div
            className="cb-modal p-5 sm:p-6"
            style={{ maxWidth: 500, width: 'calc(100vw - 24px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="su-display text-[19px] font-bold">Start a Discussion</h2>
                <p className="text-[13px]" style={{ color: 'var(--cb-ink-2)' }}>
                  Ask doubts, share notes/resources, or showcase your build.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCompose(false)}
                className="grid size-8 place-items-center rounded-full hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <XIcon size={17} />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {TOPICS.filter((t) => t !== 'All').map((t) => (
                  <button
                    key={t}
                    type="button"
                    className="cb-chip"
                    data-on={topic === t ? '' : undefined}
                    onClick={() => setTopic(t as CommunityPostItem['topic'])}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <input
                className="cb-input"
                placeholder="Title (e.g., Best free APIs for hackathon AI projects?)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <textarea
                className="cb-textarea"
                rows={4}
                placeholder="Share details, links, or questions..."
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </div>

            <div className="mt-5 flex justify-end gap-2.5">
              <button type="button" className="cb-btn-ghost" onClick={() => setShowCompose(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="cb-btn-primary"
                disabled={title.trim().length < 3}
                style={{ opacity: title.trim().length < 3 ? 0.6 : 1 }}
                onClick={handleCreatePost}
              >
                Publish Post
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
