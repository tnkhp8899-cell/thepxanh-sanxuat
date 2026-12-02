export const CITIES: Record<string, [number, number]> = {
  'Hà Nội': [105.8542, 21.0285],
  'Bắc Ninh': [106.0763, 21.1861],
  'Hải Dương': [106.3146, 20.9373],
  'Hưng Yên': [106.0511, 20.6464],
  'Hải Phòng': [106.6881, 20.8449],
  'Vĩnh Phúc': [105.6049, 21.3089],
  'Thái Nguyên': [105.8482, 21.5942],
  'Quảng Ninh': [107.0843, 20.9599],
  'Phú Thọ': [105.4018, 21.3227],
  'Nam Định': [106.1683, 20.42],
  'Bắc Giang': [106.1946, 21.2731],
  'Ninh Bình': [105.9745, 20.2506],
}
export const DIST_KM: Record<string, number> = {
  'Hà Nội-Bắc Ninh': 32, 'Bắc Ninh-Hải Dương': 52, 'Hà Nội-Hải Dương': 58, 'Hà Nội-Hưng Yên': 64,
  'Hải Dương-Hà Nội': 58, 'Hải Dương-Hải Phòng': 45, 'Hà Nội-Hải Phòng': 105, 'Hà Nội-Vĩnh Phúc': 55,
  'Hà Nội-Thái Nguyên': 80, 'Bắc Ninh-Hưng Yên': 60, 'Hà Nội-Quảng Ninh': 150,
  'Hải Phòng-Bắc Ninh': 105, 'Hải Phòng-Hưng Yên': 95, 'Hải Phòng-Thái Nguyên': 190, 'Thái Nguyên-Vĩnh Phúc': 80, 'Hải Phòng-Quảng Ninh': 80,
  'Hải Phòng-Bắc Giang': 115, 'Hải Phòng-Nam Định': 100, 'Thái Nguyên-Phú Thọ': 130, 'Hải Phòng-Ninh Bình': 150,
}
export const distance = (a: string, b: string) => DIST_KM[`${a}-${b}`] ?? DIST_KM[`${b}-${a}`] ?? 60
export const lerp = (a: [number, number], b: [number, number], t: number): [number, number] => {
  // slight curve so routes don't look like ruler lines
  const mx = (a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.12, my = (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.12
  const u = 1 - t
  return [u * u * a[0] + 2 * u * t * mx + t * t * b[0], u * u * a[1] + 2 * u * t * my + t * t * b[1]]
}
export const curve = (a: [number, number], b: [number, number], n = 24) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n))
