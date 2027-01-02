import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { useReducedMotion } from 'motion/react'
import gsap from 'gsap'
import { AVATARS, PERSONA, PHOTO_FILE } from './data'
import { clampCrop, cropToDataUrl, type CropState } from './crop'
import { EDITOR } from './layout'
import { CHECK_MS, EMAIL_RULE, USERNAME_RULE, checkUsername, createAccount, logIn, requestPasswordReset, sendCode, suggestUsernames, uploadAvatar, validateEmailForOtp, verifyCode } from './service'
import { dropIntoCircle, enterPage, flyAvatar, flyCrop, otpSuccess, placePanel, shake, slidePanel, stepChange, takeover } from './choreography'

export type Mode = 'login' | 'signup'
export type Step = 'details' | 'verify' | 'photo'
export type FieldId = 'name' | 'email' | 'password' | 'username' | 'college' | 'code' | 'login-email' | 'login-password'
export type UStatus = 'idle' | 'checking' | 'taken' | 'available' | 'invalid'
export type Finale = null | 'signup' | 'login'
export const STEPS: Step[] = ['details', 'verify', 'photo']
export const STEP_LABELS = ['Details', 'Verify', 'Profile']

export interface Photo {
  src: string
  kind: 'upload' | 'avatar'
  id?: string
}

export interface UploadState {
  status: 'idle' | 'uploading' | 'done'
  progress: number
  size: number
}

export interface SignupHandle {
  /** Switch between Log in and Sign up (no argument = the other one). */
  toggle(mode?: Mode): void
  focus(field: FieldId): void
  /** Type into the focused field. */
  type(text: string): void
  backspace(): void
  /** The primary action of the current screen: Continue, Verify, Create account or Log in. */
  next(): void
  /** Start dragging a photo file in from outside (the sample photo when none is given). */
  pickUpFile(): void
  /** Pointer position while dragging the file, in viewport coordinates. */
  dragFile(clientX: number, clientY: number): void
  /** Let go of the file: over the photo circle it opens the editor. */
  dropFile(): void
  /** Use a real File (opens the editor with it). */
  uploadPhoto(file?: File): void
  /** Editor: drag the zoom slider to this pointer x. */
  zoomTo(clientX: number): void
  /** Editor: drag the photo with the pointer (start, move, end). */
  panMove(clientX: number, clientY: number): void
  panEnd(): void
  saveCrop(): void
  cancelCrop(): void
  pickAvatar(id: string): void
  pickSuggestion(username: string): void
  toggleSkill(skill: string): void
  toggleKeepLoggedIn(): void
  toggleShowPassword(): void
  reset(): void
}

export interface AccountResult {
  name: string
  email: string
  username: string
  college: string
  skills: string[]
  photo: string | null
}

const wait = (s: number, fn: () => void) => gsap.delayedCall(s, fn)

/**
 * The real sign-up / log-in logic and the calls into the choreography at exactly the moments state
 * changes. Sign up: details (name, email, username) → the email code (sent as soon as the details are
 * in) → photo (drag in or upload, crop in the editor, upload with progress) → account. Views only render this.
 */
