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
