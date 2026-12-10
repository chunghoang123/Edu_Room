import { useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react'
import {
  ApiError,
  forgotPassword,
  login,
  register,
  resetPassword,
} from '../api/client'
import type { AuthSession } from '../types'

type Mode = 'login' | 'register' | 'forgot' | 'reset'

/** Mốc tối đa cho ô ngày sinh (hôm nay theo ISO), tính một lần khi tải module. */
const TODAY_ISO = new Date().toISOString().slice(0, 10)

const modeCopy: Record<Mode, { eyebrow: string; title: string; description: string }> = {
  login: {
    eyebrow: 'Chào mừng trở lại',
    title: 'Đăng nhập EduRoom',
    description: 'Tiếp tục không gian dạy và học của bạn.',
  },
  register: {
    eyebrow: 'Bắt đầu miễn phí',
    title: 'Tạo tài khoản',
    description: 'Giáo viên tự động có không gian lớp học riêng.',
  },
  forgot: {
    eyebrow: 'Khôi phục tài khoản',
    title: 'Quên mật khẩu?',
    description: 'Nhập email đã đăng ký để nhận mã đặt lại mật khẩu.',
  },
  reset: {
    eyebrow: 'Bước cuối',
    title: 'Đặt lại mật khẩu',
    description: 'Mã đặt lại chỉ dùng được một lần và sẽ hết hạn sau 30 phút.',
  },
}

function messageOf(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return 'Đã có lỗi xảy ra, vui lòng thử lại.'
}

export function AuthPage({ onAuthenticated }: { onAuthenticated: (session: AuthSession) => void }) {
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [role, setRole] = useState<'TEACHER' | 'STUDENT'>('TEACHER')
  const [organizationName, setOrganizationName] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [devToken, setDevToken] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const switchMode = (next: Mode) => {
    setMode(next)
    setError(null)
    setNotice(null)
    setPassword('')
    setConfirmPassword('')
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setNotice(null)

    if ((mode === 'register' || mode === 'reset') && password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.')
      return
    }

    setLoading(true)
    try {
      if (mode === 'login') {
        const session = await login(email.trim(), password, rememberMe)
        onAuthenticated(session)
        return
      }
      if (mode === 'register') {
        const session = await register({
          email: email.trim(),
          password,
          fullName: fullName.trim(),
          role,
          organizationName: role === 'TEACHER' ? organizationName.trim() || undefined : undefined,
          dateOfBirth: dateOfBirth || undefined,
        })
        onAuthenticated(session)
        return
      }
      if (mode === 'forgot') {
        const result = await forgotPassword(email.trim())
        setDevToken(result.resetToken)
        setNotice(
          result.resetToken
            ? `${result.message} Mã đặt lại đã được điền sẵn bên dưới (chỉ dùng ở môi trường phát triển).`
            : result.message,
        )
        if (result.resetToken) {
          setResetToken(result.resetToken)
          setMode('reset')
        }
        return
      }
      await resetPassword(resetToken.trim(), password)
      setNotice('Đặt lại mật khẩu thành công. Hãy đăng nhập bằng mật khẩu mới.')
      setMode('login')
      setPassword('')
      setConfirmPassword('')
    } catch (submissionError) {
      setError(messageOf(submissionError))
    } finally {
      setLoading(false)
    }
  }

  const copy = modeCopy[mode]

  return (
    <div className="auth-shell">
      <aside className="auth-hero">
        <div className="auth-brand">
          <span className="brand-mark">
            <GraduationCap size={23} strokeWidth={2.1} />
          </span>
          <span>
            <strong>EduRoom</strong>
            <small>Learning workspace</small>
          </span>
        </div>

        <div className="auth-hero-copy">
          <span className="eyebrow auth-eyebrow">Lớp học số, gọn trong một nơi</span>
          <h1>Dạy tốt hơn, kết nối sâu hơn.</h1>
          <p>
            Lịch dạy, điểm danh, bài tập và tài liệu được đồng bộ trong cùng một không gian
            dành cho giáo viên và học sinh.
          </p>
          <ul>
            <li><CheckCircle2 size={17} /> Điểm danh tự động khi vào phòng học trực tuyến</li>
            <li><CheckCircle2 size={17} /> Giao bài, chấm điểm và công bố kết quả minh bạch</li>
            <li><CheckCircle2 size={17} /> Đồng thuận ghi hình trước mỗi buổi học</li>
          </ul>
        </div>

        <div className="auth-hero-stats">
          <article>
            <strong>6</strong>
            <span>môn học được hỗ trợ</span>
          </article>
          <article>
            <strong>12</strong>
            <span>bảng dữ liệu MVP</span>
          </article>
          <article>
            <strong>100%</strong>
            <span>dữ liệu lưu trên máy chủ</span>
          </article>
        </div>

        <div className="auth-hero-glow" aria-hidden="true">
          <Sparkles size={28} />
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-mobile-brand">
            <span className="brand-mark"><GraduationCap size={20} /></span>
            <strong>EduRoom</strong>
          </div>

          <div className="auth-heading">
            <span className="eyebrow">{copy.eyebrow}</span>
            <h2>{copy.title}</h2>
            <p>{copy.description}</p>
          </div>

          {notice && <div className="auth-alert auth-alert-success" role="status">{notice}</div>}
          {error && <div className="auth-alert auth-alert-error" role="alert">{error}</div>}

          <form className="auth-form" onSubmit={submit}>
            {mode === 'register' && (
              <>
                <label className="auth-field">
                  <span>Họ và tên</span>
                  <div className="auth-input">
                    <UserRound size={17} />
                    <input
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      placeholder="Nguyễn Văn An"
                      autoComplete="name"
                      required
                      maxLength={100}
                    />
                  </div>
                </label>

                <div className="auth-field">
                  <span>Bạn tham gia với vai trò</span>
                  <div className="auth-role-toggle" role="group" aria-label="Chọn vai trò">
                    <button
                      type="button"
                      className={role === 'TEACHER' ? 'is-active' : ''}
                      onClick={() => setRole('TEACHER')}
                    >
                      <ShieldCheck size={17} /> Giáo viên
                    </button>
                    <button
                      type="button"
                      className={role === 'STUDENT' ? 'is-active' : ''}
                      onClick={() => setRole('STUDENT')}
                    >
                      <Users size={17} /> Học sinh
                    </button>
                  </div>
                </div>

                <label className="auth-field">
                  <span>Ngày sinh {role === 'STUDENT' && <em>(bắt buộc với học sinh)</em>}</span>
                  <div className="auth-input">
                    <CalendarDays size={17} />
                    <input
                      type="date"
                      value={dateOfBirth}
                      onChange={(event) => setDateOfBirth(event.target.value)}
                      required={role === 'STUDENT'}
                      max={TODAY_ISO}
                    />
                  </div>
                </label>

                {role === 'TEACHER' && (
                  <label className="auth-field">
                    <span>Tên tổ chức <em>(không bắt buộc)</em></span>
                    <div className="auth-input">
                      <GraduationCap size={17} />
                      <input
                        value={organizationName}
                        onChange={(event) => setOrganizationName(event.target.value)}
                        placeholder="Trường THPT Nguyễn Du"
                        maxLength={150}
                      />
                    </div>
                  </label>
                )}
              </>
            )}

            {(mode === 'login' || mode === 'register' || mode === 'forgot') && (
              <label className="auth-field">
                <span>Email</span>
                <div className="auth-input">
                  <Mail size={17} />
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="ban@eduroom.vn"
                    autoComplete="email"
                    required
                  />
                </div>
              </label>
            )}

            {mode === 'reset' && (
              <label className="auth-field">
                <span>Mã đặt lại mật khẩu</span>
                <div className="auth-input">
                  <KeyRound size={17} />
                  <input
                    value={resetToken}
                    onChange={(event) => setResetToken(event.target.value)}
                    placeholder="Dán mã đặt lại"
                    required
                  />
                </div>
                {devToken && <small className="auth-hint">Mã dev: {devToken}</small>}
              </label>
            )}

            {mode !== 'forgot' && (
              <label className="auth-field">
                <span>{mode === 'reset' ? 'Mật khẩu mới' : 'Mật khẩu'}</span>
                <div className="auth-input">
                  <Lock size={17} />
                  <input
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                    minLength={6}
                    maxLength={100}
                  />
                </div>
              </label>
            )}

            {(mode === 'register' || mode === 'reset') && (
              <label className="auth-field">
                <span>Xác nhận mật khẩu</span>
                <div className="auth-input">
                  <Lock size={17} />
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Nhập lại mật khẩu"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    maxLength={100}
                  />
                </div>
              </label>
            )}

            {mode === 'login' && (
              <div className="auth-row">
                <label className="auth-check">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(event) => setRememberMe(event.target.checked)}
                  />{' '}
                  Ghi nhớ đăng nhập
                </label>
                <button type="button" className="auth-link" onClick={() => switchMode('forgot')}>
                  Quên mật khẩu?
                </button>
              </div>
            )}

            <button type="submit" className="button button-primary auth-submit" disabled={loading}>
              {loading
                ? 'Đang xử lý...'
                : mode === 'login'
                  ? 'Đăng nhập'
                  : mode === 'register'
                    ? 'Tạo tài khoản'
                    : mode === 'forgot'
                      ? 'Gửi mã đặt lại'
                      : 'Đặt lại mật khẩu'}
              <ArrowRight size={17} />
            </button>
          </form>

          {mode === 'login' && (
            <div className="auth-demo">
              <span>Dùng nhanh tài khoản mẫu:</span>
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setEmail('chung@eduroom.vn')
                    setPassword('Teacher123!')
                  }}
                >
                  Giáo viên
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail('student01@eduroom.vn')
                    setPassword('Student123!')
                  }}
                >
                  Học sinh
                </button>
              </div>
            </div>
          )}

          <div className="auth-switch">
            {mode === 'login' && (
              <p>
                Chưa có tài khoản?{' '}
                <button type="button" onClick={() => switchMode('register')}>Đăng ký ngay</button>
              </p>
            )}
            {mode === 'register' && (
              <p>
                Đã có tài khoản?{' '}
                <button type="button" onClick={() => switchMode('login')}>Đăng nhập</button>
              </p>
            )}
            {(mode === 'forgot' || mode === 'reset') && (
              <button type="button" className="auth-back" onClick={() => switchMode('login')}>
                <ArrowLeft size={15} /> Quay lại đăng nhập
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