export function useSignupFlow({ ref, particles, onAccount, onOpenDashboard }: { ref?: Ref<SignupHandle>; particles: boolean; onAccount?: (a: AccountResult, via: 'signup' | 'login') => void; onOpenDashboard?: (tab: 'discover' | 'teammates' | 'messages' | 'profile') => void }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion() ?? false

  const [mode, setModeS] = useState<Mode>('login')
  const [step, setStepS] = useState<Step>('details')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [emailVerified, setEmailVerified] = useState(false)
  const [sending, setSending] = useState(false)
  const [photo, setPhoto] = useState<Photo | null>(null)
  const [cardPhoto, setCardPhoto] = useState<string | null>(null)
  const [upload, setUpload] = useState<UploadState>({ status: 'idle', progress: 0, size: 0 })
  const [editor, setEditorS] = useState<CropState | null>(null)
  const [panning, setPanning] = useState(false)
  const [carry, setCarryS] = useState<typeof PHOTO_FILE | null>(null)
  const [dropHover, setDropHover] = useState(false)
  const [username, setUsername] = useState('')
  const [college, setCollege] = useState('')
  const [skills, setSkills] = useState<string[]>([])
  const [uStatus, setUStatus] = useState<UStatus>('idle')
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [code, setCode] = useState('')
  const [codeStatus, setCodeStatus] = useState<'idle' | 'verifying' | 'wrong' | 'ok'>('idle')
  const [creating, setCreating] = useState(false)
  const [toast, setToast] = useState(false)
  const [resendLeft, setResendLeft] = useState(0)
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [keepLoggedIn, setKeepLoggedIn] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [loginStatus, setLoginStatus] = useState<'idle' | 'loading' | 'wrong' | 'ok'>('idle')
  const [forgotStatus, setForgotStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [forgotMsg, setForgotMsg] = useState('')
  const [errors, setErrors] = useState<Partial<Record<FieldId | 'photo' | 'skills', string>>>({})
  const [focus, setFocusS] = useState<FieldId | null>(null)
  const [finale, setFinale] = useState<Finale>(null)
  const [loggedInAccount, setLoggedInAccount] = useState<AccountResult | null>(null)
  const [announce, setAnnounce] = useState('')

  // refs mirror what handle calls need synchronously (they can be called several times per frame)
  const fresh = () => ({ mode: 'login' as Mode, step: 'details' as Step, focus: null as FieldId | null, name: '', email: '', password: '', username: '', college: '', skills: [] as string[], code: '', loginEmail: '', loginPassword: '', photo: null as Photo | null, uStatus: 'idle' as UStatus, busy: false, finale: null as Finale, uploading: false, codeWrong: false, loginWrong: false, pendingNext: false })
  const v = useRef(fresh())
  const editorRef = useRef<CropState | null>(null)
  const carryRef = useRef<typeof PHOTO_FILE | null>(null)
  const pan = useRef<{ px: number; py: number; x: number; y: number } | null>(null)
  const carryPos = useRef<{ x: number; y: number; t: number; tilt: number } | null>(null)
  const hoverRef = useRef(false)
  const live = useRef(new Set<gsap.core.Animation>())
  const checkTimer = useRef<gsap.core.Tween | null>(null)
  const checkSeq = useRef(0)
  const resendTimer = useRef<number | null>(null)
  const objectUrl = useRef<string | null>(null)
  const cb = useRef({ onAccount })
  cb.current = { onAccount }

  const track = <T extends gsap.core.Animation>(a: T) => {
    live.current.add(a)
    a.eventCallback('onComplete', () => live.current.delete(a))
    return a
  }
  const root = () => rootRef.current
  const setMode = (m: Mode) => ((v.current.mode = m), setModeS(m))
  const setStep = (s: Step) => ((v.current.step = s), setStepS(s))
  const setFocus = (f: FieldId | null) => ((v.current.focus = f), setFocusS(f))
  const setEditor = (e: CropState | null) => ((editorRef.current = e), setEditorS(e))
  const setCarry = (c: typeof PHOTO_FILE | null) => ((carryRef.current = c), setCarryS(c))
  const clearError = (k: FieldId | 'photo' | 'skills') => setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e))
  const fail = (k: FieldId | 'photo' | 'skills', msg: string, target: string) => {
    setErrors((e) => ({ ...e, [k]: msg }))
    const el = root()?.querySelector<HTMLElement>(target)
    if (el) track(shake(el, reduce))
    setAnnounce(msg)
  }
  /** Root scale (the studio and the browser frame scale the page) and viewport → page coordinates. */
  const scale = () => {
    const r = root()
    return r ? r.getBoundingClientRect().width / r.offsetWidth || 1 : 1
  }
  const toLocal = (cx: number, cy: number) => {
    const r = root()!
    const rr = r.getBoundingClientRect()
    const k = scale()
    return { x: (cx - rr.left) / k, y: (cy - rr.top) / k }
  }

  // page assembles on mount
  useEffect(() => {
    const r = root()
    if (!r) return
    placePanel(r, 'login')
    const tl = track(enterPage(r, reduce))
    return () => void tl.kill()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(
    () => () => {
      live.current.forEach((a) => a.kill())
      checkTimer.current?.kill()
      if (resendTimer.current) window.clearInterval(resendTimer.current)
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
    },
    [],
  )

  // ---- values ------------------------------------------------------------------------------------
  function setValue(field: FieldId, value: string) {
    switch (field) {
      case 'name':
        v.current.name = value
        setName(value)
        clearError('name')
        break
      case 'email':
        v.current.email = value
        setEmail(value)
        clearError('email')
        break
      case 'password':
        v.current.password = value
        setPassword(value)
        clearError('password')
        break
      case 'username': {
        const clean = value.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 20)
        v.current.username = clean
        v.current.pendingNext = false
        setUsername(clean)
        clearError('username')
        scheduleCheck(clean)
        break
      }
      case 'college':
        v.current.college = value
        setCollege(value)
        clearError('college')
        break
      case 'code': {
        const clean = value.replace(/\D/g, '').slice(0, 8)
        v.current.code = clean
        setCode(clean)
        if (v.current.codeWrong) {
          v.current.codeWrong = false
          setCodeStatus('idle')
        }
        if (clean.length === 8) wait(0.12, () => verify())
        break
      }
      case 'login-email':
        v.current.loginEmail = value
        setLoginEmail(value)
        clearLoginWrong()
        break
      case 'login-password':
        v.current.loginPassword = value
        setLoginPassword(value)
        clearLoginWrong()
        break
    }
  }
  function clearLoginWrong() {
    if (!v.current.loginWrong) return
    v.current.loginWrong = false
    setLoginStatus('idle')
  }
  const valueOf = (f: FieldId) => ({ name: v.current.name, email: v.current.email, password: v.current.password, username: v.current.username, college: v.current.college, code: v.current.code, 'login-email': v.current.loginEmail, 'login-password': v.current.loginPassword })[f]

  // ---- username availability ----------------------------------------------------------------------
  function setU(s: UStatus) {
    v.current.uStatus = s
    setUStatus(s)
  }
  function scheduleCheck(value: string) {
    checkTimer.current?.kill()
    const seq = ++checkSeq.current
    if (!value) {
      setU('idle')
      setSuggestions([])
      return
    }
    if (value.length < 3 || !USERNAME_RULE.test(value)) {
      setU(value.length < 3 ? 'idle' : 'invalid')
      return
    }
    setU('idle')
    checkTimer.current = wait(0.3, () => runCheck(value, seq))
  }
  function runCheck(value: string, seq = ++checkSeq.current) {
    setU('checking')
    checkUsername(value).then((res) => {
      if (seq !== checkSeq.current) return
      setU(res)
      if (v.current.pendingNext) {
        v.current.pendingNext = false
        if (res === 'available') next() // a taken name shakes and shows a suggestion below
      }
      if (res === 'taken') {
        setSuggestions(suggestUsernames(v.current.name, value))
        const el = root()?.querySelector<HTMLElement>('[data-part="username-field"]')
        if (el) track(shake(el, reduce))
        setAnnounce(`@${value} is taken`)
      } else {
        setAnnounce(`@${value} is available`)
      }
    })
  }

  // ---- navigation ------------------------------------------------------------------------------------
  function toggle(to?: Mode) {
    const target = to ?? (v.current.mode === 'login' ? 'signup' : 'login')
    const r = root()
    if (!r || target === v.current.mode || v.current.finale) return
    setMode(target)
    setFocus(null)
    track(slidePanel(r, target, reduce))
    setAnnounce(target === 'signup' ? 'Create your account' : 'Log in')
  }

  function goStep(next: Step) {
    const r = root()
    const from = v.current.step
    if (from === next) return
    setStep(next)
    setFocus(null)
    if (r) track(stepChange(r, from, next, reduce))
  }

  function next() {
    if (v.current.busy || v.current.finale) return
    if (v.current.mode === 'login') return submitLogin()
    const s = v.current.step
    if (s === 'details') {
      const n = v.current.name.trim()
      const e = v.current.email.trim()
      if (n.length < 2) return fail('name', 'Enter your full name', '[data-part="field-name"]')
      const emailCheck = validateEmailForOtp(e)
      if (!emailCheck.ok) return fail('email', emailCheck.error || 'Enter a valid email address', '[data-part="field-email"]')
      if (v.current.password.length < 8) return fail('password', 'Password must be at least 8 characters', '[data-part="field-password"]')
      const u = v.current.username
      if (!u) return fail('username', 'Choose a username', '[data-part="username-field"]')
      if (v.current.uStatus !== 'available') {
        // the check is still running (or about to): Continue goes through the moment it answers
        if (v.current.uStatus === 'checking' || (USERNAME_RULE.test(u) && v.current.uStatus === 'idle' && u.length >= 3)) {
          v.current.pendingNext = true
          return
        }
        return fail('username', 'Pick a username that is available', '[data-part="username-field"]')
      }
      // send OTP code (real Supabase email OTP when configured, otherwise demo toast)
      v.current.busy = true
      setSending(true)
      sendCode(e).then((res) => {
        v.current.busy = false
        setSending(false)
        if (!res.ok) {
          return fail('email', res.error || 'Could not send OTP code', '[data-part="field-email"]')
        }
        goStep('verify')
        startResend()
        if (res.mode === 'demo') wait(reduce ? 0 : 0.32, () => setToast(true))
        setAnnounce(`We sent an 8-digit code to ${e}`)
      })
      return
    }
    if (s === 'verify') return verify()
    if (s === 'photo') {
      if (v.current.college.trim().length < 2) return fail('college', 'Enter your college name', '[data-part="field-college"]')
      if (v.current.skills.length === 0) return fail('skills', 'Pick at least one skill', '[data-part="skills-picker"]')
      if (v.current.uploading) return fail('photo', 'Hold on, your photo is still uploading', '[data-part="photo-circle"]')
      if (!v.current.photo) return fail('photo', 'Add a photo or pick an avatar', '[data-part="photo-circle"]')
      // create the student account (stores securely hashed password)
      v.current.busy = true
      setCreating(true)
      createAccount({
        name: v.current.name.trim(),
        email: v.current.email.trim(),
        password: v.current.password,
        username: v.current.username,
        college: v.current.college.trim(),
        skills: v.current.skills,
      }).then((res) => {
        v.current.busy = false
        setCreating(false)
        if (!res.ok) {
          return fail('photo', res.error || 'Could not create account', '[data-part="photo-circle"]')
        }
        finish('signup')
      })
    }
  }

  function verify() {
    if (v.current.code.length !== 8 || v.current.busy || v.current.finale) return
    v.current.busy = true
    setCodeStatus('verifying')
    verifyCode(v.current.code, v.current.email, { isSignup: true }).then((res) => {
      v.current.busy = false
      const r = root()
      if (!res.ok) {
        v.current.codeWrong = true
        setCodeStatus('wrong')
        const el = r?.querySelector<HTMLElement>('[data-part="otp"]')
        if (el) track(shake(el, reduce))
        setAnnounce(res.error || 'That code is not right')
        wait(0.6, () => {
          v.current.code = ''
          setCode('')
        })
        return
      }
      setCodeStatus('ok')
      setToast(false)
      setEmailVerified(true)
      if (resendTimer.current) window.clearInterval(resendTimer.current)
      if (r) track(otpSuccess(r, reduce))
      setAnnounce('Email verified')
      wait(reduce ? 0.15 : 1.15, () => goStep('photo'))
    })
  }

  function submitLogin() {
    const e = v.current.loginEmail.trim()
    if (!EMAIL_RULE.test(e)) return fail('login-email', 'Enter the email you signed up with', '[data-part="field-login-email"]')
    if (!v.current.loginPassword) return fail('login-password', 'Enter your password', '[data-part="field-login-password"]')
    v.current.busy = true
    setLoginStatus('loading')
    logIn(e, v.current.loginPassword).then(({ account: matched, error }) => {
      v.current.busy = false
      if (!matched) {
        v.current.loginWrong = true
        setLoginStatus('wrong')
        const el = root()?.querySelector<HTMLElement>('[data-part="field-login-password"]')
        if (el) track(shake(el, reduce))
        setAnnounce(error || 'That password doesn’t match this account')
        return
      }
      setLoginStatus('ok')
      const resolved: AccountResult = {
        name: matched.name,
        email: matched.email,
        username: matched.username,
        college: matched.college,
        skills: matched.skills,
        photo: matched.email.toLowerCase() === PERSONA.email.toLowerCase() ? PERSONA.photo : matched.photo,
      }
      setLoggedInAccount(resolved)
      wait(reduce ? 0.05 : 0.25, () => finish('login', resolved))
    })
  }

  function finish(via: 'signup' | 'login', loginAcc?: AccountResult) {
    const r = root()
    v.current.finale = via
    setFinale(via)
    setFocus(null)
    if (via === 'login') setCardPhoto(loginAcc?.photo ?? null)
    if (r) track(takeover(r, { particles, reduce }))
    const account: AccountResult =
      via === 'login'
        ? (loginAcc ?? { name: PERSONA.name, email: PERSONA.email, username: PERSONA.username, college: PERSONA.college, skills: PERSONA.skills, photo: PERSONA.photo })
        : { name: v.current.name.trim(), email: v.current.email.trim(), username: v.current.username, college: v.current.college.trim(), skills: v.current.skills, photo: v.current.photo?.src ?? null }
    setAnnounce(via === 'login' ? `Welcome back, ${account.name.split(' ')[0]}` : `Account created. Welcome, ${account.name.split(' ')[0]}`)
    cb.current.onAccount?.(account, via)
  }

  function forgotPassword() {
    if (forgotStatus === 'sending' || v.current.busy) return
    const e = v.current.loginEmail.trim()
    if (!EMAIL_RULE.test(e)) {
      setForgotStatus('idle')
      setForgotMsg('')
      return fail('login-email', 'Enter your email first to reset password', '[data-part="field-login-email"]')
    }
    setForgotStatus('sending')
    setForgotMsg('')
    requestPasswordReset(e).then((res) => {
      if (!res.ok) {
        setForgotStatus('error')
        setForgotMsg(res.error || 'Could not send reset email. Try again.')
        return
      }
      setForgotStatus('sent')
      setForgotMsg(
        res.mode === 'email'
          ? `Reset link sent to ${e}. Check your inbox (and spam).`
          : `Demo mode: connect Supabase SMTP in .env to email a reset link to ${e}.`,
      )
      setAnnounce(`Password reset link sent to ${e}`)
    })
  }

  function startResend() {
    if (resendTimer.current) window.clearInterval(resendTimer.current)
    setResendLeft(30)
    resendTimer.current = window.setInterval(() => {
      setResendLeft((n) => {
        if (n <= 1 && resendTimer.current) window.clearInterval(resendTimer.current)
        return Math.max(0, n - 1)
      })
    }, 1000)
  }
  function resend() {
    if (resendLeft > 0 || v.current.busy) return
    setToast(false)
    const emailCheck = validateEmailForOtp(v.current.email)
    if (!emailCheck.ok) {
      fail('email', emailCheck.error || 'Enter a valid email address', '[data-part="field-email"]')
      return
    }
    sendCode(v.current.email).then((res) => {
      if (!res.ok) {
        fail('email', res.error || 'Could not send OTP code', '[data-part="field-email"]')
        return
      }
      startResend()
      if (res.mode === 'demo') setToast(true)
    })
  }
  function changeEmail() {
    setToast(false)
    v.current.code = ''
    setCode('')
    setCodeStatus('idle')
    goStep('details')
    setFocus('email')
  }

  // ---- photo: drag in → editor → crop → upload → card --------------------------------------------------
  function openEditor(file: { src: string; name: string; size: number; w: number; h: number; dims: string }) {
    clearError('photo')
    setEditor({ ...file, zoom: 1, x: 0, y: 0 })
    setAnnounce('Photo editor open. Drag to reposition, use the slider to zoom.')
  }

  function pickUpFile() {
    carryPos.current = null
    setCarry(PHOTO_FILE)
  }
  function dragFile(cx: number, cy: number) {
    const r = root()
    if (!carryRef.current || !r) return
    const p = toLocal(cx, cy)
    const now = performance.now()
    const prev = carryPos.current
    const vx = prev ? ((p.x - prev.x) / Math.max(1, now - prev.t)) * 1000 : 0
    const tilt = prev ? prev.tilt + (Math.max(-10, Math.min(10, vx * 0.014)) - prev.tilt) * 0.2 : -4
    carryPos.current = { x: p.x, y: p.y, t: now, tilt }
    const el = r.querySelector<HTMLElement>('[data-part="carry"]')
    if (el) gsap.set(el, { x: p.x - el.offsetWidth / 2, y: p.y - 42, rotation: tilt, visibility: 'visible' }) // the drag image sits under the pointer
    const circle = r.querySelector<HTMLElement>('[data-part="photo-circle"]')?.getBoundingClientRect()
    const over = !!circle && cx > circle.left - 30 && cx < circle.right + 30 && cy > circle.top - 30 && cy < circle.bottom + 30
    if (over !== hoverRef.current) {
      hoverRef.current = over
      setDropHover(over)
    }
  }
  function dropFile() {
    const r = root()
    const file = carryRef.current
    if (!r || !file) return
    const el = r.querySelector<HTMLElement>('[data-part="carry"]')
    const circle = r.querySelector<HTMLElement>('[data-part="photo-circle"]')
    const over = hoverRef.current
    hoverRef.current = false
    setDropHover(false)
    if (!over || !el || !circle) {
      setCarry(null)
      return
    }
    track(dropIntoCircle(r, el, circle, reduce)).eventCallback('onComplete', () => {
      setCarry(null)
      openEditor(file)
    })
  }
  function uploadPhoto(file?: File) {
    if (!file) return openEditor(PHOTO_FILE)
    if (!file.type.startsWith('image/')) return fail('photo', 'Choose an image file (JPG or PNG)', '[data-part="photo-circle"]')
    if (file.size > 5 * 1024 * 1024) return fail('photo', 'That photo is over 5 MB', '[data-part="photo-circle"]')
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
    const url = URL.createObjectURL(file)
    objectUrl.current = url
    const img = new Image()
    img.onload = () => openEditor({ src: url, name: file.name, size: file.size, w: img.naturalWidth, h: img.naturalHeight, dims: `${img.naturalWidth} × ${img.naturalHeight}` })
    img.src = url
  }

  function zoomTo(cx: number) {
    const e = editorRef.current
    const track_ = root()?.querySelector<HTMLElement>('[data-part="zoom-track"]')?.getBoundingClientRect()
    if (!e || !track_) return
    const t = Math.max(0, Math.min(1, (cx - track_.left) / track_.width))
    setEditor(clampCrop({ ...e, zoom: 1 + t * (EDITOR.MAX_ZOOM - 1) }))
  }
  function setZoom(z: number) {
    const e = editorRef.current
    if (e) setEditor(clampCrop({ ...e, zoom: z }))
  }
  function panMove(cx: number, cy: number) {
    const e = editorRef.current
    if (!e) return
    const k = scale()
    if (!pan.current) {
      pan.current = { px: cx, py: cy, x: e.x, y: e.y }
      setPanning(true)
      return
    }
    setEditor(clampCrop({ ...e, x: pan.current.x + (cx - pan.current.px) / k, y: pan.current.y + (cy - pan.current.py) / k }))
  }
  function panEnd() {
    pan.current = null
    setPanning(false)
  }
  function cancelCrop() {
    panEnd()
    setEditor(null)
  }
  function saveCrop() {
    const r = root()
    const e = editorRef.current
    const img = r?.querySelector<HTMLImageElement>('[data-part="editor-img"]')
    const win = r?.querySelector<HTMLElement>('[data-part="crop-window"]')
    const circle = r?.querySelector<HTMLElement>('[data-part="photo-circle"]')
    if (!r || !e || !img) return
    panEnd()
    v.current.uploading = true // from Save on, Continue waits for the upload
    const url = cropToDataUrl(img, e)
    const done = () => {
      applyPhoto({ src: url, kind: 'upload' })
      startUpload(url, Math.round(e.size * 0.42))
    }
    if (win && circle && !reduce) track(flyCrop(r, win, circle, url, done))
    else done()
    setEditor(null)
  }

  function startUpload(url: string, size: number) {
    v.current.uploading = true
    setUpload({ status: 'uploading', progress: 0, size })
    setAnnounce('Uploading your photo')
    uploadAvatar(url, (p) => setUpload({ status: 'uploading', progress: p, size })).then(() => {
      v.current.uploading = false
      setUpload({ status: 'done', progress: 1, size })
      setAnnounce('Photo uploaded')
      wait(reduce ? 0 : 0.42, () => sendToCard(url, '[data-part="photo-circle"] img'))
    })
  }
  function applyPhoto(p: Photo) {
    v.current.photo = p
    setPhoto(p)
    clearError('photo')
  }
  function sendToCard(src: string, fromSelector: string) {
    const r = root()
    const from = r?.querySelector<HTMLElement>(fromSelector)
    const to = r?.querySelector<HTMLElement>('[data-part="card-avatar"]')
    if (!r || !from || !to || reduce) return setCardPhoto(src)
    track(flyAvatar(r, from, to, src, () => setCardPhoto(src)))
  }
  function pickAvatar(id: string) {
    const a = AVATARS.find((x) => x.id === id)
    if (!a || v.current.uploading) return
    applyPhoto({ src: a.src, kind: 'avatar', id })
    setUpload({ status: 'idle', progress: 0, size: 0 })
    sendToCard(a.src, `[data-avatar="${id}"]`)
    setAnnounce('Avatar selected')
  }
  function pickSuggestion(u: string) {
    checkTimer.current?.kill()
    v.current.username = u
    setUsername(u)
    clearError('username')
    runCheck(u)
  }
  function toggleSkill(skill: string) {
    const exists = v.current.skills.includes(skill)
    const nextSkills = exists ? v.current.skills.filter((s) => s !== skill) : [...v.current.skills, skill]
    v.current.skills = nextSkills
    setSkills(nextSkills)
    clearError('skills')
  }

  function reset() {
    live.current.forEach((a) => a.kill())
    live.current.clear()
    checkTimer.current?.kill()
    checkSeq.current++
    if (resendTimer.current) window.clearInterval(resendTimer.current)
    v.current = fresh()
    editorRef.current = null
    carryRef.current = null
    pan.current = null
    hoverRef.current = false
    setModeS('login')
    setStepS('details')
    setName('')
    setEmail('')
    setPassword('')
    setEmailVerified(false)
    setSending(false)
    setPhoto(null)
    setCardPhoto(null)
    setUpload({ status: 'idle', progress: 0, size: 0 })
    setEditorS(null)
    setPanning(false)
    setCarryS(null)
    setDropHover(false)
    setUsername('')
    setCollege('')
    setSkills([])
    setUStatus('idle')
    setSuggestions([])
    setCode('')
    setCodeStatus('idle')
    setCreating(false)
    setToast(false)
    setResendLeft(0)
    setLoginEmail('')
    setLoginPassword('')
    setShowPassword(false)
    setLoginStatus('idle')
    setForgotStatus('idle')
    setForgotMsg('')
    setErrors({})
    setFocusS(null)
    setFinale(null)
    setLoggedInAccount(null)
    setAnnounce('')
    const r = root()
    if (r) {
      placePanel(r, 'login', true)
      track(enterPage(r, reduce))
    }
  }

  const handle: SignupHandle = {
    toggle,
    focus: (f) => setFocus(f),
    type: (text) => {
      const f = v.current.focus
      if (f) setValue(f, valueOf(f) + text)
    },
    backspace: () => {
      const f = v.current.focus
      if (f) setValue(f, valueOf(f).slice(0, -1))
    },
    next,
    pickUpFile,
    dragFile,
    dropFile,
    uploadPhoto,
    zoomTo,
    panMove,
    panEnd,
    saveCrop,
    cancelCrop,
    pickAvatar,
    pickSuggestion,
    toggleSkill,
    toggleKeepLoggedIn: () => setKeepLoggedIn((k) => !k),
    toggleShowPassword: () => setShowPassword((s) => !s),
    reset,
  }
  useImperativeHandle(ref, () => handle)

  return {
    rootRef,
    reduce,
    mode,
    step,
    stepIndex: STEPS.indexOf(step),
    name,
    email,
    password,
    emailVerified,
    sending,
    photo,
    cardPhoto,
    upload,
    editor,
    panning,
    carry,
    dropHover,
    username,
    college,
    skills,
    uStatus,
    suggestions,
    code,
    codeStatus,
    creating,
    toast,
    resendLeft,
    loginEmail,
    loginPassword,
    keepLoggedIn,
    showPassword,
    loginStatus,
    forgotStatus,
    forgotMsg,
    errors,
    focus,
    finale,
    loggedInAccount,
    announce,
    setValue,
    setFocus,
    setZoom,
    setDropHover: (on: boolean) => ((hoverRef.current = on), setDropHover(on)),
    handle,
    resend,
    changeEmail,
    forgotPassword,
    resetForgot: (msg: string) => {
      setForgotStatus('idle')
      setForgotMsg(msg)
    },
    onOpenDashboard,
    checkMs: CHECK_MS,
  }
}

export type SignupFlow = ReturnType<typeof useSignupFlow>
