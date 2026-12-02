/** Nén ảnh chụp từ điện thoại xuống ~900px JPEG để lưu offline nhẹ nhàng. */
export function compressImage(file: File, max = 900, q = 0.6): Promise<string> {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file)
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', q))
    }
    img.onerror = rej; img.src = url
  })
}
