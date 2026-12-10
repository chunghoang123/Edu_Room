// Bộ bìa lớp theo palette MD3 của Stitch, chọn theo hash của khóa lớp để màu ổn định giữa các lần render.
// Gradient/accent từ backend (palette cũ) không dùng trực tiếp cho hiển thị nữa.
const MD3_COVERS = [
  { gradient: 'linear-gradient(135deg, #1d4ed8, #0037b0)', accent: '#0037b0' },
  { gradient: 'linear-gradient(135deg, #fea619, #f59e0b)', accent: '#b45309' },
  { gradient: 'linear-gradient(135deg, #a73400, #7f2500)', accent: '#a73400' },
  { gradient: 'linear-gradient(135deg, #15803d, #14532d)', accent: '#15803d' },
  { gradient: 'linear-gradient(135deg, #6056f0, #9154e7)', accent: '#6056f0' },
  { gradient: 'linear-gradient(135deg, #2e3039, #434655)', accent: '#434655' },
]

function md3CoverIndex(seed: string): number {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0
  }
  return Math.abs(hash) % MD3_COVERS.length
}

export function md3GradientFor(seed: string): string {
  return MD3_COVERS[md3CoverIndex(seed)].gradient
}

export function md3AccentFor(seed: string): string {
  return MD3_COVERS[md3CoverIndex(seed)].accent
}
