/**
 * Supabase Storage helper for custom avatars and project cover images.
 * Uses the authenticated Supabase client when available; falls back cleanly
 * to a compact Data URL if the storage bucket hasn't been created yet.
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

export async function uploadCampusImage(
  bucket: 'avatars' | 'project-covers',
  file: File,
  userId: string | null,
): Promise<{ url: string; mode: 'storage' | 'local'; error?: string }> {
  if (!file.type.startsWith('image/')) {
    return { url: '', mode: 'local', error: 'Please choose an image file (PNG, JPG, or WebP).' }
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

export const CHAT_IMG_PREFIX = '__CB_IMG__:'
export const CHAT_VID_PREFIX = '__CB_VID__:'

export function encodeChatMedia(kind: 'image' | 'video', url: string, caption = ''): string {
  const prefix = kind === 'video' ? CHAT_VID_PREFIX : CHAT_IMG_PREFIX
  const cleanCaption = caption.trim()
  return cleanCaption ? `${prefix}${url}\n${cleanCaption}` : `${prefix}${url}`
}

export function parseChatMedia(text: string): { kind: 'image' | 'video'; url: string; caption: string } | null {
  if (text.startsWith(CHAT_IMG_PREFIX)) {
    const body = text.slice(CHAT_IMG_PREFIX.length)
    const nl = body.indexOf('\n')
    const url = nl >= 0 ? body.slice(0, nl).trim() : body.trim()
    const caption = nl >= 0 ? body.slice(nl + 1).trim() : ''
    return url ? { kind: 'image', url, caption } : null
  }
  if (text.startsWith(CHAT_VID_PREFIX)) {
    const body = text.slice(CHAT_VID_PREFIX.length)
    const nl = body.indexOf('\n')
    const url = nl >= 0 ? body.slice(0, nl).trim() : body.trim()
    const caption = nl >= 0 ? body.slice(nl + 1).trim() : ''
    return url ? { kind: 'video', url, caption } : null
  }
  return null
}

/** Uploads a photo or video for Group Chat / Direct Message (WhatsApp-style). */
export async function uploadChatMedia(
  file: File,
  userId: string | null,
): Promise<{ url: string; kind: 'image' | 'video'; mode: 'storage' | 'local'; error?: string }> {
  const isImage = file.type.startsWith('image/')
  const isVideo = file.type.startsWith('video/')
  if (!isImage && !isVideo) {
    return { url: '', kind: 'image', mode: 'local', error: 'Please select a photo (PNG/JPG/WebP/GIF) or video (MP4/WebM/MOV).' }
  }
  const kind: 'image' | 'video' = isVideo ? 'video' : 'image'
  const limit = isVideo ? MAX_CHAT_VIDEO_BYTES : MAX_CHAT_IMAGE_BYTES
  if (file.size > limit) {
    return {
      url: '',
      kind,
      mode: 'local',
      error: isVideo ? 'Video must be smaller than 25 MB.' : 'Image must be smaller than 10 MB.',
    }
  }

  const sb = getSupabaseClient()
  if (sb && userId) {
    const ext = file.name.split('.').pop()?.replace(/[^a-z0-9]/gi, '').toLowerCase() || (isVideo ? 'mp4' : 'jpg')
    const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`
    const { error } = await sb.storage.from('chat-media').upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    })
    if (!error) {
      const { data } = sb.storage.from('chat-media').getPublicUrl(path)
      if (data?.publicUrl) {
        return { url: data.publicUrl, kind, mode: 'storage' }
      }
    }
  }

  if (isVideo && file.size > 4 * 1024 * 1024) {
    return {
      url: '',
      kind,
      mode: 'local',
      error: 'Run supabase/chat-media.sql in Supabase to send videos larger than 4 MB.',
    }
  }
  const dataUrl = await fileToDataUrl(file)
  return { url: dataUrl, kind, mode: 'local' }
}
