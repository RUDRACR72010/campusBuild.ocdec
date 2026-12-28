import gsap from 'gsap'
import { MotionPathPlugin } from 'gsap/MotionPathPlugin'
import { createRandom } from './lib/random'
import { INSET, PANEL_FULL_W, PANEL_LEFT, PANEL_W, POST_SPOTS } from './layout'

gsap.registerPlugin(MotionPathPlugin)

/**
 * Main sequence "Sign up" (~16 s). Every beat answers a state change in useSignupFlow:
 *
 * 0.0–0.7   enterPage: fields and the post collage rise into place (cursor already moving)
 * 0.8–1.8   slidePanel: the stage panel slides across the page, stretching mid-way; it covers the
 *           log-in form and uncovers the sign-up form; posts glide from the collage to the corners;
 *           the live profile card fades up in the panel
 * typing    letters land on the card as they are typed (React, per character)
 * stepChange each step slides out left and the next slides in; the stepper fills
 * dropIntoCircle  a photo file dragged in from outside sinks into the photo circle
 * flyCrop   after Save in the editor, the cropped circle flies from the crop window into the circle
 * flyAvatar the uploaded photo arcs from the circle across the page into the card's avatar slot
 * otpSuccess the six code boxes turn green one after another
 * takeover  the panel grows over the whole page, the card moves to the middle and becomes the
 *           account card; work fans out around it, one confetti burst, one sheen
 */

type Mode = 'login' | 'signup'
const q = (root: ParentNode, s: string) => root.querySelector<HTMLElement>(s)
const qa = (root: ParentNode, s: string) => Array.from(root.querySelectorAll<HTMLElement>(s))

/** The card's move into the middle of the full-width panel (inner box coordinates). */
export const DONE_CARD = { dy: 0, scale: 1.08 }

function setPanel(panel: HTMLElement, center: number, width: number) {
  gsap.set(panel, { left: center - width / 2, width })
}
const centreOf = (m: Mode) => PANEL_LEFT[m] + PANEL_W / 2

function postsTo(tl: gsap.core.Timeline, root: HTMLElement, layout: keyof typeof POST_SPOTS, at: number, duration: number, ease = 'power3.inOut') {
  qa(root, '[data-post]').forEach((el, i) => {
    const s = POST_SPOTS[layout][i]
    if (!s) return
    tl.to(el, { x: s.x, y: s.y, rotation: s.r, scale: s.s, opacity: s.o ?? 1, duration, ease }, at + i * 0.035)
  })
}

/** Snap everything to a mode (mount and reset). */
export function placePanel(root: HTMLElement, mode: Mode, full = false) {
  const panel = q(root, '[data-part="panel"]')
  if (panel) {
    gsap.killTweensOf(panel)
    setPanel(panel, centreOf(mode), PANEL_W)
    gsap.set(panel, { '--shift': mode === 'signup' ? 1 : 0 })
  }
  const set = (s: string, vars: gsap.TweenVars) => {
    const els = qa(root, s)
    if (!els.length) return
    gsap.killTweensOf(els)
    gsap.set(els, vars)
  }
  set('[data-layer="login"]', { opacity: mode === 'login' ? 1 : 0, x: 0 })
  set('[data-layer="signup"]', { opacity: mode === 'signup' ? 1 : 0, x: 0 })
  set('[data-layer="done"]', { opacity: 0, y: 0 })
  set('[data-part="card-wrap"]', { opacity: mode === 'signup' ? 1 : 0, y: 0, scale: 1 })
  qa(root, '[data-post]').forEach((el, i) => {
    const s = POST_SPOTS[mode][i]
    gsap.killTweensOf(el)
    gsap.set(el, { xPercent: -50, yPercent: -50, x: s.x, y: s.y, rotation: s.r, scale: s.s, opacity: s.o ?? 1 })
  })
  if (full) {
    set('[data-rise]', { opacity: 1, y: 0, x: 0 })
    set('[data-step]', { visibility: 'hidden', opacity: 0, x: 0 })
    set('[data-step="details"]', { visibility: 'visible', opacity: 1, x: 0 })
    set('[data-otp-box]', { '--ok': 0, scale: 1, x: 0, opacity: 1 })
    set('[data-otp-check]', { opacity: 0, scale: 0.5 })
    set('[data-otp-pulse]', { opacity: 0, scale: 1 })
    set('[data-otp-tick]', { strokeDashoffset: 24 })
    set('[data-part="confetti"] > span', { opacity: 0 })
    set('[data-part="sheen"]', { autoAlpha: 0 })
    q(root, '[data-part="flight"]')?.replaceChildren()
  }
}

