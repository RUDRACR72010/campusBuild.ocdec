import { Heart, Sparkles } from './signup-flow-icons'
import { BRAND, CREATORS, PERSONA, POSTS } from './data'
import { CARD_H, CARD_W, CARD_Y, PANEL_H, PANEL_W, POST_H, POST_W } from './layout'
import { ProfileCard } from './ProfileCard'
import type { SignupFlow } from './useSignupFlow'

const CONFETTI = ['#2563EB', '#3B82F6', '#60A5FA', '#10B981', '#F59E0B', '#FFFFFF', '#0EA5E9']

/**
 * The stage panel. It sits above both forms and slides between the halves; its content is drawn in a
 * fixed 572-wide box centred in it, so when the panel stretches or takes over the page nothing
 * distorts: the box simply stays in the middle.
 */
export function Panel({ flow }: { flow: SignupFlow }) {
  const login = flow.finale === 'login'
  const activeLogin = flow.loggedInAccount ?? PERSONA
  const first = (login ? activeLogin.name : flow.name).trim().split(/\s+/)[0] || 'there'
  const handle = login ? activeLogin.username : flow.username
  return (
    <div data-part="panel" className="su-panel" aria-hidden={flow.finale ? undefined : true}>
      <span className="su-panel__glow" />
      <div className="su-panel__box" style={{ width: PANEL_W, marginLeft: -PANEL_W / 2, height: PANEL_H }}>
        {/* ---- log in: the brand story ---- */}
        <div data-layer="login" className="absolute inset-0">
          <div data-rise className="su-glass-chip" style={{ position: 'absolute', left: 28, top: 28 }}>
            <Sparkles size={13} strokeWidth={2.4} /> Featured projects
          </div>
          <div className="absolute" style={{ left: 40, right: 40, bottom: 40 }}>
            <h2 data-rise className="su-display text-[34px] leading-[40px] font-bold text-white" style={{ letterSpacing: '-0.025em' }}>
              Build real projects
              <br />
              across colleges.
            </h2>
            <div data-rise className="mt-4 flex items-center gap-3">
              <div className="flex">
                {CREATORS.map((c, i) => (
                  <img key={c.handle} src={c.photo} alt="" className="size-[30px] rounded-full object-cover" style={{ marginLeft: i ? -9 : 0, boxShadow: '0 0 0 2px rgba(255,255,255,0.9)', zIndex: 5 - i }} />
                ))}
              </div>
              <span className="text-[14px] font-medium text-white/90">
                Join <b className="text-white">{BRAND.members}</b> students
              </span>
            </div>
            <div data-rise className="mt-5 flex gap-7 border-t border-white/20 pt-4">
              {BRAND.stats.map((s) => (
                <div key={s.label}>
                  <div className="su-display text-[19px] font-bold text-white">{s.value}</div>
                  <div className="text-[12px] text-white/70">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ---- sign up: the live preview ---- */}
        <div data-layer="signup" className="absolute inset-0" style={{ opacity: 0 }}>
          <div className="su-glass-chip" style={{ position: 'absolute', left: '50%', top: 28, transform: 'translateX(-50%)' }}>
            <span className="size-[7px] rounded-full bg-[#4ADE80] shadow-[0_0_0_3px_rgba(74,222,128,0.25)]" /> Live preview
          </div>
          <div className="absolute inset-x-0 text-center text-[13.5px] font-medium text-white/80" style={{ top: CARD_Y + CARD_H + 38 }}>
            Your builder profile builds as you type.
          </div>
        </div>

        {/* ---- done: the welcome ---- */}
        <div data-layer="done" className="absolute inset-0" style={{ opacity: 0 }}>
          <div className="absolute text-center" style={{ left: -300, right: -300, top: 92 }}>
            <h2 data-rise className="su-display text-[38px] leading-[46px] font-bold text-white" style={{ letterSpacing: '-0.03em' }}>
              {login ? `Welcome back, ${first} 👋` : `Welcome to ${BRAND.name}, ${first} 🎉`}
            </h2>
            <p data-rise className="mt-1.5 text-[15.5px] font-medium text-white/85">
              {login ? 'Ready to collaborate with your team' : `Your builder profile is live · ${BRAND.domain}/@${handle}`}
            </p>
          </div>
        </div>

        {/* ---- the work: glides between layouts ---- */}
        <div data-part="posts" className="absolute inset-0">
          {POSTS.map((p, i) => {
            const c = CREATORS[p.by]
            return (
              <div key={p.id} data-post={i} className="su-post" style={{ width: POST_W, height: POST_H, zIndex: i === 2 ? 3 : 1 }}>
                <img src={p.src} alt="" className="su-post__img" />
                <div className="mt-2.5 truncate px-1 text-[13.5px] font-semibold text-[#0e1020]">{p.title}</div>
                <div className="mt-1.5 flex items-center gap-1.5 px-1">
                  <img src={c.photo} alt="" className="size-[20px] rounded-full object-cover" />
                  <span className="flex-1 truncate text-[12px] text-[#5a5e72]">{c.name}</span>
                  <Heart size={12} strokeWidth={2.4} fill="#FF4D6D" color="#FF4D6D" />
                  <span className="text-[11.5px] font-semibold text-[#5a5e72]">{p.likes}</span>
                </div>
              </div>
            )
          })}
        </div>

        {/* ---- the profile card (live preview → account card) ---- */}
        <div data-part="card-wrap" className="absolute" style={{ left: (PANEL_W - CARD_W) / 2, top: CARD_Y, zIndex: 6, opacity: 0, transformOrigin: '50% 0%' }}>
          <ProfileCard flow={flow} />
          <div data-part="confetti" className="pointer-events-none absolute" style={{ left: CARD_W / 2, top: 60, width: 0, height: 0 }}>
            {Array.from({ length: 46 }, (_, i) => (
              <span
                key={i}
                className="absolute"
                style={{ left: -5, top: -5, width: i % 3 ? 10 : 8, height: i % 3 ? 15 : 8, borderRadius: i % 3 ? 2 : 999, background: CONFETTI[i % CONFETTI.length], opacity: 0, boxShadow: '0 1px 2px rgba(0,0,0,0.12)' }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
