import { useDialogFocus } from '../hooks/useDialogFocus'
import { Icon } from './Icon'
import type { UserRole } from '../types'

const roleGuides: { role: UserRole; title: string; summary: string }[] = [
  {
    role: 'ADMIN',
    title: 'Quản trị viên (ADMIN)',
    summary:
      'Quản lý tổ chức, môn học/khóa học, thành viên, phê duyệt liên kết phụ huynh – học sinh, cấu hình ghi hình/AI, gói thuê bao và nhật ký kiểm toán.',
  },
  {
    role: 'TEACHER',
    title: 'Giáo viên & Trợ giảng (TEACHER / ASSISTANT)',
    summary:
      'Tạo lớp học, điều phối phòng học trực tuyến (WebRTC + Bảng trắng + Điểm danh + Ghi hình), ngân hàng câu hỏi, đề thi trực tuyến, giao bài và chấm điểm.',
  },
  {
    role: 'STUDENT',
    title: 'Học sinh (STUDENT)',
    summary:
      'Tham gia lớp trực tuyến, giơ tay phát biểu, làm bài tập có đính kèm tệp, làm bài thi có đồng hồ đếm ngược lưu nháp tự động và xem bảng điểm.',
  },
  {
    role: 'PARENT',
    title: 'Phụ huynh (PARENT)',
    summary:
      'Liên kết tài khoản với con, chuyển đổi nhanh hồ sơ học sinh trên thanh công cụ, theo dõi chuyên cần/điểm số và cấp đồng thuận người giám hộ trực tuyến.',
  },
]

export function HelpModal({
  open,
  currentRole,
  onClose,
}: {
  open: boolean
  currentRole: UserRole
  onClose: () => void
}) {
  const dialogRef = useDialogFocus(open, onClose)

  if (!open) return null

  return (
    <div className="modal-overlay" onClick={onClose} role="presentation">
      <div
        ref={dialogRef}
        className="modal-card help-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <span className="modal-kicker">
              <Icon name="help" size={13}  /> Trợ giúp &amp; Hướng dẫn sử dụng
            </span>
            <h2 id="help-modal-title"> Trung tâm hỗ trợ EduRoom</h2>
            <p>Phím tắt thao tác nhanh, hướng dẫn theo vai trò và quy định bảo vệ dữ liệu cá nhân.</p>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Đóng">
            <Icon name="close" size={18}  />
          </button>
        </div>

        <section className="account-section">
          <div className="account-section-title">
            <Icon name="keyboard" size={15}  />
            <strong>Phím tắt bàn phím</strong>
          </div>
          <div className="help-shortcuts-grid">
            <div className="help-shortcut-row">
              <kbd>/</kbd>
              <span>Đặt con trỏ vào ô tìm kiếm nhanh toàn ứng dụng</span>
            </div>
            <div className="help-shortcut-row">
              <kbd>Esc</kbd>
              <span>Đóng hộp thoại, bảng thông báo hoặc trình chuyển đổi tổ chức</span>
            </div>
            <div className="help-shortcut-row">
              <kbd>Tab</kbd>
              <span>Di chuyển tuần tự giữa các trường biểu mẫu trong hộp thoại</span>
            </div>
          </div>
        </section>

        <section className="account-section">
          <div className="account-section-title">
            <Icon name="school" size={15}  />
            <strong>Hướng dẫn theo vai trò</strong>
          </div>
          <div className="help-role-list">
            {roleGuides.map((guide) => {
              const isCurrent =
                guide.role === currentRole ||
                (guide.role === 'TEACHER' && currentRole === 'ASSISTANT')
              const iconName =
                guide.role === 'ADMIN'
                  ? 'verified_user'
                  : guide.role === 'PARENT'
                    ? 'handshake'
                    : guide.role === 'STUDENT'
                      ? 'group'
                      : 'school'
              return (
                <article
                  key={guide.role}
                  className={`help-role-card ${isCurrent ? 'is-current' : ''}`}
                >
                  <div className="help-role-head">
                    <Icon name={iconName} size={15} />
                    <strong>{guide.title}</strong>
                    {isCurrent && <em>Vai trò của bạn</em>}
                  </div>
                  <p>{guide.summary}</p>
                </article>
              )
            })}
          </div>
        </section>

        <section className="account-section">
          <div className="account-section-title">
            <Icon name="balance" size={15}  />
            <strong>Pháp lý &amp; Bảo vệ dữ liệu cá nhân</strong>
          </div>
          <div className="help-legal-box">
            <p>
              <strong>Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 (Điều 24)</strong>,{' '}
              <strong>Nghị định 356/2025/NĐ-CP</strong> &amp;{' '}
              <strong>Nghị định 330/2026/NĐ-CP (Điều 60)</strong>:
            </p>
            <ul>
              <li>
                <strong>Ghi hình buổi học (BR-10):</strong> Chỉ được phép ghi hình khi tổ chức bật cờ
                cho phép và 100% thành viên tham gia buổi học có đồng thuận hợp lệ.
              </li>
              <li>
                <strong>Bảo vệ trẻ em (&lt;16 tuổi):</strong> Học sinh dưới 16 tuổi bắt buộc có đồng
                thuận của cha/mẹ hoặc người giám hộ; học sinh từ đủ 7 đến dưới 16 tuổi cần xác nhận
                đồng thuận song song của cả người giám hộ và chính học sinh.
              </li>
              <li>
                <strong>Lưu trữ &amp; Thu hồi:</strong> Bản ghi hình được tự động dọn dẹp theo chính
                sách lưu trữ của tổ chức (mặc định 365 ngày). Người dùng/giám hộ có quyền rút lại
                đồng thuận bất kỳ lúc nào tại mục <em>Tài khoản &amp; Bảo mật</em>.
              </li>
            </ul>
          </div>
        </section>

        <div className="modal-actions">
          <button type="button" className="button button-primary" onClick={onClose}>
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  )
}
