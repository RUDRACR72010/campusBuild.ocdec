import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { AccountResult } from '../signup-flow-web/useSignupFlow'
import { encodeChatMedia, encodeChatPoll, parseChatMedia, uploadCampusImage, uploadChatMedia, type ChatPollData } from '../lib/supabaseStorage'
import { dbRemoveConversationMember, dbSetConversationMemberAdmin, dbUpdateConversationAvatar } from '../lib/supabaseDb'
import { type ChatGroup, type ChatMember, type ChatMessage, type TeammateItem } from './data'
import {
  DoubleCheckIcon,
  InfoIcon,
  LinkIcon,
  PlusIcon,
  ReplyIcon,
  SearchIcon,
  SendIcon,
  SmileIcon,
  TrashIcon,
  UserPlusIcon,
  XIcon,
} from './icons'

const EMOJIS = ['🚀', '🔥', '👍', '❤️', '😂', '✅', '💻', '🎯', '👏', '🤝', '⚡', '🎉', '💡', '🙌']
const QUICK_REACTIONS = ['👍', '❤️', '😂', '🚀']

const NAME_COLORS = ['#2563EB', '#059669', '#D97706', '#7C3AED', '#DC2626', '#0284C7']
const colorFor = (name: string) => {
  let sum = 0
  for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i)
  return NAME_COLORS[sum % NAME_COLORS.length]!
}

const nowTime = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

type ChatFilter = 'all' | 'unread' | 'groups' | 'direct'

interface GroupChatProps {
  user: AccountResult
  userId?: string | null
  contacts: TeammateItem[]
  groups: ChatGroup[]
  activeGroupId: string
  focusChatTick?: number
  onSelectGroup: (id: string) => void
  onSendMessage: (groupId: string, msg: ChatMessage) => void
  onUpdateGroup: (groupId: string, updater: (g: ChatGroup) => ChatGroup) => void
  onCreateGroup: (group: ChatGroup) => void
  onAddContact: (contact: TeammateItem) => void
  onPersistMessagePatch?: (msgId: string, patch: { reactions?: Record<string, string[]>; deleted?: boolean; text?: string }) => void
  onNotify: (msg: string) => void
}

