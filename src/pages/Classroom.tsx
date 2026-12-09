import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  BarChart3,
  Check,
  ClipboardCheck,
  Disc,
  Eraser,
  Hand,
  Highlighter,
  Image,
  LayoutGrid,
  Maximize2,
  MessageSquare,
  Minimize2,
  Mic,
  MicOff,
  MonitorUp,
  MoreHorizontal,
  MousePointer2,
  PanelRightClose,
  Paperclip,
  PenLine,
  PhoneOff,
  Play,
  Radio,
  Send,
  Settings,
  Shapes,
  ShieldCheck,
  Smile,
  Sparkles,
  Type,
  Undo2,
  Redo2,
  UserPlus,
  Users,
  Video,
  VideoOff,
  Wifi,
  X,
} from 'lucide-react'
import { participants } from '../data'
import { Avatar, Badge } from '../components/ui'

type Tool = 'select' | 'pen' | 'highlight' | 'text' | 'shape' | 'image' | 'eraser'
type SideTab = 'participants' | 'chat' | 'tasks'

const tools: { id: Tool; label: string; icon: typeof MousePointer2 }[] = [
  { id: 'select', label: 'Chọn', icon: MousePointer2 },
  { id: 'pen', label: 'Bút vẽ', icon: PenLine },
  { id: 'highlight', label: 'Đánh dấu', icon: Highlighter },
  { id: 'text', label: 'Văn bản', icon: Type },
  { id: 'shape', label: 'Hình khối', icon: Shapes },
  { id: 'image', label: 'Chèn ảnh', icon: Image },
  { id: 'eraser', label: 'Tẩy', icon: Eraser },
]

const initialClassMessages = [
  {
    id: 'cm-1',
    author: 'Nguyễn Minh Anh',
    text: 'Thầy ơi, phần xác định đỉnh parabol em chưa rõ ạ.',
    time: '09:38',
  },
  {
    id: 'cm-2',
    author: 'Thầy Hoàng Chung',
    text: 'Thầy vừa ghim công thức x = -b/2a ở góc bảng. Các em xem lại nhé.',
    time: '09:40',
    mine: true,
  },
  {
    id: 'cm-3',
    author: 'Lê Khánh Linh',
    text: 'Em thấy rồi ạ, cảm ơn thầy!',
    time: '09:41',
  },
]

const slides = [
  {
    kicker: 'TOÁN 10 • CHƯƠNG II',
    title: 'Hàm số bậc hai',
    subtitle: 'Đỉnh, trục đối xứng và ứng dụng của parabol',
    formulaLabel: 'Công thức tổng quát',
    formula: 'y = ax² + bx + c',
    formulaNote: '(a ≠ 0)',
    rows: [
      { label: 'Đỉnh', value: 'I(-b/2a; -Δ/4a)' },
      { label: 'Trục đối xứng', value: 'x = -b/2a' },
    ],
    note: 'Parabol quay bề lõm lên khi a > 0, xuống khi a < 0.',
    sticky: 'Nhớ nhé!',
    stickyText: 'x = -b/2a',
  },
  {
    kicker: 'TOÁN 10 • CHƯƠNG II',
    title: 'Dạng đỉnh của parabol',
    subtitle: 'Chuyển đổi để đọc nhanh đỉnh và hướng bề lõm',
    formulaLabel: 'Dạng đỉnh',
    formula: 'y = a(x − h)² + k',
    formulaNote: '',
    rows: [
      { label: 'Đỉnh', value: 'I(h; k)' },
      { label: 'Giá trị tại đỉnh', value: 'k khi x = h' },
    ],
    note: 'Nhìn vào dấu của a: a > 0 parabol hướng lên, a < 0 hướng xuống.',
    sticky: 'Góc nhìn khác',
    stickyText: 'I(h; k)',
  },
  {
    kicker: 'TOÁN 10 • CHƯƠNG II',
    title: 'Trục đối xứng',
    subtitle: 'Đường thẳng chia parabol thành hai nhánh đối xứng',
    formulaLabel: 'Trục đối xứng',
    formula: 'x = −b / 2a',
    formulaNote: '',
    rows: [
      { label: 'Đi qua đỉnh', value: 'I(−b/2a; −Δ/4a)' },
      { label: 'Hai điểm đối xứng', value: 'qua trục này' },
    ],
    note: 'Nếu bài toán hỏi điểm đối xứng, hãy lấy trung bình hai hoành độ.',
    sticky: 'Mẹo nhanh',
    stickyText: 'x = −b/2a',
  },
  {
    kicker: 'TOÁN 10 • CHƯƠNG II',
    title: 'Ứng dụng thực tế',
    subtitle: 'Quỹ đạo ném xiên và bài toán tối ưu',
    formulaLabel: 'Ví dụ: quả bóng',
    formula: 'h(x) = −0,05x² + x',
    formulaNote: '',
    rows: [
      { label: 'Độ cao lớn nhất', value: 'tại x = 10 m' },
      { label: 'Rơi xuống đất', value: 'tại x = 20 m' },
    ],
    note: 'Xác định đỉnh trước, rồi thay vào hàm số để tìm giá trị lớn nhất.',
    sticky: 'Ứng dụng',
    stickyText: 'max tại đỉnh',
  },
]

