import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { ApiError, fetchMessages, sendThreadMessage } from '../api/client'
import type { AuthUser, ChatMessage, ChatThread } from '../types'
import { Avatar } from '../components/ui'

export function MessagesPage({
  threads,
  onReadThread,
  onNotify,
}: {
  user?: AuthUser
  threads: ChatThread[]
  onReadThread: (threadId: string) => void
  onNotify: (message: string) => void
}) {
  const [activeThreadId, setActiveThreadId] = useState<string | null>(threads[0]?.id ?? null)
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [threadMessages, setThreadMessages] = useState<Record<string, ChatMessage[]>>({})
  const [threadOverrides, setThreadOverrides] = useState<
    Record<string, { preview: string; time: string }>
  >({})

  const chatEndRef = useRef<HTMLDivElement>(null)

  const mergedThreads = useMemo(
    () =>
      threads.map((item) => {
        const override = threadOverrides[item.id]
        return override ? { ...item, preview: override.preview, time: override.time } : item
      }),
    [threads, threadOverrides],
  )

  const thread = mergedThreads.find((item) => item.id === activeThreadId) ?? mergedThreads[0] ?? null
  const messages = thread ? threadMessages[thread.id] ?? [] : []
  const loading = Boolean(thread) && threadMessages[thread.id] === undefined

  const activeId = thread?.id ?? null

  useEffect(() => {
    if (!activeId) return
    onReadThread(activeId)
    let cancelled = false
    fetchMessages(activeId)
      .then((list) => {
        if (!cancelled) {
          setThreadMessages((current) => ({ ...current, [activeId]: list }))
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setThreadMessages((current) => ({ ...current, [activeId]: [] }))
          onNotify(error instanceof ApiError ? error.message : 'Không tải được tin nhắn.')
        }
      })
    return () => {
      cancelled = true
    }
  }, [activeId, onReadThread, onNotify])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeId, messages.length])

  const visibleThreads = useMemo(() => {
    const term = search.trim().toLowerCase()
    return mergedThreads.filter(
      (item) =>
        !term ||
        item.name.toLowerCase().includes(term) ||
        item.preview.toLowerCase().includes(term),
    )
  }, [mergedThreads, search])

  const sendMessage = async () => {
    const text = draft.trim()
    if (!text || !thread || sending) return
    setSending(true)
    try {
      const message = await sendThreadMessage(thread.id, text)
      setThreadMessages((current) => ({
        ...current,
        [thread.id]: [...(current[thread.id] ?? []), message],
      }))
      setThreadOverrides((current) => ({
        ...current,
        [thread.id]: {
          preview: message.text,
          time: message.time || 'Vừa xong',
        },
      }))
      setDraft('')
    } catch (error) {
      onNotify(error instanceof ApiError ? error.message : 'Không gửi được tin nhắn.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="page messages-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Kết nối lớp học</span>
          <h1>Tin nhắn</h1>
          <p>Trao đổi với học sinh, phụ huynh và đồng nghiệp ngay trong không gian dạy học.</p>
        </div>
      </div>

      <section className="messages-shell panel">
        <aside className="thread-list">
          <div className="thread-head">
            <strong>Hội thoại</strong>
            <span className="thread-count">{mergedThreads.length}</span>
          </div>
          <label className="thread-search">
            <Icon name="search" size={14}  />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm hội thoại..."
              aria-label="Tìm hội thoại"
            />
          </label>
          <div className="threads">
            {visibleThreads.map((item) => (
              <button
                type="button"
                className={`thread-item ${thread?.id === item.id ? 'is-active' : ''}`}
                key={item.id}
                onClick={() => setActiveThreadId(item.id)}
              >
                <Avatar name={item.name} size="md" online={item.online} />
                <span className="thread-copy">
                  <span className="thread-name-row">
                    <strong>{item.name}</strong>
                    <small>{item.time}</small>
                  </span>
                  <span
                    className={item.unread > 0 ? 'thread-preview is-unread' : 'thread-preview'}
                  >
                    {item.preview || 'Chưa có tin nhắn'}
                  </span>
                </span>
                {item.unread > 0 && <span className="thread-unread">{item.unread}</span>}
              </button>
            ))}
            {visibleThreads.length === 0 && (
              <div className="thread-empty">
                {search.trim() ? 'Không tìm thấy hội thoại phù hợp.' : 'Chưa có hội thoại nào.'}
              </div>
            )}
          </div>
        </aside>

        <div className="chat-panel">
          {thread ? (
            <>
              <div className="chat-head">
                <div className="chat-person">
                  <Avatar name={thread.name} size="md" online={thread.online} />
                  <span>
                    <strong>{thread.name}</strong>
                    <small>
                      {thread.group
                        ? 'Nhóm lớp học'
                        : thread.online
                          ? 'Đang hoạt động'
                          : thread.time}
                    </small>
                  </span>
                </div>
              </div>

              <div className="chat-body">
                {loading && <div className="chat-empty">Đang tải tin nhắn...</div>}
                {!loading && messages.length === 0 && (
                  <div className="chat-empty chat-empty-full">
                    <Icon name="chat_bubble" size={24}  />
                    <strong>Chưa có tin nhắn</strong>
                    <p>Hãy gửi tin nhắn đầu tiên để bắt đầu cuộc trò chuyện.</p>
                  </div>
                )}
                {messages.map((message) => (
                  <div
                    className={`message-row ${message.mine ? 'is-mine' : ''}`}
                    key={message.id}
                  >
                    {!message.mine && <Avatar name={message.author} size="sm" />}
                    <div className="message-bubble-wrap">
                      {!message.mine && <span className="message-author">{message.author}</span>}
                      <div className="message-bubble">{message.text}</div>
                      <span className="message-time">{message.time}</span>
                    </div>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>

              <div className="chat-compose">
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      void sendMessage()
                    }
                  }}
                  placeholder="Nhập tin nhắn..."
                  aria-label="Nhập tin nhắn"
                />
                <button
                  type="button"
                  className="send-button"
                  onClick={() => void sendMessage()}
                  aria-label="Gửi tin nhắn"
                  disabled={!draft.trim() || sending}
                >
                  <Icon name="send" size={17}  />
                </button>
              </div>
            </>
          ) : (
            <div className="chat-empty chat-empty-full">
              <Icon name="chat_bubble" size={26}  />
              <strong>Chưa có hội thoại</strong>
              <p>Hội thoại sẽ xuất hiện khi bạn tham gia lớp học hoặc có cuộc trò chuyện mới.</p>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