/** The page assembles: the visible form's rows and the panel's content rise in. */
export function enterPage(root: HTMLElement, reduce: boolean) {
  const tl = gsap.timeline()
  if (reduce) return tl
  const form = qa(root, '[data-form="login"] [data-rise]')
  const art = qa(root, '[data-layer="login"] [data-rise]')
  tl.fromTo(form, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.55, ease: 'power3.out', stagger: 0.045, immediateRender: true }, 0.02)
  tl.fromTo(art, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.06, immediateRender: true }, 0.08)
  qa(root, '[data-post]').forEach((el, i) => {
    const s = POST_SPOTS.login[i]
    tl.fromTo(
      el,
      { opacity: 0, y: s.y + 46, rotation: s.r - 6 },
      { opacity: s.o ?? 1, y: s.y, rotation: s.r, duration: 0.7, ease: 'power3.out', immediateRender: true },
      0.05 + i * 0.07,
    )
  })
  return tl
}

/**
 * Log in ⇄ Sign up. The panel slides between the halves (stretching by up to 170 px mid-way, so it
 * reads as one liquid sweep), covering the outgoing form and uncovering the incoming one.
 */
export function slidePanel(root: HTMLElement, to: Mode, reduce: boolean) {
  const from: Mode = to === 'signup' ? 'login' : 'signup'
  const panel = q(root, '[data-part="panel"]')
  const tl = gsap.timeline()
  if (!panel) return tl
  const dir = to === 'signup' ? 1 : -1
  const D = reduce ? 0.01 : 1.0
  const c0 = centreOf(from)
  const c1 = centreOf(to)
  const proxy = { p: 0 }
  tl.to(proxy, { p: 1, duration: D, ease: 'power3.inOut', onUpdate: () => setPanel(panel, c0 + (c1 - c0) * proxy.p, PANEL_W + 170 * Math.sin(Math.PI * proxy.p)) }, 0)
  tl.to(panel, { '--shift': to === 'signup' ? 1 : 0, duration: D, ease: 'power2.inOut' }, 0)
  if (reduce) {
    placePanel(root, to)
    return tl
  }
  // what the panel says: out with the motion, in from behind it
  tl.to(q(root, `[data-layer="${from}"]`), { opacity: 0, x: -dir * 46, duration: 0.42, ease: 'power2.in' }, 0.08)
  tl.fromTo(q(root, `[data-layer="${to}"]`), { opacity: 0, x: dir * 46 }, { opacity: 1, x: 0, duration: 0.55, ease: 'power3.out', immediateRender: false }, 0.5)
  postsTo(tl, root, to, 0.04, 0.95)
  const card = q(root, '[data-part="card-wrap"]')
  if (card) {
    if (to === 'signup') tl.fromTo(card, { opacity: 0, y: 26, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: 'back.out(1.5)', immediateRender: false }, 0.55)
    else tl.to(card, { opacity: 0, y: 18, scale: 0.94, duration: 0.3, ease: 'power2.in' }, 0.05)
  }
  // the uncovered form's rows rise as the panel leaves them
  const rows = qa(root, `[data-form="${to}"] [data-rise]`).filter((el) => !el.closest('[data-step]') || el.closest('[data-step]')?.getAttribute('data-step') === 'details')
  tl.fromTo(rows, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out', stagger: 0.04, immediateRender: false }, 0.42)
  return tl
}

/** Sign-up steps: the current one slides out to the left, the next comes in from the right. */
export function stepChange(root: HTMLElement, from: string, to: string, reduce: boolean) {
  const out = q(root, `[data-step="${from}"]`)
  const inn = q(root, `[data-step="${to}"]`)
  const tl = gsap.timeline()
  if (!out || !inn) return tl
  if (reduce) {
    tl.set(out, { visibility: 'hidden', opacity: 0 })
    tl.set(inn, { visibility: 'visible', opacity: 1, x: 0 })
    return tl
  }
  tl.to(out, { x: -40, opacity: 0, duration: 0.28, ease: 'power2.in' }, 0)
  tl.set(out, { visibility: 'hidden' }, 0.28)
  tl.fromTo(inn, { visibility: 'visible', x: 44, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: 'power3.out', immediateRender: false }, 0.18)
  const rows = qa(inn, '[data-rise]')
  if (rows.length) tl.fromTo(rows, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'power3.out', stagger: 0.05, immediateRender: false }, 0.24)
  return tl
}

