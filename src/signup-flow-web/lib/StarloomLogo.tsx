import { useId, type CSSProperties } from 'react'
import maskUrl from './sl-mark-mask.png'
import avatarUrl from './sl-avatar.png'

/**
 * The Starloom logo: the "SL" monogram cut by a swoosh that ends in a glowing amber star.
 *   <StarloomMark />     the monogram; letters take the current text colour (ink on light, white on dark)
 *   <StarloomAvatar />   the round version: the original logo on a black disc
 *   <StarloomLockup />   monogram + "Starloom"
 */
export const STARLOOM = {
  name: 'Starloom',
  domain: 'starloom.in',
  instagram: '@starloom.in',
  ink: '#171717',
  amber: '#FFA51F',
} as const

/** The cut-out's size (px) and the star, redrawn as a vector at the same spot. */
const MW = 936
const MH = 394
const CX = 819
const CY = 88
const STAR = `M${CX} ${CY - 60} Q${CX + 6} ${CY - 6} ${CX + 88} ${CY} Q${CX + 6} ${CY + 6} ${CX} ${CY + 58} Q${CX - 6} ${CY + 6} ${CX - 56} ${CY} Q${CX - 6} ${CY - 6} ${CX} ${CY - 60}Z`

export function StarloomMark({ height = 28, color = 'currentColor', title }: { height?: number; color?: string; title?: string }) {
  const id = `sl-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const width = (height * MW) / MH
  const mask: CSSProperties = {
    position: 'absolute',
    inset: 0,
    background: color,
    WebkitMaskImage: `url(${maskUrl})`,
    maskImage: `url(${maskUrl})`,
    WebkitMaskSize: '100% 100%',
    maskSize: '100% 100%',
  }
  return (
    <span role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} style={{ position: 'relative', display: 'inline-block', width, height, flexShrink: 0 }}>
      <span style={mask} />
      <svg viewBox={`0 0 ${MW} ${MH}`} width={width} height={height} overflow="visible" style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <filter id={`${id}-glow`} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="16" />
          </filter>
          <radialGradient id={`${id}-core`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#FFFFFF" />
            <stop offset="0.28" stopColor="#FFE2A8" />
            <stop offset="1" stopColor={STARLOOM.amber} />
          </radialGradient>
        </defs>
        <circle cx={CX} cy={CY} r={46} fill={STARLOOM.amber} opacity={0.5} filter={`url(#${id}-glow)`} />
        <path d={STAR} fill={STARLOOM.amber} opacity={0.75} filter={`url(#${id}-glow)`} />
        <path d={STAR} fill={`url(#${id}-core)`} />
      </svg>
    </span>
  )
}

export function StarloomAvatar({ size = 32, title }: { size?: number; title?: string }) {
  return <img src={avatarUrl} alt={title ?? ''} aria-hidden={title ? undefined : true} width={size} height={size} draggable={false} style={{ display: 'block', width: size, height: size, borderRadius: '50%', flexShrink: 0 }} />
}

/** Monogram + "Starloom". */
export function StarloomLockup({ height = 24, gap = 10, fontSize = 19, color }: { height?: number; gap?: number; fontSize?: number; color?: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap, color }} aria-label={STARLOOM.name}>
      <StarloomMark height={height} />
      <span aria-hidden style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize, letterSpacing: '-0.025em', lineHeight: 1 }}>
        {STARLOOM.name}
      </span>
    </span>
  )
}
