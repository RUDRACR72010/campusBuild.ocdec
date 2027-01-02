/**
 * Supabase Storage helper for custom avatars, project cover images,
 * and WhatsApp-style chat attachments (photos, videos, PDFs, documents, ZIPs).
 */
import { getSupabaseClient } from './supabaseClient'

const MAX_BYTES = 5 * 1024 * 1024 // 5 MB

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Could not read file'))
    reader.readAsDataURL(file)
  })
}

const SAFE_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
const BLOCKED_CHAT_EXTENSIONS = new Set(['html', 'htm', 'svg', 'xml', 'js', 'mjs', 'cjs', 'exe', 'bat', 'cmd', 'sh', 'ps1'])

/** Validates chat media/file URLs to prevent javascript:, data:text/html, or SVG XSS. */
export function isSafeMediaUrl(raw?: string | null): boolean {
  const url = (raw || '').trim()
  if (!url) return false
  if (/^(https?:\/\/|blob:)/i.test(url)) return true
  if (/^data:(image\/(jpeg|jpg|png|webp|gif)|video\/|audio\/|application\/pdf)[;,]/i.test(url)) return true
  return false
}

export async function uploadCampusImage(
  bucket: 'avatars' | 'project-covers',
  file: File,
  userId: string | null,
): Promise<{ url: string; mode: 'storage' | 'local'; error?: string }> {
  if (!SAFE_IMAGE_TYPES.has(file.type.toLowerCase())) {
    return { url: '', mode: 'local', error: 'Please choose a PNG, JPG, WebP, or GIF image (SVG is blocked for security).' }
  }
  if (file.size > MAX_BYTES) {
    return { url: '', mode: 'local', error: 'Image must be smaller than 5 MB.' }
  }

  const sb = getSupabaseClient()
  if (sb && userId) {
    const ext = file.name.split('.').pop()?.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'jpg'
    const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`
    const { error } = await sb.storage.from(bucket).upload(path, file, {
      cacheControl: '3600',
      upsert: true,
      contentType: file.type,
    })
    if (!error) {
      const { data } = sb.storage.from(bucket).getPublicUrl(path)
      if (data?.publicUrl) {
        return { url: data.publicUrl, mode: 'storage' }
      }
    }
  }

  const dataUrl = await fileToDataUrl(file)
  return { url: dataUrl, mode: 'local' }
}

const MAX_CHAT_IMAGE_BYTES = 10 * 1024 * 1024 // 10 MB
const MAX_CHAT_VIDEO_BYTES = 25 * 1024 * 1024 // 25 MB
const MAX_CHAT_FILE_BYTES = 20 * 1024 * 1024 // 20 MB

export const CHAT_IMG_PREFIX = '__CB_IMG__:'
export const CHAT_VID_PREFIX = '__CB_VID__:'
export const CHAT_FILE_PREFIX = '__CB_FILE__:'
export const CHAT_AUD_PREFIX = '__CB_AUD__:'
export const CHAT_POLL_PREFIX = '__CB_POLL__:'

export interface ChatPollData {
  question: string
  options: { text: string; votes: string[] }[]
}

export type ParsedChatMedia =
  | { kind: 'image'; url: string; caption: string }
  | { kind: 'video'; url: string; caption: string }
  | { kind: 'audio'; url: string; caption: string }
  | { kind: 'poll'; poll: ChatPollData }
  | { kind: 'file'; url: string; fileName: string; sizeLabel: string; caption: string }

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function encodeChatMedia(
  kind: 'image' | 'video' | 'audio' | 'file',
  url: string,
  caption = '',
  meta?: { fileName?: string; sizeLabel?: string },
): string {
  const cleanCaption = caption.trim()
  if (kind === 'file') {
    const safeName = (meta?.fileName || 'Attachment').replace(/[|\n]/g, ' ')
    const safeSize = (meta?.sizeLabel || '').replace(/[|\n]/g, '')
    const header = `${CHAT_FILE_PREFIX}${url}|${safeName}|${safeSize}`
    return cleanCaption ? `${header}\n${cleanCaption}` : header
  }
  const prefix = kind === 'video' ? CHAT_VID_PREFIX : kind === 'audio' ? CHAT_AUD_PREFIX : CHAT_IMG_PREFIX
  return cleanCaption ? `${prefix}${url}\n${cleanCaption}` : `${prefix}${url}`
}

export function encodeChatPoll(poll: ChatPollData): string {
  return `${CHAT_POLL_PREFIX}${JSON.stringify(poll)}`
}

export function parseChatMedia(text: string): ParsedChatMedia | null {
  if (text.startsWith(CHAT_IMG_PREFIX)) {
    const body = text.slice(CHAT_IMG_PREFIX.length)
    const nl = body.indexOf('\n')
    const url = nl >= 0 ? body.slice(0, nl).trim() : body.trim()
    const caption = nl >= 0 ? body.slice(nl + 1).trim() : ''
    return isSafeMediaUrl(url) ? { kind: 'image', url, caption } : null
  }
  if (text.startsWith(CHAT_VID_PREFIX)) {
    const body = text.slice(CHAT_VID_PREFIX.length)
    const nl = body.indexOf('\n')
    const url = nl >= 0 ? body.slice(0, nl).trim() : body.trim()
    const caption = nl >= 0 ? body.slice(nl + 1).trim() : ''
    return isSafeMediaUrl(url) ? { kind: 'video', url, caption } : null
  }
  if (text.startsWith(CHAT_AUD_PREFIX)) {
    const body = text.slice(CHAT_AUD_PREFIX.length)
    const nl = body.indexOf('\n')
    const url = nl >= 0 ? body.slice(0, nl).trim() : body.trim()
    const caption = nl >= 0 ? body.slice(nl + 1).trim() : ''
    return isSafeMediaUrl(url) ? { kind: 'audio', url, caption } : null
  }
  if (text.startsWith(CHAT_POLL_PREFIX)) {
    try {
      const parsed = JSON.parse(text.slice(CHAT_POLL_PREFIX.length)) as ChatPollData
      if (parsed && parsed.question && Array.isArray(parsed.options)) {
        return { kind: 'poll', poll: parsed }
      }
    } catch {
      return null
    }
    return null
  }
  if (text.startsWith(CHAT_FILE_PREFIX)) {
    const body = text.slice(CHAT_FILE_PREFIX.length)
    const nl = body.indexOf('\n')
    const header = nl >= 0 ? body.slice(0, nl) : body
    const caption = nl >= 0 ? body.slice(nl + 1).trim() : ''
    const [url = '', fileName = 'Attachment', sizeLabel = ''] = header.split('|')
    return isSafeMediaUrl(url.trim())
      ? { kind: 'file', url: url.trim(), fileName: fileName.trim() || 'Attachment', sizeLabel: sizeLabel.trim(), caption }
      : null
  }
  return null
}

/** Uploads a photo, video, PDF, document, or ZIP for Group Chat / Direct Message. */
export async function uploadChatMedia(
  file: File,
  userId: string | null,
): Promise<{
  url: string
  kind: 'image' | 'video' | 'audio' | 'file'
  fileName: string
  sizeLabel: string
  mode: 'storage' | 'local'
  error?: string
}> {
  const extCheck = file.name.split('.').pop()?.replace(/[^a-z0-9]/gi, '').toLowerCase() || ''
  if (BLOCKED_CHAT_EXTENSIONS.has(extCheck) || file.type === 'text/html' || file.type === 'image/svg+xml') {
    return {
      url: '',
      kind: 'file',
      fileName: file.name,
      sizeLabel: formatFileSize(file.size),
      mode: 'local',
      error: 'This file type is blocked for security (no HTML, SVG, scripts, or executables).',
    }
  }

  const isImage = file.type.startsWith('image/')
  const isVideo = file.type.startsWith('video/')
  const isAudio = file.type.startsWith('audio/')
  const kind: 'image' | 'video' | 'audio' | 'file' = isVideo ? 'video' : isAudio ? 'audio' : isImage ? 'image' : 'file'
  const limit = isVideo ? MAX_CHAT_VIDEO_BYTES : isImage ? MAX_CHAT_IMAGE_BYTES : MAX_CHAT_FILE_BYTES
  const sizeLabel = formatFileSize(file.size)

  if (file.size > limit) {
    return {
      url: '',
      kind,
      fileName: file.name,
      sizeLabel,
      mode: 'local',
      error: isVideo
        ? 'Video must be smaller than 25 MB.'
        : isImage
          ? 'Image must be smaller than 10 MB.'
          : 'File must be smaller than 20 MB.',
    }
  }

  const sb = getSupabaseClient()
  if (sb && userId) {
    const ext = file.name.split('.').pop()?.replace(/[^a-z0-9]/gi, '').toLowerCase() || (isVideo ? 'mp4' : isImage ? 'jpg' : 'bin')
    const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`
    const { error } = await sb.storage.from('chat-media').upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || 'application/octet-stream',
    })
    if (!error) {
      const { data } = sb.storage.from('chat-media').getPublicUrl(path)
      if (data?.publicUrl) {
        return { url: data.publicUrl, kind, fileName: file.name, sizeLabel, mode: 'storage' }
      }
    }
  }

  if (file.size > 4 * 1024 * 1024) {
    return {
      url: '',
      kind,
      fileName: file.name,
      sizeLabel,
      mode: 'local',
      error: 'File too large for local fallback (max 4 MB). Run supabase/chat-media.sql to allow up to 20 MB.',
    }
  }
  const dataUrl = await fileToDataUrl(file)
  return { url: dataUrl, kind, fileName: file.name, sizeLabel, mode: 'local' }
}