export function shake(el: HTMLElement, reduce: boolean) {
  const tl = gsap.timeline()
  if (reduce) return tl
  tl.to(el, { keyframes: { x: [0, -9, 8, -6, 4, -2, 0], easeEach: 'sine.inOut' }, duration: 0.48 })
  return tl
}

/** Centre + size of an element in the root's own (unscaled) coordinates. */
function box(root: HTMLElement, el: HTMLElement) {
  const rr = root.getBoundingClientRect()
  const k = rr.width / root.offsetWidth || 1
  const r = el.getBoundingClientRect()
  return { x: (r.left + r.width / 2 - rr.left) / k, y: (r.top + r.height / 2 - rr.top) / k, w: r.width / k }
}

/** The chosen photo arcs from where it was picked, across the page, into the card's avatar slot. */
export function flyAvatar(root: HTMLElement, fromEl: HTMLElement, toEl: HTMLElement, src: string, onLand: () => void) {
  const layer = q(root, '[data-part="flight"]')
  const tl = gsap.timeline()
  if (!layer) {
    tl.call(onLand, [], 0)
    return tl
  }
  const a = box(root, fromEl)
  const b = box(root, toEl)
  const img = document.createElement('img')
  img.src = src
  img.alt = ''
  img.setAttribute('aria-hidden', 'true')
  Object.assign(img.style, {
    position: 'absolute',
    left: '0px',
    top: '0px',
    width: `${a.w}px`,
    height: `${a.w}px`,
    borderRadius: '50%',
    objectFit: 'cover',
    boxShadow: '0 0 0 4px #fff, 0 22px 40px -12px rgba(30,20,90,0.45)',
    willChange: 'transform',
  })
  layer.appendChild(img)
  // a short lift, then one shallow arc that crests just above the straight line to the card
  const lift = { x: a.x + 8, y: a.y - 30 }
  const crest = Math.min(lift.y, b.y) - 38
  const path = [lift, { x: lift.x + (b.x - lift.x) * 0.3, y: crest }, { x: lift.x + (b.x - lift.x) * 0.75, y: crest + 10 }, { x: b.x, y: b.y }]
  gsap.set(img, { x: a.x, y: a.y, xPercent: -50, yPercent: -50 })
  tl.to(img, { x: lift.x, y: lift.y, scale: 1.08, duration: 0.24, ease: 'power2.out' }, 0)
  tl.to(img, { motionPath: { path, type: 'cubic' }, duration: 0.78, ease: 'power2.inOut' }, 0.24)
  tl.to(img, { scale: b.w / a.w, duration: 0.78, ease: 'power2.inOut' }, 0.24)
  tl.call(onLand, [], 0.98)
  tl.to(img, { opacity: 0, duration: 0.1 }, 1.0)
  tl.call(() => img.remove(), [], 1.12)
  return tl
}

