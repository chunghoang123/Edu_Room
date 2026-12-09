import { useMemo, useState } from 'react'
import {
  Info,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Phone,
  Search,
  Send,
  Smile,
  Video,
} from 'lucide-react'
import { chatThreads, initialMessages } from '../data'
import type { ChatMessage } from '../types'
import { Avatar, IconButton } from '../components/ui'

export function MessagesPage({ onNotify }: { onNotify: (message: string) => void }) {
  const [activeThread, setActiveThread] = useState(chatThreads[0].id)
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState('')
  const [threadMessages, setThreadMessages] = useState<Record<string, ChatMessage[]>>({
    'thread-1': initialMessages,
  })

  const thread = chatThreads.find((item) => item.id === activeThread) ?? chatThreads[0]
  const messages =
    threadMessages[activeThread] ??
    ([
      {
        id: `seed-${activeThread}`,
        author: thread.name,
        text: thread.preview,
        time: thread.time,
      },
    ] satisfies ChatMessage[])

  const visibleThreads = useMemo(() => {
    const term = search.trim().toLowerCase()
    return chatThreads.filter((item) => !term || item.name.toLowerCase().includes(term))
  }, [search])

  const sendMessage = () => {
    const text = draft.trim()
    if (!text) return
    const next: ChatMessage = {
      id: `msg-${Date.now()}`,
      author: 'Thầy Hoàng Chung',
      text,
      time: new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(new Date()),
      mine: true,
    }
    setThreadMessages((current) => ({
      ...current,
      [activeThread]: [...messages, next],
    }))
    setDraft('')
  }

  return (
    <div className="page messages-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Kết nối lớp học</span>
          <h1>Tin nhắn</h1>
          <p>Trao đổi với học sinh, phụ huynh và đồng nghiệp ngay trong không gian dạy học.</p>
        </div>
        <button type="button" className="button button-primary" onClick={() => onNotify('Tạo nhóm chat sẽ được hoàn thiện ở bước tiếp theo.')}>
          <MessageSquare size={16} /> Tin nhắn mới
        </button>
      </div>

      <section className="messages-shell panel">
        <aside className="thread-list">
          <div className="thread-head">
            <strong>Hội thoại</strong>
            <button type="button" aria-label="Tùy chọn hội thoại" onClick={() => onNotify('Menu hội thoại sẽ được hoàn thiện ở bước tiếp theo.')}>
              <MoreHorizontal size={17} />
            </button>
          </div>
          <label className="thread-search">
            <Search size={14} />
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
                className={`thread-item ${activeThread === item.id ? 'is-active' : ''}`}
                key={item.id}
                onClick={() => setActiveThread(item.id)}
              >
                <Avatar name={item.name} size="md" online={item.online} />
                <span className="thread-copy">
                  <span className="thread-name-row">
                    <strong>{item.name}</strong>
                    <small>{item.time}</small>
                  </span>
                  <span className={item.unread > 0 ? 'thread-preview is-unread' : 'thread-preview'}>
                    {item.preview}
                  </span>
                </span>
                {item.unread > 0 && <span className="thread-unread">{item.unread}</span>}
              </button>
            ))}
          </div>
        </aside>

        <div className="chat-panel">
          <div className="chat-head">
            <div className="chat-person">
              <Avatar name={thread.name} size="md" online={thread.online} />
              <span>
                <strong>{thread.name}</strong>
                <small>{thread.group ? 'Nhóm lớp học' : thread.online ? 'Đang hoạt động' : 'Hoạt động 2 giờ trước'}</small>
              </span>
            </div>
            <div className="chat-actions">
              <IconButton label="Gọi thoại" onClick={() => onNotify('Tính năng gọi thoại sẽ được hoàn thiện ở bước tiếp theo.')}>
                <Phone size={17} />
              </IconButton>
              <IconButton label="Gọi video" onClick={() => onNotify('Tính năng gọi video sẽ được hoàn thiện ở bước tiếp theo.')}>
                <Video size={18} />
              </IconButton>
              <IconButton label="Thông tin hội thoại" onClick={() => onNotify('Thông tin hội thoại sẽ được hoàn thiện ở bước tiếp theo.')}>
                <Info size={18} />
              </IconButton>
            </div>
          </div>

          <div className="chat-body">
            <div className="chat-date">Hôm nay</div>
            {messages.map((message) => (
              <div className={`message-row ${message.mine ? 'is-mine' : ''}`} key={message.id}>
                {!message.mine && <Avatar name={message.author} size="sm" />}
                <div className="message-bubble-wrap">
                  {!message.mine && <span className="message-author">{message.author}</span>}
                  <div className="message-bubble">{message.text}</div>
                  <span className="message-time">{message.time}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="chat-compose">
            <IconButton label="Đính kèm tệp" onClick={() => onNotify('Đính kèm tệp sẽ được hoàn thiện ở bước tiếp theo.')}>
              <Paperclip size={18} />
            </IconButton>
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') sendMessage()
              }}
              placeholder="Nhập tin nhắn..."
              aria-label="Nhập tin nhắn"
            />
            <IconButton label="Chọn biểu cảm" onClick={() => onNotify('Bộ biểu cảm sẽ được hoàn thiện ở bước tiếp theo.')}>
              <Smile size={18} />
            </IconButton>
            <button type="button" className="send-button" onClick={sendMessage} aria-label="Gửi tin nhắn" disabled={!draft.trim()}>
              <Send size={17} />
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