function formatTimer(total: number) {
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  return [hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':')
}

export function Classroom({
  onLeave,
  onNotify,
}: {
  onLeave: () => void
  onNotify: (message: string) => void
}) {
  const [elapsed, setElapsed] = useState(42 * 60 + 18)
  const [micOn, setMicOn] = useState(true)
  const [cameraOn, setCameraOn] = useState(true)
  const [handRaised, setHandRaised] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [recording, setRecording] = useState(true)
  const [tool, setTool] = useState<Tool>('pen')
  const [sideTab, setSideTab] = useState<SideTab>('participants')
  const [sideOpen, setSideOpen] = useState(() => window.innerWidth > 840)
  const [draft, setDraft] = useState('')
  const [messages, setMessages] = useState(initialClassMessages)
  const [pollVote, setPollVote] = useState<string | null>(null)
  const [slideIndex, setSlideIndex] = useState(0)
  const [slideMenuOpen, setSlideMenuOpen] = useState(false)
  const [presenting, setPresenting] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const classroomRef = useRef<HTMLDivElement>(null)
  const slide = slides[slideIndex]

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  useEffect(() => {
    if (!presenting) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPresenting(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [presenting])

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else {
        await classroomRef.current?.requestFullscreen()
      }
    } catch {
      onNotify('Không thể mở toàn màn hình trong môi trường này.')
    }
  }

  useEffect(() => {
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const studentCount = useMemo(
    () => participants.filter((person) => person.role === 'student').length,
    [],
  )

  const sendMessage = () => {
    const text = draft.trim()
    if (!text) return
    setMessages((current) => [
      ...current,
      {
        id: `cm-${Date.now()}`,
        author: 'Thầy Hoàng Chung',
        text,
        time: new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(new Date()),
        mine: true,
      },
    ])
    setDraft('')
  }

  const pollOptions = [
    { id: 'A', text: 'x = -b/2a', votes: 12 },
    { id: 'B', text: 'x = b/2a', votes: 2 },
    { id: 'C', text: 'x = -b/a', votes: 3 },
    { id: 'D', text: 'x = b/a', votes: 1 },
  ]

  return (
    <div className={`classroom ${presenting ? 'is-presenting' : ''}`} ref={classroomRef}>
      <header className="classroom-top">
        <div className="classroom-top-left">
          <button type="button" className="classroom-back" onClick={onLeave} aria-label="Rời lớp học">
            <ArrowLeft size={19} />
          </button>
          <div className="classroom-title">
            <div className="classroom-title-row">
              <strong>Toán 10 – Hàm số &amp; Đồ thị</strong>
              <Badge tone="live" dot>Đang học</Badge>
            </div>
            <span>Lớp 10A1 • Thầy Hoàng Chung</span>
          </div>
        </div>

        <div className="classroom-top-meta">
          <span className="class-timer">{formatTimer(elapsed)}</span>
          <span className="class-network"><Wifi size={14} /> Ổn định</span>
          <button
            type="button"
            aria-pressed={recording}
            className={`recording-pill ${recording ? 'is-recording' : ''}`}
            onClick={() => {
              setRecording((value) => !value)
              onNotify(recording ? 'Đã dừng ghi hình buổi học.' : 'Đã bắt đầu ghi hình buổi học.')
            }}
          >
            <Disc size={13} /> {recording ? 'Đang ghi' : 'Ghi hình'}
          </button>
          <button type="button" className="class-people-pill" onClick={() => { setSideTab('participants'); setSideOpen(true) }}>
            <Users size={14} /> {studentCount + 4}/24
          </button>
          <button type="button" className="class-top-icon" aria-label="Cài đặt lớp học" onClick={() => onNotify('Cài đặt lớp học sẽ được hoàn thiện ở bước tiếp theo.')}>
            <Settings size={17} />
          </button>
          <button
            type="button"
            className="class-top-icon"
            aria-label={isFullscreen ? 'Thu nhỏ toàn màn hình' : 'Toàn màn hình'}
            aria-pressed={isFullscreen}
            onClick={toggleFullscreen}
          >
            {isFullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
          <button type="button" className="class-top-icon" aria-label={sideOpen ? 'Ẩn bảng bên' : 'Hiện bảng bên'} onClick={() => setSideOpen((value) => !value)}>
            <PanelRightClose size={17} />
          </button>
        </div>
      </header>

      <div className="classroom-body">
        <aside className="tool-rail" aria-label="Công cụ bảng trắng">
          <span className="tool-rail-label">Công cụ</span>
          {tools.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`class-tool ${tool === item.id ? 'is-active' : ''}`}
              onClick={() => setTool(item.id)}
              aria-label={item.label}
              aria-pressed={tool === item.id}
              title={item.label}
            >
              <item.icon size={19} />
            </button>
          ))}
          <span className="tool-divider" />
          <button type="button" className="class-tool" onClick={() => onNotify('Đã hoàn tác thao tác gần nhất.')} aria-label="Hoàn tác" title="Hoàn tác">
            <Undo2 size={18} />
          </button>
          <button type="button" className="class-tool" onClick={() => onNotify('Đã làm lại thao tác vừa hoàn tác.')} aria-label="Làm lại" title="Làm lại">
            <Redo2 size={18} />
          </button>
          <span className="tool-divider" />
          <button type="button" className="class-tool" onClick={() => onNotify('Thư viện tài liệu sẽ được mở ở bước tiếp theo.')} aria-label="Thư viện tài liệu" title="Thư viện tài liệu">
            <LayoutGrid size={19} />
          </button>
        </aside>

        <main className="stage">
          <div className="stage-toolbar">
            <div className="stage-lesson">
              <span className="stage-lesson-mark">∑</span>
              <span>
                <small>Bài 3 / 6</small>
                <strong>Hàm số bậc hai</strong>
              </span>
            </div>
            <div className="stage-toolbar-right">
              <span className="stage-page">Trang {slideIndex + 1} / {slides.length}</span>
              <div className="slide-menu-wrap" onMouseLeave={() => setSlideMenuOpen(false)}>
                <button
                  type="button"
                  className="stage-small-button"
                  aria-haspopup="menu"
                  aria-expanded={slideMenuOpen}
                  onClick={() => setSlideMenuOpen((value) => !value)}
                >
                  <LayoutGrid size={15} /> Slide
                </button>
                {slideMenuOpen && (
                  <div className="slide-menu" role="menu" aria-label="Danh sách slide">
                    {slides.map((item, index) => (
                      <button
                        key={item.title}
                        type="button"
                        role="menuitem"
                        className={index === slideIndex ? 'is-active' : ''}
                        onClick={() => {
                          setSlideIndex(index)
                          setSlideMenuOpen(false)
                        }}
                      >
                        <span className="slide-menu-index">{index + 1}</span>
                        <span>{item.title}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                className={`stage-small-button ${presenting ? 'is-active' : ''}`}
                aria-pressed={presenting}
                onClick={() => setPresenting((value) => !value)}
              >
                <Play size={14} /> Trình chiếu
              </button>
            </div>
          </div>

          <div className="board-wrap">
            <div
              className={`board-canvas tool-${tool}`}
              tabIndex={0}
              role="region"
              aria-label={`Slide ${slideIndex + 1} trên ${slides.length}: ${slide.title}. Dùng phím mũi tên trái hoặc phải để chuyển slide.`}
              onKeyDown={(event) => {
                if (event.key === 'ArrowRight') {
                  event.preventDefault()
                  setSlideIndex((value) => Math.min(value + 1, slides.length - 1))
                }
                if (event.key === 'ArrowLeft') {
                  event.preventDefault()
                  setSlideIndex((value) => Math.max(value - 1, 0))
                }
              }}
            >
              <div className="board-grid" />
              <div className="board-slide">
                <div className="slide-header">
                  <span className="slide-kicker">{slide.kicker}</span>
                  <h2>{slide.title}</h2>
                  <p>{slide.subtitle}</p>
                </div>

                <div className="slide-content">
                  <div className="slide-formula">
                    <span>{slide.formulaLabel}</span>
                    <strong>
                      {slide.formula} {slide.formulaNote && <em>{slide.formulaNote}</em>}
                    </strong>
                    {slide.rows.map((row) => (
                      <div className="formula-row" key={row.label}>
                        <span>{row.label}</span>
                        <b>{row.value}</b>
                      </div>
                    ))}
                  </div>

                  <div className="slide-graph">
                    <svg viewBox="0 0 330 260" role="img" aria-label="Đồ thị parabol minh họa">
                      <defs>
                        <linearGradient id="boardGraphFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#0e7c66" stopOpacity=".22" />
                          <stop offset="100%" stopColor="#0e7c66" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      <g stroke="#d8dfd7" strokeWidth="1">
                        <path d="M30 30 V230 M30 230 H300" />
                        <path d="M30 70 H300 M30 110 H300 M30 150 H300 M30 190 H300" />
                        <path d="M94 30 V230 M158 30 V230 M222 30 V230 M286 30 V230" />
                      </g>
                      <path d="M52 218 C96 218 92 64 158 64 C224 64 220 218 286 218" fill="none" stroke="#0e7c66" strokeWidth="4" strokeLinecap="round" />
                      <path d="M52 218 C96 218 92 64 158 64 C224 64 220 218 286 218 L286 230 L52 230 Z" fill="url(#boardGraphFill)" />
                      <path d="M158 46 V230" stroke="#f26b5b" strokeWidth="2" strokeDasharray="5 5" />
                      <circle cx="158" cy="64" r="6" fill="#0e7c66" />
                      <circle cx="158" cy="64" r="13" fill="none" stroke="#0e7c66" strokeOpacity=".25" />
                      <text x="172" y="56" fill="#0e7c66" fontSize="14" fontWeight="700">I</text>
                      <text x="168" y="238" fill="#8b978f" fontSize="11">x</text>
                      <text x="18" y="42" fill="#8b978f" fontSize="11">y</text>
                      <text x="42" y="224" fill="#8b978f" fontSize="10">O</text>
                    </svg>
                  </div>
                </div>

                <div className="slide-note">
                  <span className="note-pin" />
                  <strong>Ghi chú của thầy</strong>
                  <p>{slide.note}</p>
                </div>

                <div className="slide-footer">
                  <span>EduRoom • Bài giảng tương tác</span>
                  <span>Trang {slideIndex + 1} / {slides.length}</span>
                </div>
              </div>

              <div className="board-annotation annotation-one">
                <span />
              </div>
              <div className="board-sticky">
                <span>{slide.sticky}</span>
                <strong>{slide.stickyText}</strong>
              </div>
            </div>

            <div className="stage-video-tile">
              <div className={`teacher-video ${cameraOn ? 'is-on' : ''}`}>
                {cameraOn ? (
                  <div className="video-placeholder">
                    <span className="video-avatar">HC</span>
                    <span className="video-name">Thầy Hoàng Chung</span>
                  </div>
                ) : (
                  <div className="video-off">
                    <Avatar name="Hoàng Văn Chung" size="xl" />
                    <span>Camera đang tắt</span>
                  </div>
                )}
                <span className="video-mic">
                  {micOn ? <Mic size={13} /> : <MicOff size={13} />}
                </span>
              </div>
            </div>

            <div className="stage-students">
              <span className="stage-students-label">Học sinh đang tham gia</span>
              <div className="student-strip">
                <div className="student-tile">
                  <span className="student-avatar student-avatar-green">MA</span>
                  <span>Minh Anh</span>
                  <Hand size={13} className="hand-raised" />
                </div>
                <div className="student-tile">
                  <span className="student-avatar student-avatar-blue">KL</span>
                  <span>Khánh Linh</span>
                </div>
                <div className="student-tile">
                  <span className="student-avatar student-avatar-orange">TT</span>
                  <span>Thu Trang</span>
                  <Hand size={13} className="hand-raised" />
                </div>
                <div className="student-tile">
                  <span className="student-avatar student-avatar-purple">NH</span>
                  <span>Hoàng Nam</span>
                </div>
                <button type="button" className="student-more" onClick={() => { setSideTab('participants'); setSideOpen(true) }}>
                  +14
                </button>
              </div>
            </div>
          </div>

          <div className="class-controls">
            <div className="controls-left">
              <button type="button" className={`control-button ${micOn ? 'is-on' : 'is-off'}`} onClick={() => setMicOn((value) => !value)} aria-label={micOn ? 'Tắt micro' : 'Bật micro'} title={micOn ? 'Tắt micro' : 'Bật micro'}>
                {micOn ? <Mic size={19} /> : <MicOff size={19} />}
              </button>
              <button type="button" className={`control-button ${cameraOn ? 'is-on' : 'is-off'}`} onClick={() => setCameraOn((value) => !value)} aria-label={cameraOn ? 'Tắt camera' : 'Bật camera'} title={cameraOn ? 'Tắt camera' : 'Bật camera'}>
                {cameraOn ? <Video size={19} /> : <VideoOff size={19} />}
              </button>
              <button type="button" className={`control-button ${sharing ? 'is-active' : ''}`} onClick={() => { setSharing((value) => !value); onNotify(sharing ? 'Đã dừng chia sẻ màn hình.' : 'Đang chia sẻ màn hình trong chế độ demo.') }} aria-label="Chia sẻ màn hình" title="Chia sẻ màn hình">
                <MonitorUp size={19} />
              </button>
            </div>

            <div className="controls-center">
              <button type="button" className={`control-button ${handRaised ? 'is-active hand-active' : ''}`} onClick={() => { setHandRaised((value) => !value); onNotify(handRaised ? 'Đã hạ tay.' : 'Bạn đã giơ tay.') }} aria-label="Giơ tay" title="Giơ tay">
                <Hand size={19} />
              </button>
              <button type="button" className="control-button" onClick={() => { setSideTab('tasks'); setSideOpen(true) }} aria-label="Tạo khảo sát" title="Tạo khảo sát">
                <BarChart3 size={19} />
              </button>
              <button type="button" className="control-button" onClick={() => onNotify('Phòng thảo luận nhóm sẽ được hoàn thiện ở bước tiếp theo.')} aria-label="Phòng thảo luận" title="Phòng thảo luận">
                <Users size={19} />
              </button>
              <button type="button" className="control-button" aria-pressed={recording} onClick={() => { setRecording((value) => !value); onNotify(recording ? 'Đã dừng ghi hình.' : 'Đã bắt đầu ghi hình.') }} aria-label="Ghi hình" title="Ghi hình">
                <Radio size={19} />
              </button>
              <button type="button" className="control-button" onClick={() => onNotify('Thêm công cụ sẽ được hoàn thiện ở bước tiếp theo.')} aria-label="Thêm công cụ" title="Thêm công cụ">
                <MoreHorizontal size={19} />
              </button>
            </div>

            <div className="controls-right">
              <button type="button" className="leave-button" onClick={onLeave}>
                <PhoneOff size={18} /> Rời lớp
              </button>
            </div>
          </div>
        </main>

        {sideOpen && (
          <aside className="class-side">
            <div className="class-side-head">
              <div className="side-tabs" role="group" aria-label="Bảng lớp học">
                <button type="button" aria-pressed={sideTab === 'participants'} className={sideTab === 'participants' ? 'is-active' : ''} onClick={() => setSideTab('participants')}>
                  <Users size={15} /> Thành viên
                </button>
                <button type="button" aria-pressed={sideTab === 'chat'} className={sideTab === 'chat' ? 'is-active' : ''} onClick={() => setSideTab('chat')}>
                  <MessageSquare size={15} /> Chat
                  <span className="side-badge">3</span>
                </button>
                <button type="button" aria-pressed={sideTab === 'tasks'} className={sideTab === 'tasks' ? 'is-active' : ''} onClick={() => setSideTab('tasks')}>
                  <ClipboardCheck size={15} /> Hoạt động
                </button>
              </div>
              <button type="button" className="side-close" onClick={() => setSideOpen(false)} aria-label="Đóng bảng bên">
                <X size={16} />
              </button>
            </div>

            {sideTab === 'participants' && (
              <div className="side-body">
                <div className="side-section-head">
                  <span>Giáo viên &amp; trợ giảng</span>
                  <Badge tone="soft">2</Badge>
                </div>
                <div className="participant-list">
                  {participants
                    .filter((person) => person.role === 'teacher')
                    .map((person) => (
                      <div className="participant" key={person.id}>
                        <Avatar name={person.name} size="sm" />
                        <span className="participant-copy">
                          <strong>{person.name}</strong>
                          <small>{person.id === 'p-1' ? 'Giáo viên chính' : 'Trợ giảng'}</small>
                        </span>
                        <span className={`participant-mic ${person.mic ? 'is-on' : ''}`}>
                          {person.mic ? <Mic size={13} /> : <MicOff size={13} />}
                        </span>
                      </div>
                    ))}
                </div>

                <div className="side-section-head participant-head">
                  <span>Học sinh</span>
                  <span className="side-count">{studentCount + 2}/24</span>
                </div>
                <div className="participant-list">
                  {participants
                    .filter((person) => person.role === 'student')
                    .map((person) => (
                      <div className="participant" key={person.id}>
                        <Avatar name={person.name} size="sm" />
                        <span className="participant-copy">
                          <strong>{person.name}</strong>
                          <small>{person.hand ? 'Đang giơ tay' : 'Học sinh'}</small>
                        </span>
                        {person.hand && <span className="participant-hand"><Hand size={13} /></span>}
                        <span className={`participant-mic ${person.mic ? 'is-on' : ''}`}>
                          {person.mic ? <Mic size={13} /> : <MicOff size={13} />}
                        </span>
                      </div>
                    ))}
                </div>

                <button type="button" className="side-action-button" onClick={() => onNotify('Đã gửi lời mời tham gia lớp học.')}>
                  <UserPlus size={15} /> Mời thêm học sinh
                </button>
              </div>
            )}

            {sideTab === 'chat' && (
              <div className="side-body side-chat">
                <div className="side-section-head">
                  <span>Trò chuyện lớp học</span>
                  <span className="side-count">Mọi người</span>
                </div>
                <div className="class-chat-list">
                  {messages.map((message) => (
                    <div className={`class-chat-message ${message.mine ? 'is-mine' : ''}`} key={message.id}>
                      {!message.mine && <Avatar name={message.author} size="xs" />}
                      <div>
                        <span className="class-chat-author">{message.mine ? 'Bạn' : message.author} <small>{message.time}</small></span>
                        <p>{message.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="class-chat-compose">
                  <button type="button" onClick={() => onNotify('Đính kèm tệp sẽ được hoàn thiện ở bước tiếp theo.')} aria-label="Đính kèm">
                    <Paperclip size={16} />
                  </button>
                  <input
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') sendMessage()
                    }}
                    placeholder="Nhắn cho lớp..."
                    aria-label="Nhắn cho lớp"
                  />
                  <button type="button" onClick={() => onNotify('Bộ biểu cảm sẽ được hoàn thiện ở bước tiếp theo.')} aria-label="Biểu cảm">
                    <Smile size={16} />
                  </button>
                  <button type="button" className="class-chat-send" onClick={sendMessage} disabled={!draft.trim()} aria-label="Gửi tin nhắn">
                    <Send size={15} />
                  </button>
                </div>
              </div>
            )}

            {sideTab === 'tasks' && (
              <div className="side-body">
                <div className="side-section-head">
                  <span>Hoạt động tương tác</span>
                  <Badge tone="live" dot>Đang mở</Badge>
                </div>

                <div className="poll-card">
                  <div className="poll-head">
                    <span className="poll-icon"><BarChart3 size={16} /></span>
                    <div>
                      <strong>Khảo sát nhanh</strong>
                      <small>Trục đối xứng của parabol y = ax² + bx + c là?</small>
                    </div>
                  </div>
                  <div className="poll-options">
                    {pollOptions.map((option) => (
                      <button
                        type="button"
                        key={option.id}
                        className={`poll-option ${pollVote === option.id ? 'is-selected' : ''}`}
                        onClick={() => setPollVote(option.id)}
                      >
                        <span className="poll-letter">{option.id}</span>
                        <span className="poll-text">{option.text}</span>
                        <span className="poll-votes">{option.votes}</span>
                        <span className="poll-bar" style={{ width: `${(option.votes / 18) * 100}%` }} />
                        {pollVote === option.id && <Check size={14} className="poll-check" />}
                      </button>
                    ))}
                  </div>
                  <div className="poll-footer">
                    <span>18/24 học sinh đã trả lời</span>
                    <button type="button" onClick={() => onNotify('Đã gửi kết quả khảo sát đến học sinh.')}>
                      Công bố <Sparkles size={13} />
                    </button>
                  </div>
                </div>

                <div className="side-section-head">
                  <span>Bài tập đang giao</span>
                  <span className="side-count">1 bài</span>
                </div>
                <div className="class-assignment-card">
                  <span className="class-assignment-icon"><ClipboardCheck size={16} /></span>
                  <div>
                    <strong>Kiểm tra 15 phút – Hàm số bậc hai</strong>
                    <span>Hạn nộp: hôm nay, 12:00</span>
                    <div className="class-assignment-progress">
                      <span><i style={{ width: '75%' }} /></span>
                      <small>18/24 đã nộp</small>
                    </div>
                  </div>
                </div>
                <button type="button" className="side-action-button" onClick={() => onNotify('Đã mở ngân hàng bài tập.')}>
                  <ClipboardCheck size={15} /> Giao bài tập mới
                </button>

                <div className="side-note">
                  <ShieldCheck size={15} />
                  <span>Buổi học đang được ghi hình và lưu trữ an toàn.</span>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {handRaised && (
        <div className="raised-hand-toast">
          <Hand size={15} /> Bạn đã giơ tay
        </div>
      )}
    </div>
  )
}