/** Twofold-style verification: the 8 boxes turn green, fold inward into the center seam, and become one drawn green checkmark. */
export function otpSuccess(root: HTMLElement, reduce: boolean) {
  const tl = gsap.timeline()
  const boxes = qa(root, '[data-otp-box]')
  const check = q(root, '[data-otp-check]')
  const pulse = q(root, '[data-otp-pulse]')
  const tick = root.querySelector<SVGPathElement>('[data-otp-tick]')
  const wrap = q(root, '[data-part="otp"]')

  if (reduce || !wrap) {
    boxes.forEach((el) => tl.to(el, { '--ok': 1, duration: 0.15 }, 0))
    if (check) tl.to(check, { opacity: 1, scale: 1, duration: 0.2 }, 0.1)
    if (tick) tl.to(tick, { strokeDashoffset: 0, duration: 0.2 }, 0.15)
    return tl
  }

  const wrapRect = wrap.getBoundingClientRect()
  const centerX = wrapRect.left + wrapRect.width / 2
  const k = wrapRect.width / (wrap.offsetWidth || wrapRect.width) || 1

  // Step 1: Quick green flash across all 8 boxes
  boxes.forEach((el, i) => {
    const dist = Math.abs(i - 3.5)
    tl.to(el, { '--ok': 1, duration: 0.18, ease: 'power2.out' }, dist * 0.03)
  })

  // Step 2: Fold both halves inward into the center seam (Twofold motion)
  boxes.forEach((el, i) => {
    const r = el.getBoundingClientRect()
    const elCenterX = r.left + r.width / 2
    const dx = (centerX - elCenterX) / k
    tl.to(
      el,
      {
        x: dx,
        scaleX: 0.35,
        scaleY: 0.85,
        opacity: 0,
        duration: 0.42,
        ease: 'power3.inOut',
      },
      0.16,
    )
  })

  // Step 3: Pop open the green check circle at the seam & draw the checkmark
  if (check) {
    tl.fromTo(
      check,
      { opacity: 0, scale: 0.4 },
      { opacity: 1, scale: 1, duration: 0.46, ease: 'back.out(2.1)', immediateRender: false },
      0.42,
    )
  }
  if (pulse) {
    tl.fromTo(
      pulse,
      { opacity: 0.75, scale: 0.9 },
      { opacity: 0, scale: 1.85, duration: 0.62, ease: 'power2.out', immediateRender: false },
      0.48,
    )
  }
  if (tick) {
    tl.fromTo(
      tick,
      { strokeDashoffset: 24 },
      { strokeDashoffset: 0, duration: 0.38, ease: 'power2.out', immediateRender: false },
      0.56,
    )
  }
  return tl
}

/**
 * The account exists: the panel grows over the whole page, the work fans out, the profile card moves
 * to the middle and becomes the account card; one confetti burst and one sheen across the card.
 */
export function takeover(root: HTMLElement, { particles, reduce }: { particles: boolean; reduce: boolean }) {
  const tl = gsap.timeline()
  const panel = q(root, '[data-part="panel"]')
  if (!panel) return tl
  const startLeft = parseFloat(panel.style.left) || PANEL_LEFT.signup
  const startW = parseFloat(panel.style.width) || PANEL_W
  const proxy = { p: 0 }
  const D = reduce ? 0.01 : 0.9
  tl.to(
    proxy,
    {
      p: 1,
      duration: D,
      ease: 'power3.inOut',
      onUpdate: () => gsap.set(panel, { left: startLeft + (INSET - startLeft) * proxy.p, width: startW + (PANEL_FULL_W - startW) * proxy.p }),
    },
    0,
  )
  tl.to(panel, { '--shift': 0.5, duration: D, ease: 'power2.inOut' }, 0)
  tl.to(qa(root, '[data-layer="login"], [data-layer="signup"]'), { opacity: 0, duration: 0.3, ease: 'power2.in' }, 0)
  const card = q(root, '[data-part="card-wrap"]')
  if (card) tl.to(card, { opacity: 1, y: DONE_CARD.dy, scale: DONE_CARD.scale, duration: reduce ? 0.01 : 0.85, ease: 'power3.inOut' }, 0.1)
  const done = q(root, '[data-layer="done"]')
  if (done) tl.to(done, { opacity: 1, duration: 0.4, ease: 'power2.out' }, reduce ? 0 : 0.55)
  if (done && !reduce) tl.fromTo(qa(done, '[data-rise]'), { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, ease: 'power3.out', stagger: 0.08, immediateRender: false }, 0.6)
  if (reduce) return tl
  postsTo(tl, root, 'done', 0.08, 1.0)

  const sheen = q(root, '[data-part="sheen"]')
  if (sheen) {
    tl.set(sheen, { autoAlpha: 1, backgroundPosition: '140% 0%' }, 1.0)
    tl.to(sheen, { backgroundPosition: '-40% 0%', duration: 0.9, ease: 'power2.inOut' }, 1.0)
    tl.set(sheen, { autoAlpha: 0 }, 1.9)
  }
  if (particles) {
    const rnd = createRandom(31)
    qa(root, '[data-part="confetti"] > span').forEach((el) => {
      const a = rnd.range(-Math.PI * 0.95, -Math.PI * 0.05)
      const d = rnd.range(190, 420)
      const dx = Math.cos(a) * d
      const up = Math.sin(a) * d
      tl.fromTo(
        el,
        { x: 0, y: 0, opacity: 1, rotation: 0, scale: rnd.range(0.8, 1.2) },
        {
          keyframes: { x: [0, dx * 0.7, dx], y: [0, up * 0.85, up + rnd.range(160, 260)], opacity: [1, 1, 0], easeEach: 'power1.out' },
          rotation: rnd.range(-540, 540),
          duration: rnd.range(1.3, 1.7),
          ease: 'none',
          immediateRender: false,
        },
        0.98 + rnd.range(0, 0.08),
      )
    })
  }
  return tl
}

