import type { AuthUser, ClassItem, ParentLinkItem } from '../types'
import { Icon } from '../components/Icon'

export interface ExamsPageProps {
  user: AuthUser
  classes: ClassItem[]
  activeOrgId?: number | null
  activeChild?: ParentLinkItem | null
  search?: string
  onReloadData: () => Promise<void>
  onNotify: (message: string) => void
}

export function ExamsPage({ user, classes, activeChild }: ExamsPageProps) {
  const isStudentOrParent = user.role === 'STUDENT' || user.role === 'PARENT'

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            {user.role === 'PARENT'
              ? 'Theo dõi kỳ thi của con'
              : isStudentOrParent
                ? 'Đánh giá năng lực'
                : 'Khảo thí & Ngân hàng đề'}
          </span>
          <h1>Thi trực tuyến</h1>
          <p>
            {user.role === 'PARENT' && activeChild
              ? `Theo dõi lịch thi và kết quả bài thi của ${activeChild.studentName}.`
              : isStudentOrParent
                ? `Danh sách kỳ thi trực tuyến của ${classes.length} lớp học bạn đang theo học.`
                : 'Quản lý ngân hàng câu hỏi 5 dạng thức, tổ chức thi bấm giờ và chấm tự luận.'}
          </p>
        </div>
      </div>

      <section className="panel" style={{ padding: '32px', textAlign: 'center' }}>
        <div
          style={{
            width: '48px',
            height: '48px',
            margin: '0 auto 12px',
            borderRadius: '14px',
            display: 'grid',
            placeItems: 'center',
            background: 'var(--primary-soft)',
            color: 'var(--primary)',
          }}
        >
          <Icon name="quiz" size={22}  />
        </div>
        <strong style={{ display: 'block', fontSize: '15px', marginBottom: '6px' }}>
          Phân hệ Thi trực tuyến đã sẵn sàng kết nối
        </strong>
        <p style={{ color: 'var(--muted)', fontSize: '13px', maxWidth: '460px', margin: '0 auto' }}>
          Hỗ trợ 5 loại câu hỏi (Một đáp án, Nhiều đáp án, Đúng/Sai, Điền khuyết, Tự luận), tự động
          lưu bài mỗi 30 giây và chấm điểm trắc nghiệm tức thì.
        </p>
      </section>
    </div>
  )
}
