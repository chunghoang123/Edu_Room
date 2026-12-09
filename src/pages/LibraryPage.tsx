import { useMemo, useState } from 'react'
import {
  Download,
  File,
  FileText,
  Film,
  FolderPlus,
  HardDrive,
  Image,
  MoreHorizontal,
  Plus,
  Presentation,
  Search,
  Upload,
} from 'lucide-react'
import type { FileType, LibraryFile } from '../types'
import { Progress } from '../components/ui'

const fileIcons: Record<FileType, typeof FileText> = {
  pdf: FileText,
  doc: FileText,
  video: Film,
  slide: Presentation,
  image: Image,
}

const folders = ['Tất cả', 'Bài giảng', 'Đề kiểm tra', 'Video', 'Hình ảnh']

export function LibraryPage({
  files,
  onNotify,
}: {
  files: LibraryFile[]
  onNotify: (message: string) => void
}) {
  const [folder, setFolder] = useState('Tất cả')
  const [search, setSearch] = useState('')

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return files.filter((file) => {
      const matchesFolder =
        folder === 'Tất cả' ||
        (folder === 'Bài giảng' && file.type === 'pdf') ||
        (folder === 'Đề kiểm tra' && file.type === 'doc') ||
        (folder === 'Video' && file.type === 'video') ||
        (folder === 'Hình ảnh' && file.type === 'image')
      const matchesSearch = !term || file.name.toLowerCase().includes(term)
      return matchesFolder && matchesSearch
    })
  }, [files, folder, search])

  return (
    <div className="page library-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Tài nguyên giảng dạy</span>
          <h1>Kho tài liệu</h1>
          <p>Bài giảng, đề kiểm tra và học liệu được chia sẻ trong không gian EduRoom.</p>
        </div>
        <div className="heading-actions">
          <button type="button" className="button button-muted" onClick={() => onNotify('Tạo thư mục sẽ được hoàn thiện ở bước tiếp theo.')}>
            <FolderPlus size={16} /> Tạo thư mục
          </button>
          <button type="button" className="button button-primary" onClick={() => onNotify('Tải tài liệu lên sẽ được hoàn thiện khi nối storage.')}>
            <Upload size={16} /> Tải lên
          </button>
        </div>
      </div>

      <div className="library-storage panel">
        <div className="library-storage-copy">
          <span className="storage-icon storage-icon-large"><HardDrive size={18} /></span>
          <div>
            <strong>Dung lượng của không gian</strong>
            <span>3.2 GB đã dùng trên 10 GB</span>
            <Progress value={32} color="#0e7c66" />
          </div>
        </div>
        <button type="button" className="button button-small button-muted" onClick={() => onNotify('Gói lưu trữ sẽ được nâng cấp khi nối thanh toán.')}>
          <Plus size={14} /> Nâng cấp
        </button>
      </div>

      <div className="library-toolbar">
        <div className="filter-tabs filter-tabs-compact" role="group" aria-label="Lọc tài liệu">
          {folders.map((item) => (
            <button
              type="button"
              key={item}
              aria-pressed={folder === item}
              className={folder === item ? 'is-active' : ''}
              onClick={() => setFolder(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <label className="inline-search">
          <Search size={15} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Tìm tài liệu..."
            aria-label="Tìm tài liệu"
          />
        </label>
      </div>

      <div className="file-grid">
        {visible.map((file) => {
          const Icon = fileIcons[file.type]
          return (
            <article className="file-card" key={file.id}>
              <div className="file-card-top">
                <span className="file-icon" style={{ background: `${file.color}18`, color: file.color }}>
                  <Icon size={22} />
                </span>
                <div className="file-actions">
                  <button type="button" aria-label={`Tải ${file.name}`} onClick={() => onNotify(`Đã tạo liên kết tải “${file.name}”.`)}>
                    <Download size={15} />
                  </button>
                  <button type="button" aria-label={`Tùy chọn cho ${file.name}`} onClick={() => onNotify('Menu tài liệu sẽ được hoàn thiện ở bước tiếp theo.')}>
                    <MoreHorizontal size={16} />
                  </button>
                </div>
              </div>
              <div className="file-card-body">
                <span className="file-type">{file.type.toUpperCase()}</span>
                <h3>{file.name}</h3>
                <p>{file.size} <span>•</span> {file.modified}</p>
              </div>
              <div className="file-card-footer">
                <span className="file-owner">{file.owner}</span>
                <button type="button" className="text-link" onClick={() => onNotify(`Đang mở trước “${file.name}”.`)}>
                  Mở <Download size={13} />
                </button>
              </div>
            </article>
          )
        })}
      </div>

      {visible.length === 0 && (
        <div className="empty-state">
          <div className="empty-icon"><File size={22} /></div>
          <h3>Không tìm thấy tài liệu</h3>
          <p>Thử đổi thư mục hoặc từ khóa tìm kiếm.</p>
        </div>
      )}
    </div>
  )
}