export function GroupChat({
  user,
  userId = null,
  contacts,
  groups,
  activeGroupId,
  focusChatTick = 0,
  onSelectGroup,
  onSendMessage,
  onUpdateGroup,
  onCreateGroup,
  onAddContact,
  onPersistMessagePatch,
  onNotify,
}: GroupChatProps) {
  const [filter, setFilter] = useState('')
  const [chatTab, setChatTab] = useState<ChatFilter>('all')
  const [mobileView, setMobileView] = useState<'list' | 'chat'>('list')
  useEffect(() => {
    if (focusChatTick > 0) setMobileView('chat')
  }, [focusChatTick])
  const [draft, setDraft] = useState('')
  const [showEmoji, setShowEmoji] = useState(false)
  const [showInfo, setShowInfo] = useState(false)
  const [showMsgSearch, setShowMsgSearch] = useState(false)
  const [msgQuery, setMsgQuery] = useState('')
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null)
  const [typingGroupId] = useState<string | null>(null)
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const [lightboxMedia, setLightboxMedia] = useState<{ kind: 'image' | 'video'; url: string; title?: string } | null>(null)

  // Modals
  const [showNewGroup, setShowNewGroup] = useState(false)
  const [showAddPeople, setShowAddPeople] = useState(false)
  const [showAddMember, setShowAddMember] = useState(false)

  // New group state
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [newGroupAvatar, setNewGroupAvatar] = useState('')
  const [uploadingGroupAvatar, setUploadingGroupAvatar] = useState(false)
  const [pickedIds, setPickedIds] = useState<string[]>([])

  // Add person form state
  const [personName, setPersonName] = useState('')
  const [personCollege, setPersonCollege] = useState('')
  const [personSkill, setPersonSkill] = useState('Frontend')

  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const activeGroup = groups.find((g) => g.id === activeGroupId) ?? groups[0]

  // WhatsApp-style extras: Pin, Mute, Star, Voice Notes & Polls
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('cb_pinned_chats_v1') || '[]') as string[] } catch { return [] }
  })
  const [mutedIds, setMutedIds] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('cb_muted_chats_v1') || '[]') as string[] } catch { return [] }
  })
  const [starredIds, setStarredIds] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('cb_starred_msgs_v1') || '[]') as string[] } catch { return [] }
  })
  const [isRecording, setIsRecording] = useState(false)
  const [recordSecs, setRecordSecs] = useState(0)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number | null>(null)

  const [showPollModal, setShowPollModal] = useState(false)
  const [pollQuestion, setPollQuestion] = useState('')
  const [pollOptions, setPollOptions] = useState<string[]>(['', ''])
  const [forwardingMsg, setForwardingMsg] = useState<ChatMessage | null>(null)
  const [showAttachMenu, setShowAttachMenu] = useState(false)
  const [showContactShare, setShowContactShare] = useState(false)
  const [pendingMedia, setPendingMedia] = useState<{
    file: File
    previewUrl: string
    kind: 'image' | 'video' | 'audio' | 'file'
    caption: string
  } | null>(null)

  const docInputRef = useRef<HTMLInputElement>(null)
  const mediaInputRef = useRef<HTMLInputElement>(null)
  const camInputRef = useRef<HTMLInputElement>(null)
  const audioInputRef = useRef<HTMLInputElement>(null)

  const stageAttachment = (file: File | undefined) => {
    if (!file) return
    setShowAttachMenu(false)
    const isImage = file.type.startsWith('image/')
    const isVideo = file.type.startsWith('video/')
    const isAudio = file.type.startsWith('audio/')
    const kind: 'image' | 'video' | 'audio' | 'file' = isVideo ? 'video' : isAudio ? 'audio' : isImage ? 'image' : 'file'
    const previewUrl = isImage || isVideo || isAudio ? URL.createObjectURL(file) : ''
    setPendingMedia({ file, previewUrl, kind, caption: draft.trim() })
  }

  const cancelPendingMedia = () => {
    if (pendingMedia?.previewUrl) URL.revokeObjectURL(pendingMedia.previewUrl)
    setPendingMedia(null)
  }

  const confirmSendPendingMedia = async () => {
    if (!pendingMedia || !activeGroup) return
    const item = pendingMedia
    setPendingMedia(null)
    setUploadingMedia(true)
    const { url, kind, fileName, sizeLabel, error } = await uploadChatMedia(item.file, userId)
    setUploadingMedia(false)
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl)
    if (error || !url) {
      onNotify(error || 'Could not upload attachment.')
      return
    }
    send(encodeChatMedia(kind, url, item.caption, { fileName, sizeLabel }))
    setDraft('')
  }

  const shareContact = (person: TeammateItem) => {
    const info = `👤 ${person.name} (@${person.handle})\n${person.college}${person.skills[0] ? ` · ${person.skills[0]}` : ''}`
    send(info)
    setShowContactShare(false)
  }

  const renderTextWithLinks = (text: string, isMe?: boolean) => {
    const urlRegex = /(https?:\/\/[^\s]+)/gi
    const parts = text.split(urlRegex)
    const matchedUrls = text.match(urlRegex) ?? []
    const firstUrl = matchedUrls[0]
    let domain = ''
    if (firstUrl) {
      try {
        domain = new URL(firstUrl).hostname.replace(/^www\./, '')
      } catch {
        domain = ''
      }
    }
    return (
      <div className="space-y-1.5">
        <span className="whitespace-pre-wrap">
          {parts.map((part, i) =>
            /^https?:\/\//i.test(part) ? (
              <a
                key={i}
                href={part}
                target="_blank"
                rel="noopener noreferrer"
                className={`underline font-medium break-all ${isMe ? 'text-[#0284c7]' : 'text-[#2563EB]'}`}
              >
                {part}
              </a>
            ) : (
              part
            ),
          )}
        </span>
        {firstUrl && domain && (
          <a
            href={firstUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
              isMe
                ? 'border-emerald-700/15 bg-white/65 hover:bg-white'
                : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
            }`}
          >
            <span className="grid size-8 place-items-center rounded-lg bg-blue-100 text-[15px] shrink-0">
              🔗
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12px] font-bold text-slate-900">{domain}</div>
              <div className="truncate text-[11px] text-slate-500">{firstUrl}</div>
            </div>
          </a>
        )}
      </div>
    )
  }

  const forwardMessageTo = (targetGroupId: string) => {
    if (!forwardingMsg) return
    const target = groups.find((g) => g.id === targetGroupId)
    const fwd: ChatMessage = {
      id: `fwd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderName: user.name,
      senderCollege: user.college || 'Student',
      senderAvatar: user.photo,
      text: forwardingMsg.text,
      time: nowTime(),
      isMe: true,
      read: true,
    }
    onSendMessage(targetGroupId, fwd)
    setForwardingMsg(null)
    onNotify(`Forwarded to ${target?.name || 'chat'} ↪`)
  }

  const togglePinChat = (id: string) => {
    setPinnedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev]
      try { localStorage.setItem('cb_pinned_chats_v1', JSON.stringify(next)) } catch { /* ignore */ }
      onNotify(next.includes(id) ? 'Chat pinned 📌' : 'Chat unpinned')
      return next
    })
  }

  const toggleMuteChat = (id: string) => {
    setMutedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      try { localStorage.setItem('cb_muted_chats_v1', JSON.stringify(next)) } catch { /* ignore */ }
      onNotify(next.includes(id) ? 'Chat muted 🔇' : 'Chat unmuted 🔔')
      return next
    })
  }

  const toggleStarMsg = (id: string) => {
    setStarredIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      try { localStorage.setItem('cb_starred_msgs_v1', JSON.stringify(next)) } catch { /* ignore */ }
      onNotify(next.includes(id) ? 'Message starred ⭐' : 'Star removed')
      return next
    })
  }

  const copyMessageText = (text: string) => {
    const media = parseChatMedia(text)
    const toCopy = media ? (media.kind === 'poll' ? media.poll.question : media.kind === 'file' ? media.url : media.url) : text
    void navigator.clipboard?.writeText(toCopy).then(() => onNotify('Copied to clipboard!'))
  }

  const startVoiceRecord = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      onNotify('Voice recording is not supported in this browser.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const rec = new MediaRecorder(stream)
      chunksRef.current = []
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data)
      }
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
      }
      rec.start()
      recorderRef.current = rec
      setIsRecording(true)
      setRecordSecs(0)
      timerRef.current = window.setInterval(() => setRecordSecs((s) => s + 1), 1000)
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      onNotify(
        msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('notallowed')
          ? 'Microphone blocked. Allow mic permission in browser settings & retry.'
          : `Could not start microphone: ${msg || 'permission denied'}`,
      )
    }
  }

  const cancelVoiceRecord = () => {
    if (timerRef.current) window.clearInterval(timerRef.current)
    timerRef.current = null
    recorderRef.current?.stop()
    recorderRef.current = null
    chunksRef.current = []
    setIsRecording(false)
    setRecordSecs(0)
  }

  const sendVoiceRecord = () => {
    const rec = recorderRef.current
    if (!rec) return
    if (timerRef.current) window.clearInterval(timerRef.current)
    timerRef.current = null
    rec.onstop = async () => {
      rec.stream.getTracks().forEach((t) => t.stop())
      const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' })
      chunksRef.current = []
      setIsRecording(false)
      setRecordSecs(0)
      if (blob.size < 200) return
      const file = new File([blob], `voice-${Date.now()}.webm`, { type: blob.type || 'audio/webm' })
      setUploadingMedia(true)
      const { url, error } = await uploadChatMedia(file, userId)
      setUploadingMedia(false)
      if (error || !url) {
        onNotify(error || 'Could not upload voice message')
        return
      }
      send(encodeChatMedia('audio', url))
    }
    rec.stop()
    recorderRef.current = null
  }

  const createPoll = () => {
    const q = pollQuestion.trim()
    const opts = pollOptions.map((o) => o.trim()).filter(Boolean)
    if (!q || opts.length < 2) {
      onNotify('Enter a question and at least 2 options.')
      return
    }
    const poll: ChatPollData = {
      question: q,
      options: opts.map((text) => ({ text, votes: [] })),
    }
    send(encodeChatPoll(poll))
    setPollQuestion('')
    setPollOptions(['', ''])
    setShowPollModal(false)
  }

  const voteOnPoll = (msgId: string, optionIdx: number) => {
    if (!activeGroup) return
    const targetMsg = activeGroup.messages.find((m) => m.id === msgId)
    if (!targetMsg) return
    const parsed = parseChatMedia(targetMsg.text)
    if (!parsed || parsed.kind !== 'poll') return
    const me = user.name
    const nextPoll: ChatPollData = {
      question: parsed.poll.question,
      options: parsed.poll.options.map((opt, idx) => {
        const has = opt.votes.includes(me)
        if (idx === optionIdx) {
          return { ...opt, votes: has ? opt.votes.filter((v) => v !== me) : [...opt.votes, me] }
        }
        return opt
      }),
    }
    const nextText = encodeChatPoll(nextPoll)
    onUpdateGroup(activeGroup.id, (g) => ({
      ...g,
      messages: g.messages.map((m) => (m.id === msgId ? { ...m, text: nextText } : m)),
    }))
    onPersistMessagePatch?.(msgId, { text: nextText })
  }

  const clearActiveChat = () => {
    if (!activeGroup) return
    if (!window.confirm(`Clear all messages in "${activeGroup.name}" on your screen?`)) return
    onUpdateGroup(activeGroup.id, (g) => ({ ...g, messages: [] }))
    onNotify('Chat cleared')
  }

  // Close floating popups (Emoji / Attach Menu) on any outside click or Escape key
  useEffect(() => {
    if (!showEmoji && !showAttachMenu) return
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null
      if (!target?.closest('[data-chat-popup]')) {
        setShowEmoji(false)
        setShowAttachMenu(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowEmoji(false)
        setShowAttachMenu(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [showEmoji, showAttachMenu])

  // Close open modals on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (lightboxMedia) setLightboxMedia(null)
      if (pendingMedia) cancelPendingMedia()
      if (forwardingMsg) setForwardingMsg(null)
      if (showPollModal) setShowPollModal(false)
      if (showContactShare) setShowContactShare(false)
      if (showNewGroup) setShowNewGroup(false)
      if (showAddPeople) setShowAddPeople(false)
      if (showAddMember) setShowAddMember(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [lightboxMedia, pendingMedia, forwardingMsg, showPollModal, showContactShare, showNewGroup, showAddPeople, showAddMember])

  const filteredGroups = useMemo(() => {
    const q = filter.trim().toLowerCase()
    const list = groups.filter((g) => {
      if (chatTab === 'unread' && g.unread === 0) return false
      if (chatTab === 'groups' && g.isDirect) return false
      if (chatTab === 'direct' && !g.isDirect) return false
      if (!q) return true
      return (
        g.name.toLowerCase().includes(q) ||
        g.messages.some((m) => m.text.toLowerCase().includes(q)) ||
        g.members.some((m) => m.name.toLowerCase().includes(q))
      )
    })
    return [...list].sort((a, b) => {
      const pa = pinnedIds.includes(a.id) ? 1 : 0
      const pb = pinnedIds.includes(b.id) ? 1 : 0
      return pb - pa
    })
  }, [groups, filter, chatTab, pinnedIds])

  const visibleMessages = useMemo(() => {
    if (!activeGroup) return []
    const q = msgQuery.trim().toLowerCase()
    if (!q) return activeGroup.messages
    return activeGroup.messages.filter((m) => !m.deleted && m.text.toLowerCase().includes(q))
  }, [activeGroup, msgQuery])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeGroup?.id, activeGroup?.messages.length, typingGroupId])

  const send = (customText?: string) => {
    const text = (customText ?? draft).trim()
    if (!text || !activeGroup) return
    const targetId = activeGroup.id
    const myMsg: ChatMessage = {
      id: `me-${Date.now()}`,
      senderName: user.name,
      senderCollege: user.college || 'Student',
      senderAvatar: user.photo,
      text,
      time: nowTime(),
      isMe: true,
      read: true,
      replyTo: replyingTo
        ? { id: replyingTo.id, senderName: replyingTo.isMe ? 'You' : replyingTo.senderName, text: replyingTo.text }
        : undefined,
    }
    onSendMessage(targetId, myMsg)
    if (!customText) setDraft('')
    setShowEmoji(false)
    setReplyingTo(null)
  }

  const handleMediaPick = async (file: File | undefined) => {
    if (!file || !activeGroup) return
    setUploadingMedia(true)
    const { url, kind, fileName, sizeLabel, error } = await uploadChatMedia(file, userId)
    setUploadingMedia(false)
    if (error || !url) {
      onNotify(error || 'Could not upload attachment.')
      return
    }
    const caption = draft.trim()
    send(encodeChatMedia(kind, url, caption, { fileName, sizeLabel }))
    setDraft('')
  }

  const toggleReaction = (msgId: string, emoji: string) => {
    if (!activeGroup) return
    const targetMsg = activeGroup.messages.find((m) => m.id === msgId)
    if (!targetMsg) return
    const cur = targetMsg.reactions?.[emoji] ?? []
    const has = cur.includes(user.name)
    const nextList = has ? cur.filter((x) => x !== user.name) : [...cur, user.name]
    const nextReactions = { ...(targetMsg.reactions ?? {}) }
    if (nextList.length === 0) delete nextReactions[emoji]
    else nextReactions[emoji] = nextList

    onUpdateGroup(activeGroup.id, (g) => ({
      ...g,
      messages: g.messages.map((m) => (m.id === msgId ? { ...m, reactions: nextReactions } : m)),
    }))
    onPersistMessagePatch?.(msgId, { reactions: nextReactions })
  }

  const deleteMessage = (msgId: string) => {
    if (!activeGroup) return
    onUpdateGroup(activeGroup.id, (g) => ({
      ...g,
      messages: g.messages.map((m) =>
        m.id === msgId ? { ...m, deleted: true, text: 'This message was deleted', reactions: undefined } : m,
      ),
    }))
    onPersistMessagePatch?.(msgId, { deleted: true, text: 'This message was deleted', reactions: {} })
  }

  const handleGroupAvatarUpload = async (file: File | undefined, targetGroupId?: string) => {
    if (!file) return
    setUploadingGroupAvatar(true)
    const { url, error } = await uploadCampusImage('avatars', file, userId)
    setUploadingGroupAvatar(false)
    if (error || !url) {
      onNotify(error || 'Could not upload group photo')
      return
    }
    if (targetGroupId) {
      onUpdateGroup(targetGroupId, (g) => ({ ...g, avatar: url }))
      const ok = await dbUpdateConversationAvatar(targetGroupId, url)
      onNotify(ok ? 'Group photo saved!' : 'Run supabase/group-avatar-fix.sql so group DP persists permanently.')
    } else {
      setNewGroupAvatar(url)
    }
  }

  const toggleMemberAdmin = (member: ChatMember) => {
    if (!activeGroup || activeGroup.isDirect) return
    const nextAdmin = !member.isAdmin
    onUpdateGroup(activeGroup.id, (g) => ({
      ...g,
      members: g.members.map((m) =>
        (m.id && member.id ? m.id === member.id : m.name === member.name)
          ? { ...m, isAdmin: nextAdmin, role: nextAdmin ? 'Admin' : 'Member' }
          : m,
      ),
    }))
    if (member.id && /^[0-9a-f-]{36}$/i.test(member.id)) {
      void dbSetConversationMemberAdmin(activeGroup.id, member.id, nextAdmin)
    }
    onNotify(nextAdmin ? `${member.name} is now an Admin` : `${member.name} is no longer an Admin`)
  }

  const createGroup = () => {
    if (newName.trim().length < 2) {
      onNotify('Please enter a group name (at least 2 characters).')
      return
    }
    if (pickedIds.length === 0) {
      onNotify('Please select at least 1 member for the group.')
      return
    }
    const selected = contacts.filter((t) => pickedIds.includes(t.id))
    const newGroup: ChatGroup = {
      id: `grp-${Date.now()}`,
      name: newName.trim(),
      subtitle: `${selected.length + 1} members · Group chat`,
      description: newDesc.trim() || 'Student collaboration group.',
      avatar: newGroupAvatar,
      unread: 0,
      isDirect: false,
      members: [
        { id: userId ?? 'me', name: user.name, college: user.college || 'Your College', role: 'Admin', avatar: user.photo, online: true, isAdmin: true },
        ...selected.map((t) => ({ id: t.id, name: t.name, college: t.college, role: 'Member', avatar: t.avatar || null, online: true, isAdmin: false })),
      ],
      messages: [
        {
          id: `sys-${Date.now()}`,
          senderName: 'System',
          senderCollege: '',
          senderAvatar: null,
          text: `You created group "${newName.trim()}" with ${selected.length} member${selected.length > 1 ? 's' : ''}`,
          time: nowTime(),
          system: true,
        },
      ],
    }
    onCreateGroup(newGroup)
    onSelectGroup(newGroup.id)
    setMobileView('chat')
    setNewName('')
    setNewDesc('')
    setNewGroupAvatar('')
    setPickedIds([])
    setShowNewGroup(false)
    onNotify(`Group "${newGroup.name}" created!`)
  }

  const startDirectChat = (person: TeammateItem) => {
    const existing = groups.find((g) => g.isDirect && g.members.some((m) => m.name === person.name))
    if (existing) {
      onSelectGroup(existing.id)
      setMobileView('chat')
      setShowAddPeople(false)
      return
    }
    const dm: ChatGroup = {
      id: `dm-${person.id}-${Date.now()}`,
      name: person.name,
      subtitle: `${person.college} · ${person.skills[0] || 'Student'}`,
      avatar: person.avatar,
      unread: 0,
      isDirect: true,
      members: [
        { id: 'me', name: user.name, college: user.college || 'Your College', role: 'You', avatar: user.photo, online: true },
        { id: person.id, name: person.name, college: person.college, role: person.skills[0] || 'Builder', avatar: person.avatar, online: true },
      ],
      messages: [
        {
          id: `sys-${Date.now()}`,
          senderName: 'System',
          senderCollege: '',
          senderAvatar: null,
          text: `Direct chat started with ${person.name} (${person.college})`,
          time: nowTime(),
          system: true,
        },
      ],
    }
    onCreateGroup(dm)
    onSelectGroup(dm.id)
    setMobileView('chat')
    setShowAddPeople(false)
    onNotify(`Started chat with ${person.name}`)
  }

  const addNewPerson = () => {
    if (personName.trim().length < 2 || personCollege.trim().length < 2) return
    const handle = personName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '.')
    const newContact: TeammateItem = {
      id: `c-${Date.now()}`,
      name: personName.trim(),
      handle,
      college: personCollege.trim(),
      year: 'Student',
      avatar: '',
      skills: [personSkill],
      bio: `Student at ${personCollege.trim()} · ${personSkill}`,
      projects: 1,
      availability: 'Open to team up',
    }
    onAddContact(newContact)
    setPersonName('')
    setPersonCollege('')
    onNotify(`${newContact.name} added to your contacts`)
  }

  const addMemberToActiveGroup = (person: TeammateItem) => {
    if (!activeGroup) return
    if (activeGroup.members.some((m) => m.name === person.name)) return
    const member: ChatMember = {
      id: person.id,
      name: person.name,
      college: person.college,
      role: person.skills[0] || 'Builder',
      avatar: person.avatar || null,
      online: true,
    }
    onUpdateGroup(activeGroup.id, (g) => {
      const nextMembers = [...g.members, member]
      return {
        ...g,
        members: nextMembers,
        subtitle: `${nextMembers.length} members · Cross-college`,
        messages: [
          ...g.messages,
          {
            id: `sys-${Date.now()}`,
            senderName: 'System',
            senderCollege: '',
            senderAvatar: null,
            text: `You added ${person.name} (${person.college}) to the group`,
            time: nowTime(),
            system: true,
          },
        ],
      }
    })
    onNotify(`Added ${person.name} to ${activeGroup.name}`)
  }

  const removeMemberFromActiveGroup = (name: string) => {
    if (!activeGroup) return
    onUpdateGroup(activeGroup.id, (g) => {
      const nextMembers = g.members.filter((m) => m.name !== name)
      return {
        ...g,
        members: nextMembers,
        subtitle: `${nextMembers.length} members · Cross-college`,
        messages: [
          ...g.messages,
          {
            id: `sys-${Date.now()}`,
            senderName: 'System',
            senderCollege: '',
            senderAvatar: null,
            text: `You removed ${name} from the group`,
            time: nowTime(),
            system: true,
          },
        ],
      }
    })
  }

  const candidatesForGroup = useMemo(() => {
    if (!activeGroup) return contacts
    return contacts.filter((c) => !activeGroup.members.some((m) => m.name === c.name))
  }, [contacts, activeGroup])

  return (
    <div className="cb-chat-shell" data-mobile-view={mobileView}>
      {/* Left: Chat list */}
      <div className="cb-chat-list">
        <div className="p-3.5 border-b" style={{ borderColor: 'var(--cb-line)' }}>
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="su-display text-[15.5px] font-bold">Chats</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-semibold cursor-pointer border"
                style={{ borderColor: 'var(--cb-line-2)', color: 'var(--cb-ink)' }}
                onClick={() => setShowAddPeople(true)}
                title="Add people / New direct chat"
              >
                <UserPlusIcon size={13} /> Add
              </button>
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-semibold cursor-pointer"
                style={{ background: 'rgba(37,99,235,0.1)', color: '#1D4ED8' }}
                onClick={() => setShowNewGroup(true)}
                title="Create new group"
              >
                <PlusIcon size={13} /> Group
              </button>
            </div>
          </div>

          <label className="cb-search" style={{ width: '100%', height: 35 }}>
            <SearchIcon size={14} />
            <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search chats…" />
          </label>

          <div className="cb-chat-tabs mt-2.5 flex items-center gap-1 overflow-x-auto pb-0.5">
            {([
              ['all', `All (${groups.length})`],
              ['direct', `Personal (${groups.filter((g) => g.isDirect).length})`],
              ['groups', `Groups (${groups.filter((g) => !g.isDirect).length})`],
              ['unread', 'Unread'],
            ] as [ChatFilter, string][]).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className="cb-chat-filter"
                data-on={chatTab === id ? '' : undefined}
                onClick={() => setChatTab(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredGroups.map((g) => {
            const active = activeGroup?.id === g.id
            const last = g.messages[g.messages.length - 1]
            return (
              <button
                key={g.id}
                type="button"
                className="cb-chat-item"
                data-active={active ? '' : undefined}
                onClick={() => {
                  onSelectGroup(g.id)
                  setMobileView('chat')
                  setReplyingTo(null)
                }}
              >
                {g.avatar ? (
                  <img
                    src={g.avatar}
                    alt={g.name}
                    title={`View ${g.name}'s photo`}
                    className="size-11 rounded-full object-cover shrink-0 cursor-zoom-in hover:brightness-95 transition"
                    onClick={(e) => {
                      e.stopPropagation()
                      setLightboxMedia({ kind: 'image', url: g.avatar, title: g.name })
                    }}
                  />
                ) : (
                  <span className="grid size-11 rounded-full place-items-center bg-blue-600 text-sm font-bold text-white shrink-0">
                    {g.name[0]?.toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 flex-1 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[13.5px] font-semibold flex items-center gap-1" style={{ color: 'var(--cb-ink)' }}>
                      {pinnedIds.includes(g.id) && <span className="text-[11px]" title="Pinned">📌</span>}
                      <span className="truncate">{g.name}</span>
                      {mutedIds.includes(g.id) && <span className="text-[10.5px] opacity-70" title="Muted">🔇</span>}
                    </span>
                    <span className="text-[11px] shrink-0" style={{ color: g.unread ? 'var(--cb-accent)' : 'var(--cb-ink-3)' }}>
                      {last?.time ?? ''}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="truncate text-[12px]" style={{ color: 'var(--cb-ink-2)' }}>
                      {last
                        ? last.system
                          ? last.text
                          : (() => {
                              const lm = parseChatMedia(last.text)
                              const body = lm
                                ? lm.kind === 'image'
                                  ? '📷 Photo'
                                  : lm.kind === 'video'
                                    ? '🎥 Video'
                                    : lm.kind === 'audio'
                                      ? '🎤 Voice message'
                                      : lm.kind === 'poll'
                                        ? `📊 ${lm.poll.question}`
                                        : `📄 ${lm.fileName}`
                                : last.text
                              return `${last.isMe ? 'You: ' : g.isDirect ? '' : `${last.senderName.split(' ')[0]}: `}${body}`
                            })()
                        : 'No messages yet'}
                    </span>
                    {g.unread > 0 && (
                      <span
                        className="grid min-w-[19px] h-[19px] px-1 place-items-center rounded-full text-[10.5px] font-bold text-white shrink-0"
                        style={{ background: 'var(--cb-accent)' }}
                      >
                        {g.unread}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            )
          })}
          {filteredGroups.length === 0 && (
            <div className="p-6 text-center text-[12.5px]" style={{ color: 'var(--cb-ink-3)' }}>
              No chats found. Click <b>+ Add</b> or <b>+ Group</b> above to start one.
            </div>
          )}
        </div>
      </div>

      {/* Middle: Active conversation */}
      {activeGroup && (
        <div className="cb-chat-main">
          <div className="cb-chat-header">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                className="cb-chat-back hover:bg-slate-100"
                onClick={() => setMobileView('list')}
                aria-label="Back to chats"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 18l-6-6 6-6" />
                </svg>
              </button>
              <div className="flex items-center gap-2.5 min-w-0 cursor-pointer" onClick={() => setShowInfo(true)}>
              {activeGroup.avatar ? (
                <img
                  src={activeGroup.avatar}
                  alt={activeGroup.name}
                  title={`View ${activeGroup.name}'s photo`}
                  className="size-10 rounded-full object-cover shrink-0 cursor-zoom-in hover:brightness-95 transition"
                  onClick={(e) => {
                    e.stopPropagation()
                    setLightboxMedia({ kind: 'image', url: activeGroup.avatar, title: activeGroup.name })
                  }}
                />
              ) : (
                <span className="grid size-10 rounded-full place-items-center bg-blue-600 text-sm font-bold text-white shrink-0">
                  {activeGroup.name[0]?.toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <div className="su-display truncate text-[15px] font-bold">{activeGroup.name}</div>
                <div className="truncate text-[12px]" style={{ color: 'var(--cb-ink-3)' }}>
                  {activeGroup.isDirect
                    ? activeGroup.subtitle
                    : activeGroup.members.map((m) => m.name.split(' ')[0]).join(', ')}
                </div>
              </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {showMsgSearch && (
                <input
                  className="cb-input"
                  style={{ height: 32, width: 170, fontSize: 12.5, padding: '0 10px' }}
                  placeholder="Find in chat…"
                  value={msgQuery}
                  onChange={(e) => setMsgQuery(e.target.value)}
                  autoFocus
                />
              )}
              <button
                type="button"
                className="cb-btn-ghost"
                style={{ height: 34, width: 34, padding: 0 }}
                onClick={() => {
                  setShowMsgSearch((s) => !s)
                  setMsgQuery('')
                }}
                title="Search messages"
              >
                <SearchIcon size={15} />
              </button>
              {!activeGroup.isDirect && (
                <button
                  type="button"
                  className="cb-btn-ghost"
                  style={{ height: 34, padding: '0 10px' }}
                  onClick={() => setShowAddMember(true)}
                  title="Add member to group"
                >
                  <UserPlusIcon size={15} />
                  <span className="cb-hide-mobile text-[12px]">Add member</span>
                </button>
              )}
              <button
                type="button"
                className="cb-btn-ghost"
                style={{ height: 34, padding: '0 10px' }}
                onClick={() => setShowInfo((s) => !s)}
                aria-label={activeGroup.isDirect ? 'Chat info' : 'Group info'}
                title={activeGroup.isDirect ? 'Chat info' : 'Group info'}
              >
                <InfoIcon size={15} />
              </button>
            </div>
          </div>

          <div className="cb-chat-messages">
            {visibleMessages.map((m, msgIdx) => {
              const dateLabelFor = (iso?: string) => {
                if (!iso) return 'Today'
                const d = new Date(iso)
                if (Number.isNaN(d.getTime())) return 'Today'
                const now = new Date()
                const todayKey = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
                const msgKey = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
                const diffDays = Math.round((todayKey - msgKey) / 86400000)
                if (diffDays === 0) return 'Today'
                if (diffDays === 1) return 'Yesterday'
                return d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })
              }
              const curDay = dateLabelFor(m.createdAt)
              const prevDay = msgIdx > 0 ? dateLabelFor(visibleMessages[msgIdx - 1]?.createdAt) : ''
              const showDateDivider = msgIdx === 0 || curDay !== prevDay
              const datePill = showDateDivider ? (
                <div className="flex justify-center my-2.5">
                  <span className="cb-sys-pill">{curDay}</span>
                </div>
              ) : null
              if (m.system) {
                return (
                  <div key={m.id}>
                    {datePill}
                    <div className="flex justify-center my-2.5">
                      <span className="cb-sys-pill">{m.text}</span>
                    </div>
                  </div>
                )
              }
              return (
                <div key={m.id}>
                  {datePill}
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16 }}
                    className={`cb-msg-row ${m.isMe ? 'cb-msg-row--me flex justify-end' : 'cb-msg-row--them flex justify-start'} mb-3`}
                  >
                  <div className={`relative flex flex-col max-w-[78%] sm:max-w-[70%] ${m.isMe ? 'items-end' : 'items-start'}`}>
                    {!m.deleted && (
                      <div className="cb-msg-actions">
                        {QUICK_REACTIONS.map((em) => (
                          <button
                            key={em}
                            type="button"
                            className="cb-msg-act-btn"
                            onClick={() => toggleReaction(m.id, em)}
                            title={`React ${em}`}
                          >
                            {em}
                          </button>
                        ))}
                        <button
                          type="button"
                          className="cb-msg-act-btn"
                          onClick={() => toggleStarMsg(m.id)}
                          title={starredIds.includes(m.id) ? 'Unstar' : 'Star'}
                        >
                          {starredIds.includes(m.id) ? '★' : '☆'}
                        </button>
                        <button
                          type="button"
                          className="cb-msg-act-btn"
                          onClick={() => setForwardingMsg(m)}
                          title="Forward"
                        >
                          ↪
                        </button>
                        <button
                          type="button"
                          className="cb-msg-act-btn"
                          onClick={() => copyMessageText(m.text)}
                          title="Copy"
                        >
                          📋
                        </button>
                        <button
                          type="button"
                          className="cb-msg-act-btn"
                          onClick={() => {
                            setReplyingTo(m)
                            inputRef.current?.focus()
                          }}
                          title="Reply"
                        >
                          <ReplyIcon size={13} />
                        </button>
                        {m.isMe && (
                          <button
                            type="button"
                            className="cb-msg-act-btn"
                            onClick={() => deleteMessage(m.id)}
                            title="Delete"
                          >
                            <TrashIcon size={13} />
                          </button>
                        )}
                      </div>
                    )}

                    <div className={`cb-bubble ${m.isMe ? 'cb-bubble--me' : 'cb-bubble--them'}`}>
                      {!m.isMe && !activeGroup.isDirect && (
                        <div className="mb-0.5 flex items-center gap-1.5 text-[11.5px] font-semibold">
                          <span style={{ color: colorFor(m.senderName) }}>{m.senderName}</span>
                          <span style={{ color: 'var(--cb-ink-3)', fontWeight: 500 }}>· {m.senderCollege}</span>
                        </div>
                      )}
                      {m.replyTo && !m.deleted && (
                        <div className="cb-reply-quote">
                          <div className="font-semibold opacity-90">{m.replyTo.senderName}</div>
                          <div className="truncate opacity-75">
                            {(() => {
                              const rm = parseChatMedia(m.replyTo.text)
                              if (!rm) return m.replyTo.text
                              if (rm.kind === 'video') return '🎥 Video'
                              if (rm.kind === 'image') return '📷 Photo'
                              if (rm.kind === 'audio') return '🎤 Voice message'
                              if (rm.kind === 'poll') return `📊 ${rm.poll.question}`
                              return `📄 ${rm.fileName}`
                            })()}
                          </div>
                        </div>
                      )}
                      {(() => {
                        const media = !m.deleted ? parseChatMedia(m.text) : null
                        if (!media) {
                          return (
                            <div className="flex flex-wrap items-end justify-end gap-x-2.5 gap-y-0.5">
                              <span
                                className={`text-[15.5px] leading-[1.48] ${m.deleted ? 'italic opacity-65' : ''}`}
                              >
                                {m.deleted ? m.text : renderTextWithLinks(m.text, m.isMe)}
                              </span>
                              <span
                                className={`inline-flex items-center gap-0.5 text-[11px] leading-none whitespace-nowrap shrink-0 pb-[2px] ${m.isMe ? 'text-[#4fae4e]' : 'text-slate-400'}`}
                              >
                                {starredIds.includes(m.id) && <span className="text-amber-500">★</span>}
                                <span>{m.time}</span>
                                {m.isMe && !m.deleted && <DoubleCheckIcon size={13} color={m.read ? '#4fae4e' : '#86c586'} />}
                              </span>
                            </div>
                          )
                        }
                        return (
                          <div className="space-y-1.5">
                            {media.kind === 'image' ? (
                              <img
                                src={media.url}
                                alt={media.caption || 'Shared photo'}
                                className="max-h-[260px] max-w-[240px] sm:max-w-[280px] rounded-xl object-cover cursor-pointer hover:opacity-95 transition"
                                onClick={() => setLightboxMedia({ kind: 'image', url: media.url })}
                              />
                            ) : media.kind === 'video' ? (
                              <video
                                src={media.url}
                                controls
                                playsInline
                                className="max-h-[260px] max-w-[240px] sm:max-w-[280px] rounded-xl bg-black"
                              />
                            ) : media.kind === 'audio' ? (
                              <div className="min-w-[210px] py-1">
                                <audio src={media.url} controls className="w-full h-9" />
                              </div>
                            ) : media.kind === 'poll' ? (
                              <div className="min-w-[220px] max-w-[300px] space-y-2 py-0.5">
                                <div className="text-[14px] font-bold leading-snug">
                                  📊 {media.poll.question}
                                </div>
                                {(() => {
                                  const totalVotes = media.poll.options.reduce((acc, o) => acc + o.votes.length, 0)
                                  return media.poll.options.map((opt, idx) => {
                                    const pct = totalVotes > 0 ? Math.round((opt.votes.length / totalVotes) * 100) : 0
                                    const voted = opt.votes.includes(user.name)
                                    return (
                                      <button
                                        key={`${idx}-${opt.text}`}
                                        type="button"
                                        onClick={() => voteOnPoll(m.id, idx)}
                                        className="relative w-full overflow-hidden rounded-xl border border-black/10 bg-white/70 px-3 py-2 text-left text-[12.5px] font-semibold cursor-pointer hover:bg-white transition"
                                      >
                                        <span
                                          className="absolute inset-y-0 left-0 transition-all duration-300"
                                          style={{
                                            width: `${pct}%`,
                                            background: voted ? 'rgba(37,99,235,0.22)' : 'rgba(15,23,42,0.08)',
                                          }}
                                        />
                                        <span className="relative z-10 flex items-center justify-between gap-2">
                                          <span className="truncate">{voted ? '✓ ' : ''}{opt.text}</span>
                                          <span className="text-[11px] font-bold opacity-75 shrink-0">{pct}%</span>
                                        </span>
                                      </button>
                                    )
                                  })
                                })()}
                              </div>
                            ) : (
                              <a
                                href={media.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                download={media.fileName}
                                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 min-w-[200px] max-w-[280px] transition ${
                                  m.isMe
                                    ? 'bg-white/15 text-white hover:bg-white/25'
                                    : 'bg-slate-100 text-slate-900 hover:bg-slate-200'
                                }`}
                              >
                                <span className="grid size-9 place-items-center rounded-lg bg-white/20 text-[18px] shrink-0">
                                  📄
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-[13.5px] font-semibold">{media.fileName}</div>
                                  <div className={`text-[11px] ${m.isMe ? 'text-emerald-800' : 'text-slate-500'}`}>
                                    {media.sizeLabel ? `${media.sizeLabel} · ` : ''}Open / Download
                                  </div>
                                </div>
                              </a>
                            )}
                            <div className="flex flex-wrap items-end justify-end gap-x-2.5 gap-y-0.5">
                              {media.kind !== 'poll' && media.caption && (
                                <span className="flex-1 text-[15.5px] leading-[1.48] whitespace-pre-wrap">
                                  {media.caption}
                                </span>
                              )}
                              <span
                                className={`inline-flex items-center gap-0.5 text-[11px] leading-none whitespace-nowrap shrink-0 pb-[2px] ${m.isMe ? 'text-[#4fae4e]' : 'text-slate-400'}`}
                              >
                                {starredIds.includes(m.id) && <span className="text-amber-500">★</span>}
                                <span>{m.time}</span>
                                {m.isMe && !m.deleted && <DoubleCheckIcon size={13} color={m.read ? '#4fae4e' : '#86c586'} />}
                              </span>
                            </div>
                          </div>
                        )
                      })()}
                    </div>

                    {m.reactions && Object.keys(m.reactions).length > 0 && (
                      <div className={`cb-reactions ${m.isMe ? 'justify-end' : 'justify-start'}`}>
                        {Object.entries(m.reactions).map(([em, users]) => (
                          <button
                            key={em}
                            type="button"
                            className="cb-reaction-pill"
                            onClick={() => toggleReaction(m.id, em)}
                          >
                            <span>{em}</span>
                            <span>{users.length}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  </motion.div>
                </div>
              )
            })}

            {typingGroupId === activeGroup.id && (
              <div className="flex justify-start mb-2">
                <div className="cb-bubble cb-bubble--them py-2 px-3.5 text-[12px]" style={{ color: 'var(--cb-ink-3)' }}>
                  {activeGroup.members.find((m) => m.name !== user.name)?.name.split(' ')[0]} is typing…
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Reply preview bar */}
          <AnimatePresence>
            {replyingTo && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="cb-reply-bar"
              >
                <div className="min-w-0 flex-1 border-l-[3px] border-[#2563EB] pl-2.5">
                  <div className="text-[11.5px] font-semibold text-[#2563EB]">
                    Replying to {replyingTo.isMe ? 'yourself' : replyingTo.senderName}
                  </div>
                  <div className="truncate text-[12.5px]" style={{ color: 'var(--cb-ink-2)' }}>
                    {replyingTo.text}
                  </div>
                </div>
                <button type="button" className="cursor-pointer text-slate-400 hover:text-slate-700" onClick={() => setReplyingTo(null)}>
                  <XIcon size={16} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="relative cb-chat-inputbar" data-chat-popup>
            {/* Hidden file inputs triggered by WhatsApp Attach Menu */}
            <input ref={docInputRef} type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv,.zip" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; stageAttachment(f) }} />
            <input ref={mediaInputRef} type="file" accept="image/*,video/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; stageAttachment(f) }} />
            <input ref={camInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; stageAttachment(f) }} />
            <input ref={audioInputRef} type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; stageAttachment(f) }} />

            <AnimatePresence>
              {showEmoji && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  className="absolute bottom-[68px] left-4 flex flex-wrap gap-1.5 w-[262px] p-2.5 rounded-2xl bg-white border shadow-xl z-20"
                  style={{ borderColor: 'var(--cb-line)' }}
                >
                  {EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      className="grid size-8 place-items-center rounded-lg text-[18px] hover:bg-slate-100 cursor-pointer"
                      onClick={() => setDraft((d) => d + em)}
                    >
                      {em}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            {/* WhatsApp-style Attach Menu */}
            <AnimatePresence>
              {showAttachMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.95 }}
                  transition={{ duration: 0.14 }}
                  className="absolute bottom-[64px] left-12 w-[176px] rounded-2xl border p-1.5 text-slate-900 shadow-xl z-30"
                  style={{
                    background: 'rgba(255, 255, 255, 0.58)',
                    backdropFilter: 'blur(20px)',
                    WebkitBackdropFilter: 'blur(20px)',
                    borderColor: 'rgba(255, 255, 255, 0.65)',
                  }}
                >
                  {[
                    { label: 'Document', icon: '📄', bg: '#7c3aed', onClick: () => docInputRef.current?.click() },
                    { label: 'Media', icon: '🖼️', bg: '#2563eb', onClick: () => mediaInputRef.current?.click() },
                    { label: 'Camera', icon: '📷', bg: '#e11d48', onClick: () => camInputRef.current?.click() },
                    { label: 'Audio', icon: '🎧', bg: '#ea580c', onClick: () => audioInputRef.current?.click() },
                    { label: 'Contact', icon: '👤', bg: '#0284c7', onClick: () => { setShowAttachMenu(false); setShowContactShare(true) } },
                    { label: 'Poll', icon: '📊', bg: '#d97706', onClick: () => { setShowAttachMenu(false); setShowPollModal(true) } },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.onClick}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-[13px] font-semibold text-slate-800 hover:bg-white/60 transition cursor-pointer"
                    >
                      <span
                        className="grid size-6 place-items-center rounded-lg text-[12px] text-white shadow-sm shrink-0"
                        style={{ background: item.bg }}
                      >
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="button"
              className="grid size-9 place-items-center rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer shrink-0"
              onClick={() => {
                setShowEmoji((e) => !e)
                setShowAttachMenu(false)
              }}
              title="Emoji picker"
            >
              <SmileIcon size={20} />
            </button>
            <button
              type="button"
              className="grid size-9 place-items-center rounded-full hover:bg-slate-100 text-slate-600 cursor-pointer shrink-0"
              onClick={() => {
                setShowAttachMenu((s) => !s)
                setShowEmoji(false)
              }}
              title="Attach document, photo, video, audio, contact, or poll"
            >
              <PlusIcon size={20} />
            </button>
            {uploadingMedia && (
              <span className="text-[11px] font-semibold text-[#2563EB] shrink-0">
                Uploading…
              </span>
            )}

            {isRecording ? (
              <div className="flex flex-1 items-center justify-between gap-3 rounded-full bg-red-50 border border-red-200 px-4 h-[42px]">
                <span className="flex items-center gap-2 text-[13px] font-semibold text-red-600">
                  <span className="size-2.5 rounded-full bg-red-500 animate-pulse" />
                  Recording {Math.floor(recordSecs / 60)}:{String(recordSecs % 60).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={cancelVoiceRecord}
                  className="text-[12px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <input
                ref={inputRef}
                className="cb-input"
                style={{ borderRadius: 999, height: 42, padding: '0 16px' }}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && send()}
                placeholder={`Message ${activeGroup.name}…`}
              />
            )}

            {isRecording ? (
              <button
                type="button"
                className="cb-btn-primary shrink-0"
                style={{ width: 42, height: 42, padding: 0, borderRadius: '50%', background: '#16a34a' }}
                onClick={sendVoiceRecord}
                aria-label="Send voice message"
              >
                <SendIcon size={17} />
              </button>
            ) : draft.trim() ? (
              <button
                type="button"
                className="cb-btn-primary shrink-0"
                style={{ width: 42, height: 42, padding: 0, borderRadius: '50%' }}
                onClick={() => send()}
                aria-label="Send message"
              >
                <SendIcon size={17} />
              </button>
            ) : (
              <button
                type="button"
                className="cb-btn-primary shrink-0 text-[17px]"
                style={{ width: 42, height: 42, padding: 0, borderRadius: '50%' }}
                onClick={() => void startVoiceRecord()}
                aria-label="Record voice message"
                title="Record voice message"
              >
                🎤
              </button>
            )}
          </div>
        </div>
      )}

      {/* Right drawer: Group Info & Member Management */}
      <AnimatePresence>
        {showInfo && activeGroup && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 276, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="cb-chat-info"
          >
            <div className="flex items-center justify-between p-4 border-b" style={{ borderColor: 'var(--cb-line)' }}>
              <span className="su-display text-[14.5px] font-bold">
                {activeGroup.isDirect ? 'Contact Info' : 'Group Info'}
              </span>
              <button type="button" className="cursor-pointer text-slate-400 hover:text-slate-700" onClick={() => setShowInfo(false)}>
                <XIcon size={16} />
              </button>
            </div>
            <div className="p-4 text-center border-b" style={{ borderColor: 'var(--cb-line)' }}>
              <div className="relative mx-auto w-fit">
                {activeGroup.avatar ? (
                  <img
                    src={activeGroup.avatar}
                    alt={activeGroup.name}
                    title={`View ${activeGroup.name}'s photo`}
                    className="mx-auto size-16 rounded-2xl object-cover shadow-sm cursor-zoom-in hover:brightness-95 transition"
                    onClick={() => setLightboxMedia({ kind: 'image', url: activeGroup.avatar, title: activeGroup.name })}
                  />
                ) : (
                  <span className="mx-auto grid size-16 rounded-2xl place-items-center bg-blue-600 text-xl font-bold text-white">
                    {activeGroup.name[0]?.toUpperCase()}
                  </span>
                )}
                {!activeGroup.isDirect && (
                  <label
                    className="absolute -bottom-1 -right-1 rounded-full bg-[#2563EB] px-2 py-0.5 text-[10px] font-bold text-white shadow cursor-pointer hover:bg-[#1D4ED8]"
                    title="Change group photo"
                  >
                    {uploadingGroupAvatar ? '…' : 'Edit'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingGroupAvatar}
                      onChange={(e) => void handleGroupAvatarUpload(e.target.files?.[0], activeGroup.id)}
                    />
                  </label>
                )}
              </div>
              <div className="su-display mt-2.5 text-[15.5px] font-bold">{activeGroup.name}</div>
              <div className="text-[12px]" style={{ color: 'var(--cb-ink-3)' }}>
                {activeGroup.subtitle}
              </div>
              {activeGroup.description && (
                <p className="mt-2 text-[12px] leading-relaxed" style={{ color: 'var(--cb-ink-2)' }}>
                  {activeGroup.description}
                </p>
              )}
              <div className="mt-3 grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => togglePinChat(activeGroup.id)}
                  className="rounded-xl border py-1.5 text-[11px] font-semibold cursor-pointer hover:bg-slate-50"
                  style={{ borderColor: 'var(--cb-line)' }}
                >
                  {pinnedIds.includes(activeGroup.id) ? 'Unpin' : '📌 Pin'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleMuteChat(activeGroup.id)}
                  className="rounded-xl border py-1.5 text-[11px] font-semibold cursor-pointer hover:bg-slate-50"
                  style={{ borderColor: 'var(--cb-line)' }}
                >
                  {mutedIds.includes(activeGroup.id) ? 'Unmute' : '🔇 Mute'}
                </button>
                <button
                  type="button"
                  onClick={clearActiveChat}
                  className="rounded-xl border py-1.5 text-[11px] font-semibold text-red-600 cursor-pointer hover:bg-red-50"
                  style={{ borderColor: 'var(--cb-line)' }}
                >
                  Clear
                </button>
              </div>
              {starredIds.filter((id) => activeGroup.messages.some((m) => m.id === id)).length > 0 && (
                <div className="mt-2.5 text-[11px] font-semibold text-amber-600">
                  ★ {starredIds.filter((id) => activeGroup.messages.some((m) => m.id === id)).length} starred message(s)
                </div>
              )}
            </div>

            <div className="p-3.5 space-y-2.5 overflow-y-auto flex-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--cb-ink-3)' }}>
                  Members ({activeGroup.members.length})
                </span>
                {!activeGroup.isDirect && (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#2563EB] cursor-pointer"
                    onClick={() => setShowAddMember(true)}
                  >
                    <UserPlusIcon size={13} /> Add
                  </button>
                )}
              </div>

              {activeGroup.members.map((m) => (
                <div key={m.name} className="flex items-center gap-2.5 group">
                  <div className="relative shrink-0">
                    {m.avatar ? (
                      <img
                        src={m.avatar}
                        alt={m.name}
                        title={`View ${m.name}'s photo`}
                        className="size-9 rounded-full object-cover cursor-zoom-in hover:brightness-95 transition"
                        onClick={() => setLightboxMedia({ kind: 'image', url: m.avatar!, title: m.name })}
                      />
                    ) : (
                      <span className="grid size-9 place-items-center rounded-full bg-blue-600 text-xs font-bold text-white">
                        {m.name[0]?.toUpperCase()}
                      </span>
                    )}
                    {m.online && <span className="absolute right-0 bottom-0 size-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[13px] font-semibold">{m.name}</span>
                      {m.isAdmin && (
                        <span className="rounded px-1.5 py-0.5 text-[9.5px] font-bold" style={{ background: 'rgba(22,163,74,0.12)', color: '#15803d' }}>
                          Admin
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[11px]" style={{ color: 'var(--cb-ink-3)' }}>
                      {m.role} · {m.college}
                    </div>
                    {!activeGroup.isDirect && m.id !== userId && m.name !== user.name && (
                      <div className="mt-1 flex items-center gap-2">
                        <button
                          type="button"
                          className="text-[10.5px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
                          onClick={() => toggleMemberAdmin(m)}
                        >
                          {m.isAdmin ? 'Remove Admin' : 'Make Admin'}
                        </button>
                        <button
                          type="button"
                          className="text-[10.5px] font-semibold text-red-500 hover:underline cursor-pointer"
                          onClick={() => {
                            if (m.id && /^[0-9a-f-]{36}$/i.test(m.id)) {
                              void dbRemoveConversationMember(activeGroup.id, m.id)
                            }
                            removeMemberFromActiveGroup(m.name)
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                  {!activeGroup.isDirect && m.name !== user.name && !m.isAdmin && (
                    <button
                      type="button"
                      className="text-[11px] font-semibold text-red-500 opacity-0 group-hover:opacity-100 cursor-pointer"
                      onClick={() => removeMemberFromActiveGroup(m.name)}
                      title="Remove member"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Modal: Add People / Start Direct Chat */}
      <AnimatePresence>
        {showAddPeople && (
          <motion.div className="cb-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowAddPeople(false)}>
            <motion.div
              className="cb-modal p-6"
              style={{ maxWidth: 460 }}
              initial={{ scale: 0.94, y: 16, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.96, y: 10, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="su-display text-[18px] font-bold">Add People & Start Chat</h3>
                <button type="button" className="cursor-pointer text-slate-400" onClick={() => setShowAddPeople(false)}>
                  <XIcon size={18} />
                </button>
              </div>

              <div className="rounded-xl p-3.5 mb-4 border" style={{ background: 'var(--cb-field)', borderColor: 'var(--cb-line)' }}>
                <div className="text-[12px] font-semibold mb-2" style={{ color: 'var(--cb-ink-2)' }}>
                  Add a new student contact
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input className="cb-input" placeholder="Full name" value={personName} onChange={(e) => setPersonName(e.target.value)} />
                  <input className="cb-input" placeholder="College" value={personCollege} onChange={(e) => setPersonCollege(e.target.value)} />
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <select className="cb-input" value={personSkill} onChange={(e) => setPersonSkill(e.target.value)}>
                    <option>Frontend</option>
                    <option>Backend</option>
                    <option>Full Stack</option>
                    <option>UI/UX</option>
                    <option>AI / ML</option>
                    <option>App Dev</option>
                    <option>DevOps</option>
                  </select>
                  <button type="button" className="cb-btn-primary" onClick={addNewPerson}>
                    <UserPlusIcon size={15} /> Add
                  </button>
                </div>
              </div>

              <div className="text-[12px] font-semibold mb-2" style={{ color: 'var(--cb-ink-2)' }}>
                Message someone ({contacts.length})
              </div>
              <div className="space-y-2 max-h-[220px] overflow-y-auto">
                {contacts.map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => startDirectChat(person)}
                    className="flex w-full items-center gap-3 rounded-xl p-2 border hover:bg-slate-50 cursor-pointer"
                    style={{ borderColor: 'var(--cb-line)' }}
                  >
                    {person.avatar ? (
                      <img src={person.avatar} alt={person.name} className="size-9 rounded-full object-cover" />
                    ) : (
                      <span className="grid size-9 place-items-center rounded-full bg-blue-600 text-xs font-bold text-white">
                        {person.name[0]?.toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0 flex-1 text-left">
                      <div className="text-[13.5px] font-semibold truncate">{person.name}</div>
                      <div className="text-[11.5px] truncate" style={{ color: 'var(--cb-ink-3)' }}>
                        {person.college} · {person.skills.join(', ')}
                      </div>
                    </div>
                    <span className="text-[12px] font-semibold text-[#2563EB]">Chat →</span>
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Add Member to Existing Group */}
      <AnimatePresence>
        {showAddMember && activeGroup && (
          <motion.div className="cb-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowAddMember(false)}>
            <motion.div
              className="cb-modal p-6"
              style={{ maxWidth: 420 }}
              initial={{ scale: 0.94, y: 16, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.96, y: 10, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="su-display text-[18px] font-bold">Add to {activeGroup.name}</h3>
                  <p className="text-[12px]" style={{ color: 'var(--cb-ink-3)' }}>
                    Pick a student from your contacts to add to this group.
                  </p>
                </div>
                <button type="button" className="cursor-pointer text-slate-400" onClick={() => setShowAddMember(false)}>
                  <XIcon size={18} />
                </button>
              </div>
              {candidatesForGroup.length === 0 ? (
                <div className="py-6 text-center text-[13px]" style={{ color: 'var(--cb-ink-3)' }}>
                  Everyone in your contacts is already in this group!
                  <button
                    type="button"
                    className="block mx-auto mt-2 font-semibold text-[#2563EB] cursor-pointer"
                    onClick={() => {
                      setShowAddMember(false)
                      setShowAddPeople(true)
                    }}
                  >
                    + Add a new person first
                  </button>
                </div>
              ) : (
                <div className="space-y-2 max-h-[260px] overflow-y-auto">
                  {candidatesForGroup.map((person) => (
                    <div
                      key={person.id}
                      className="flex items-center gap-3 rounded-xl p-2 border"
                      style={{ borderColor: 'var(--cb-line)' }}
                    >
                      {person.avatar ? (
                        <img src={person.avatar} alt={person.name} className="size-9 rounded-full object-cover" />
                      ) : (
                        <span className="grid size-9 place-items-center rounded-full bg-blue-600 text-xs font-bold text-white">
                          {person.name[0]?.toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-semibold truncate">{person.name}</div>
                        <div className="text-[11.5px] truncate" style={{ color: 'var(--cb-ink-3)' }}>
                          {person.college} · {person.skills[0]}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="cb-btn-primary"
                        style={{ height: 32, padding: '0 12px', fontSize: 12 }}
                        onClick={() => addMemberToActiveGroup(person)}
                      >
                        Add
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Create New Group */}
      <AnimatePresence>
        {showNewGroup && (
          <motion.div className="cb-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowNewGroup(false)}>
            <motion.div
              className="cb-modal p-6"
              style={{ maxWidth: 440 }}
              initial={{ scale: 0.94, y: 16, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.96, y: 10, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="su-display text-[18px] font-bold">Create Project Group</h3>
                <button type="button" className="cursor-pointer text-slate-400" onClick={() => setShowNewGroup(false)}>
                  <XIcon size={18} />
                </button>
              </div>
              <div className="flex items-center gap-3 mb-4">
                {newGroupAvatar ? (
                  <img src={newGroupAvatar} alt="Group preview" className="size-14 rounded-2xl object-cover border shrink-0" style={{ borderColor: 'var(--cb-line)' }} />
                ) : (
                  <span className="grid size-14 rounded-2xl place-items-center bg-blue-50 text-[18px] font-bold text-[#2563EB] border border-dashed border-blue-200 shrink-0">
                    {newName.trim() ? newName.trim()[0]?.toUpperCase() : 'G'}
                  </span>
                )}
                <label className="cb-btn-ghost cursor-pointer" style={{ height: 34, fontSize: 12.5 }}>
                  {uploadingGroupAvatar ? 'Uploading…' : newGroupAvatar ? 'Change Group Photo' : 'Upload Group Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingGroupAvatar}
                    onChange={(e) => void handleGroupAvatarUpload(e.target.files?.[0])}
                  />
                </label>
              </div>
              <label className="block text-[12px] font-semibold mb-1.5" style={{ color: 'var(--cb-ink-2)' }}>
                Group Name
              </label>
              <input className="cb-input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g., Campus Carpool Team" />
              <label className="block text-[12px] font-semibold mt-3 mb-1.5" style={{ color: 'var(--cb-ink-2)' }}>
                Description (optional)
              </label>
              <input className="cb-input" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="What are you building together?" />

              <label className="block text-[12px] font-semibold mt-4 mb-2" style={{ color: 'var(--cb-ink-2)' }}>
                Select Members ({pickedIds.length} picked)
              </label>
              <div className="space-y-2 max-h-[200px] overflow-y-auto">
                {contacts.map((t) => {
                  const on = pickedIds.includes(t.id)
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPickedIds((prev) => (on ? prev.filter((x) => x !== t.id) : [...prev, t.id]))}
                      className="flex w-full items-center gap-3 rounded-xl p-2 border cursor-pointer"
                      style={{
                        borderColor: on ? 'var(--cb-accent)' : 'var(--cb-line)',
                        background: on ? 'rgba(37,99,235,0.06)' : '#fff',
                      }}
                    >
                      {t.avatar ? (
                        <img src={t.avatar} alt={t.name} className="size-9 rounded-full object-cover" />
                      ) : (
                        <span className="grid size-9 place-items-center rounded-full bg-blue-600 text-xs font-bold text-white">
                          {t.name[0]?.toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0 flex-1 text-left">
                        <div className="text-[13px] font-semibold truncate">{t.name}</div>
                        <div className="text-[11.5px] truncate" style={{ color: 'var(--cb-ink-3)' }}>
                          {t.college} · {t.skills[0]}
                        </div>
                      </div>
                      <span className="text-[12px] font-bold" style={{ color: on ? 'var(--cb-accent)' : 'var(--cb-ink-3)' }}>
                        {on ? 'Added' : '+ Add'}
                      </span>
                    </button>
                  )
                })}
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <button type="button" className="cb-btn-ghost" onClick={() => setShowNewGroup(false)}>
                  Cancel
                </button>
                <button type="button" className="cb-btn-primary" onClick={createGroup}>
                  Create Group
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Preview Photo / Video / Document BEFORE sending (WhatsApp-style) */}
      <AnimatePresence>
        {pendingMedia && (
          <motion.div className="cb-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={cancelPendingMedia}>
            <motion.div
              className="cb-modal p-5"
              style={{ maxWidth: 460 }}
              initial={{ scale: 0.94, y: 16, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.96, y: 10, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="su-display text-[17px] font-bold">Preview before sending</h3>
                <button type="button" className="cursor-pointer text-slate-400" onClick={cancelPendingMedia}>
                  <XIcon size={18} />
                </button>
              </div>
              <div className="rounded-2xl bg-slate-100 p-3 flex items-center justify-center min-h-[160px] max-h-[300px] overflow-hidden">
                {pendingMedia.kind === 'image' && (
                  <img src={pendingMedia.previewUrl} alt="Preview" className="max-h-[270px] rounded-xl object-contain" />
                )}
                {pendingMedia.kind === 'video' && (
                  <video src={pendingMedia.previewUrl} controls playsInline className="max-h-[270px] rounded-xl bg-black" />
                )}
                {pendingMedia.kind === 'audio' && (
                  <audio src={pendingMedia.previewUrl} controls className="w-full" />
                )}
                {pendingMedia.kind === 'file' && (
                  <div className="flex items-center gap-3 p-3 bg-white rounded-xl border w-full" style={{ borderColor: 'var(--cb-line)' }}>
                    <span className="text-[28px]">📄</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-bold text-[14px]">{pendingMedia.file.name}</div>
                      <div className="text-[12px] text-slate-500">{(pendingMedia.file.size / 1024).toFixed(1)} KB</div>
                    </div>
                  </div>
                )}
              </div>
              <input
                className="cb-input mt-3"
                placeholder="Add a caption (optional)…"
                value={pendingMedia.caption}
                onChange={(e) => setPendingMedia((cur) => (cur ? { ...cur, caption: e.target.value } : null))}
                onKeyDown={(e) => e.key === 'Enter' && void confirmSendPendingMedia()}
              />
              <div className="mt-4 flex justify-end gap-2">
                <button type="button" className="cb-btn-ghost" onClick={cancelPendingMedia}>
                  Cancel
                </button>
                <button type="button" className="cb-btn-primary" onClick={() => void confirmSendPendingMedia()}>
                  <SendIcon size={14} /> Send
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Share Contact Card */}
      <AnimatePresence>
        {showContactShare && (
          <motion.div className="cb-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowContactShare(false)}>
            <motion.div
              className="cb-modal p-6"
              style={{ maxWidth: 400 }}
              initial={{ scale: 0.94, y: 16, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.96, y: 10, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="su-display text-[17px] font-bold">👤 Share Contact</h3>
                <button type="button" className="cursor-pointer text-slate-400" onClick={() => setShowContactShare(false)}>
                  <XIcon size={18} />
                </button>
              </div>
              <div className="space-y-2 max-h-[280px] overflow-y-auto">
                {contacts.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => shareContact(c)}
                    className="flex w-full items-center gap-3 rounded-xl border p-2.5 text-left hover:bg-slate-50 cursor-pointer"
                    style={{ borderColor: 'var(--cb-line)' }}
                  >
                    {c.avatar ? (
                      <img src={c.avatar} alt={c.name} className="size-9 rounded-full object-cover shrink-0" />
                    ) : (
                      <span className="grid size-9 place-items-center rounded-full bg-blue-600 text-xs font-bold text-white shrink-0">
                        {c.name[0]?.toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-semibold">{c.name}</div>
                      <div className="truncate text-[11px]" style={{ color: 'var(--cb-ink-3)' }}>
                        @{c.handle} · {c.college}
                      </div>
                    </div>
                    <span className="text-[12px] font-bold text-[#2563EB] shrink-0">Share</span>
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Forward Message (WhatsApp-style) */}
      <AnimatePresence>
        {forwardingMsg && (
          <motion.div className="cb-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setForwardingMsg(null)}>
            <motion.div
              className="cb-modal p-6"
              style={{ maxWidth: 400 }}
              initial={{ scale: 0.94, y: 16, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.96, y: 10, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="su-display text-[17px] font-bold">↪ Forward message to</h3>
                <button type="button" className="cursor-pointer text-slate-400" onClick={() => setForwardingMsg(null)}>
                  <XIcon size={18} />
                </button>
              </div>
              <div className="space-y-2 max-h-[280px] overflow-y-auto">
                {groups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => forwardMessageTo(g.id)}
                    className="flex w-full items-center gap-3 rounded-xl border p-2.5 text-left hover:bg-slate-50 cursor-pointer"
                    style={{ borderColor: 'var(--cb-line)' }}
                  >
                    {g.avatar ? (
                      <img src={g.avatar} alt={g.name} className="size-9 rounded-full object-cover shrink-0" />
                    ) : (
                      <span className="grid size-9 place-items-center rounded-full bg-blue-600 text-xs font-bold text-white shrink-0">
                        {g.name[0]?.toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-semibold">{g.name}</div>
                      <div className="truncate text-[11px]" style={{ color: 'var(--cb-ink-3)' }}>
                        {g.isDirect ? 'Personal Chat' : `${g.members.length} members`}
                      </div>
                    </div>
                    <span className="text-[12px] font-bold text-[#2563EB] shrink-0">Send</span>
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Create Live Poll */}
      <AnimatePresence>
        {showPollModal && (
          <motion.div className="cb-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowPollModal(false)}>
            <motion.div
              className="cb-modal p-6"
              style={{ maxWidth: 420 }}
              initial={{ scale: 0.94, y: 16, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.96, y: 10, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="su-display text-[18px] font-bold">📊 Create Poll</h3>
                <button type="button" className="cursor-pointer text-slate-400" onClick={() => setShowPollModal(false)}>
                  <XIcon size={18} />
                </button>
              </div>
              <label className="block text-[12px] font-semibold mb-1.5" style={{ color: 'var(--cb-ink-2)' }}>
                Question
              </label>
              <input
                className="cb-input"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="e.g., Meeting time tonight?"
              />
              <label className="block text-[12px] font-semibold mt-4 mb-1.5" style={{ color: 'var(--cb-ink-2)' }}>
                Options
              </label>
              <div className="space-y-2">
                {pollOptions.map((opt, idx) => (
                  <input
                    key={idx}
                    className="cb-input"
                    value={opt}
                    onChange={(e) =>
                      setPollOptions((prev) => prev.map((x, i) => (i === idx ? e.target.value : x)))
                    }
                    placeholder={`Option ${idx + 1}`}
                  />
                ))}
              </div>
              {pollOptions.length < 4 && (
                <button
                  type="button"
                  className="mt-2.5 text-[12px] font-semibold text-[#2563EB] cursor-pointer hover:underline"
                  onClick={() => setPollOptions((prev) => [...prev, ''])}
                >
                  + Add option
                </button>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <button type="button" className="cb-btn-ghost" onClick={() => setShowPollModal(false)}>
                  Cancel
                </button>
                <button type="button" className="cb-btn-primary" onClick={createPoll}>
                  Send Poll
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-screen Media Lightbox (WhatsApp-style photo/video preview) */}
      <AnimatePresence>
        {lightboxMedia && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
            onClick={() => setLightboxMedia(null)}
          >
            {lightboxMedia.title && (
              <div className="absolute left-5 top-5 text-[16px] font-bold text-white drop-shadow">
                {lightboxMedia.title}
              </div>
            )}
            <button
              type="button"
              onClick={() => setLightboxMedia(null)}
              className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              aria-label="Close preview"
            >
              <XIcon size={20} />
            </button>
            {lightboxMedia.kind === 'image' ? (
              <img
                src={lightboxMedia.url}
                alt="Full preview"
                className="max-h-[88dvh] max-w-[94vw] rounded-2xl object-contain shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <video
                src={lightboxMedia.url}
                controls
                autoPlay
                playsInline
                className="max-h-[88dvh] max-w-[94vw] rounded-2xl shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
