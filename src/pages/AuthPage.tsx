import { useState, type FormEvent } from 'react'
import { Icon } from '../components/Icon'
import {
  ApiError,
  forgotPassword,
  login,
  register,
  resetPassword,
} from '../api/client'
import type { AuthSession } from '../types'

type Mode = 'login' | 'register' | 'forgot' | 'reset'
type RegisterRole = 'TEACHER' | 'STUDENT' | 'PARENT'

/** Mốc tối đa cho ô ngày sinh (hôm nay theo ISO), tính một lần khi tải module. */
const TODAY_ISO = new Date().toISOString().slice(0, 10)

const modeCopy: Record<Mode, { eyebrow: string; title: string; description: string }> = {
  login: {
    eyebrow: 'Chào mừng trở lại',
    title: 'Đăng nhập EduRoom',
    description: 'Tiếp tục không gian dạy, học và đồng hành cùng nhà trường.',
  },
  register: {
    eyebrow: 'Bắt đầu miễn phí',
    title: 'Tạo tài khoản',
    description: 'Hỗ trợ Giáo viên, Học sinh và Phụ huynh trong cùng hệ sinh thái số.',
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
  const [role, setRole] = useState<RegisterRole>('TEACHER')
  const [organizationName, setOrganizationName] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [policyAccepted, setPolicyAccepted] = useState(false)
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

    if (mode === 'register' && !policyAccepted) {
      setError(
        'Vui lòng đồng ý Điều khoản sử dụng & Chính sách bảo vệ dữ liệu cá nhân (Luật BVDLCN 91/2025/QH15 & NĐ 356/2025/NĐ-CP) trước khi tạo tài khoản.',
      )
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
            <Icon name="school" size={23}  />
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
            Lịch dạy, phòng học trực tuyến, thi đánh giá, bài tập và đồng hành phụ huynh được
            đồng bộ trong cùng một không gian an toàn, minh bạch.
          </p>
          <ul>
            <li><Icon name="check_circle" size={17}  /> Điểm danh tự động &amp; bảng trắng cộng tác thời gian thực</li>
            <li><Icon name="check_circle" size={17}  /> Thi trực tuyến, giao bài và công bố điểm số minh bạch</li>
            <li><Icon name="check_circle" size={17}  /> Bảo vệ dữ liệu trẻ em theo Luật BVDLCN 91/2025/QH15</li>
          </ul>
        </div>

        <div className="auth-hero-stats">
          <article>
            <strong>4</strong>
            <span>cổng vai trò chuyên biệt</span>
          </article>
          <article>
            <strong>BR-10</strong>
            <span>đồng thuận ghi hình &amp; giám hộ</span>
          </article>
          <article>
            <strong>100%</strong>
            <span>dữ liệu đồng bộ máy chủ</span>
          </article>
        </div>

        <div className="auth-hero-glow" aria-hidden="true">
          <Icon name="auto_awesome" size={28}  />
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-mobile-brand">
            <span className="brand-mark"><Icon name="school" size={20}  /></span>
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
                    <Icon name="person" size={17}  />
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
                  <div
                    className="auth-role-toggle auth-role-toggle-3"
                    role="group"
                    aria-label="Chọn vai trò"
                  >
                    <button
                      type="button"
                      className={role === 'TEACHER' ? 'is-active' : ''}
                      onClick={() => setRole('TEACHER')}
                    >
                      <Icon name="verified_user" size={16}  /> Giáo viên
                    </button>
                    <button
                      type="button"
                      className={role === 'STUDENT' ? 'is-active' : ''}
                      onClick={() => setRole('STUDENT')}
                    >
                      <Icon name="group" size={16}  /> Học sinh
                    </button>
                    <button
                      type="button"
                      className={role === 'PARENT' ? 'is-active' : ''}
                      onClick={() => setRole('PARENT')}
                    >
                      <Icon name="handshake" size={16}  /> Phụ huynh
                    </button>
                  </div>
                </div>

                <label className="auth-field">
                  <span>Ngày sinh {role === 'STUDENT' && <em>(bắt buộc với học sinh)</em>}</span>
                  <div className="auth-input">
                    <Icon name="calendar_month" size={17}  />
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
                      <Icon name="school" size={17}  />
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
                  <Icon name="mail" size={17}  />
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
                  <Icon name="key" size={17}  />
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
                  <Icon name="lock" size={17}  />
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
                  <Icon name="lock" size={17}  />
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

            {mode === 'register' && (
              <label className="auth-policy-check">
                <input
                  type="checkbox"
                  checked={policyAccepted}
                  onChange={(event) => setPolicyAccepted(event.target.checked)}
                  required
                />
                <span>
                  Tôi đồng ý với Điều khoản sử dụng &amp; Chính sách bảo vệ dữ liệu cá nhân theo{' '}
                  <strong>Luật BVDLCN 91/2025/QH15 &amp; NĐ 356/2025/NĐ-CP</strong> (học sinh dưới
                  16 tuổi cần xác nhận của cha/mẹ hoặc người giám hộ khi ghi hình / xử lý AI).
                </span>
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
              <Icon name="arrow_forward" size={17}  />
            </button>
          </form>

          {mode === 'login' && (
            <div className="auth-demo">
              <span>Dùng nhanh tài khoản mẫu:</span>
              <div className="auth-demo-grid">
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
                <button
                  type="button"
                  onClick={() => {
                    setEmail('parent.minh@eduroom.vn')
                    setPassword('Parent123!')
                  }}
                >
                  Phụ huynh
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail('admin@eduroom.vn')
                    setPassword('Admin123!')
                  }}
                >
                  Quản trị viên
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
                <Icon name="arrow_back" size={15}  /> Quay lại đăng nhập
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
