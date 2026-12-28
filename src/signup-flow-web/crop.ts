import type { CSSProperties } from 'react'
import { EDITOR } from './layout'

/** The photo being framed in the editor. x/y = image centre offset from the crop centre (stage px). */
export interface CropState {
  src: string
  name: string
  size: number
  w: number
  h: number
  dims: string
  zoom: number
  x: number
  y: number
}

const { D, STAGE_W, STAGE_H, MAX_ZOOM } = EDITOR
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Scale at zoom 1: the photo covers the whole stage (and so the crop circle). */
export const baseScale = (w: number, h: number) => Math.max(D / Math.min(w, h), STAGE_W / w, STAGE_H / h)

/** Keep the crop circle inside the photo. */
export function clampCrop(c: CropState): CropState {
  const zoom = clamp(c.zoom, 1, MAX_ZOOM)
  const s = baseScale(c.w, c.h) * zoom
  const mx = Math.max(0, (c.w * s - D) / 2)
  const my = Math.max(0, (c.h * s - D) / 2)
  return { ...c, zoom, x: clamp(c.x, -mx, mx), y: clamp(c.y, -my, my) }
}

/** The image's box for a viewport whose crop circle is `diameter` px (the stage, or a preview). */
export function imageStyle(c: CropState, diameter = D): CSSProperties {
  const k = diameter / D
  const s = baseScale(c.w, c.h) * c.zoom * k
  return {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: c.w * s,
    height: c.h * s,
    maxWidth: 'none',
    transform: `translate(-50%, -50%) translate(${c.x * k}px, ${c.y * k}px)`,
  }
}

/** Draw exactly what is inside the circle into a square image (the avatar that gets uploaded). */
export function cropToDataUrl(img: HTMLImageElement, c: CropState, out = 512): string {
  const sx = img.naturalWidth / c.w
  const sy = img.naturalHeight / c.h
  const s = baseScale(c.w, c.h) * c.zoom
  const size = D / s
  const cx = c.w / 2 - c.x / s
  const cy = c.h / 2 - c.y / s
  const canvas = document.createElement('canvas')
  canvas.width = out
  canvas.height = out
  const g = canvas.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  g.drawImage(img, (cx - size / 2) * sx, (cy - size / 2) * sy, size * sx, size * sy, 0, 0, out, out)
  return canvas.toDataURL('image/jpeg', 0.92)
}