/** The dragged photo file sinks into the photo circle (shrinks, straightens, fades). */
export function dropIntoCircle(root: HTMLElement, tile: HTMLElement, circle: HTMLElement, reduce: boolean) {
  const tl = gsap.timeline()
  if (reduce) return tl
  const c = box(root, circle)
  const w = tile.offsetWidth
  const h = tile.offsetHeight
  tl.to(tile, { x: c.x - w / 2, y: c.y - h / 2, rotation: 0, scale: 0.42, duration: 0.34, ease: 'power2.in' }, 0)
  tl.to(tile, { opacity: 0, duration: 0.12, ease: 'power1.in' }, 0.24)
  const ring = q(root, '[data-part="drop-ripple"]')
  if (ring) tl.fromTo(ring, { scale: 0.9, opacity: 0.8 }, { scale: 1.55, opacity: 0, duration: 0.6, ease: 'power2.out', immediateRender: false }, 0.3)
  return tl
}

/** Save in the editor: the cropped circle leaves the crop window and settles into the photo circle. */
export function flyCrop(root: HTMLElement, win: HTMLElement, circle: HTMLElement, src: string, onLand: () => void) {
  const layer = q(root, '[data-part="flight"]')
  const tl = gsap.timeline()
  if (!layer) {
    tl.call(onLand, [], 0)
    return tl
  }
  const a = box(root, win)
  const b = box(root, circle)
  const img = document.createElement('img')
  img.src = src
  img.alt = ''
  img.setAttribute('aria-hidden', 'true')
  Object.assign(img.style, {
    position: 'absolute',
    left: '0px',
    top: '0px',
    width: `${a.w}px`,
    height: `${a.w}px`,
    borderRadius: '50%',
    objectFit: 'cover',
    boxShadow: '0 0 0 3px #fff, 0 26px 50px -16px rgba(20,10,60,0.55)',
    willChange: 'transform',
  })
  layer.appendChild(img)
  gsap.set(img, { x: a.x, y: a.y, xPercent: -50, yPercent: -50 })
  const path = [
    { x: a.x, y: a.y },
    { x: a.x + (b.x - a.x) * 0.25, y: a.y - 40 },
    { x: b.x + (a.x - b.x) * 0.2, y: b.y - 50 },
    { x: b.x, y: b.y },
  ]
  tl.to(img, { motionPath: { path, type: 'cubic' }, duration: 0.62, ease: 'power3.inOut' }, 0.04)
  tl.to(img, { scale: b.w / a.w, duration: 0.62, ease: 'power3.inOut' }, 0.04)
  tl.call(onLand, [], 0.66)
  tl.to(img, { opacity: 0, duration: 0.08 }, 0.68)
  tl.call(() => img.remove(), [], 0.8)
  return tl
}
