/* 사진을 올리기 전에 브라우저에서 줄이기.
 * 요즘 휴대폰 사진은 보통 2MB 를 넘어서, 서버의 사진 한 장 2MB 제한(ProfileFileService)에 그대로 걸려요.
 * JPEG · PNG 만 다루고, 이미 작으면(용량 · 긴 변 모두 기준 안) 원본을 그대로 돌려줘요.
 * 줄일 때는 JPEG 로 다시 저장해요(투명한 부분은 흰색, 사진 속 위치 같은 정보도 빠짐).
 * 브라우저가 사진을 못 읽으면 원본을 돌려주고, 크기 검사는 부르는 쪽 · 서버가 그대로 해요. */

/** 서버가 받는 사진 한 장 최대 크기 */
export const PHOTO_LIMIT_BYTES = 2 * 1024 * 1024
const PHOTO_TYPES = ['image/jpeg', 'image/png']

/** 긴 변이 maxSide 를 넘으면 비율을 지켜 줄인 크기 */
export function fitSize(width: number, height: number, maxSide: number) {
  const long = Math.max(width, height)
  if (!long || long <= maxSide) return { width, height }
  const scale = maxSide / long
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** 줄여야 하는지: 용량이 한도를 넘거나 긴 변이 기준보다 클 때 */
export const needsShrink = (bytes: number, width: number, height: number, maxSide: number, maxBytes: number) =>
  bytes > maxBytes || Math.max(width, height) > maxSide

/** 확장자를 .jpg 로 (다시 저장한 파일 이름) */
export const jpegName = (name: string) => (name.replace(/\.[^./\\]+$/, '') || 'photo') + '.jpg'

type Options = {
  /** 긴 변 최대 픽셀. 글 · 리뷰 사진은 1600, 글자를 읽어야 하는 고지서는 더 크게 */
  maxSide?: number
  /** 결과 최대 용량 (서버 한도보다 조금 작게) */
  maxBytes?: number
  /** 처음 JPEG 품질 (0~1). 한도를 넘으면 조금씩 낮춤 */
  quality?: number
  rotation?: 0 | 90 | 180 | 270
}

async function decode(file: File): Promise<CanvasImageSource & { width: number; height: number }> {
  if (typeof createImageBitmap === 'function') {
    // 휴대폰 사진의 회전 정보(EXIF)를 반영해서 읽음
    return createImageBitmap(file, { imageOrientation: 'from-image' })
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return Object.assign(img, { width: img.naturalWidth, height: img.naturalHeight })
  } finally {
    URL.revokeObjectURL(url)
  }
}

const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))

export async function shrinkPhoto(file: File, { maxSide = 1600, maxBytes = PHOTO_LIMIT_BYTES - 64 * 1024, quality = 0.85, rotation = 0 }: Options = {}): Promise<File> {
  if (!PHOTO_TYPES.includes(file.type) || typeof document === 'undefined') return file
  let image: Awaited<ReturnType<typeof decode>> | undefined
  try {
    image = await decode(file)
    if (!rotation && !needsShrink(file.size, image.width, image.height, maxSide, maxBytes)) return file
    const quarterTurn = rotation === 90 || rotation === 270
    let side = maxSide
    // 품질을 0.1 씩 낮추고, 그래도 크면 긴 변을 20% 씩 줄여 다시 (최대 8번)
    for (let tries = 0, q = quality; tries < 8; tries++) {
      const { width, height } = fitSize(image.width, image.height, side)
      const canvas = document.createElement('canvas')
      canvas.width = quarterTurn ? height : width
      canvas.height = quarterTurn ? width : height
      const ctx = canvas.getContext('2d')
      if (!ctx) return file
      ctx.fillStyle = '#fff' // PNG 의 투명한 부분이 검게 나오지 않게
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.translate(canvas.width / 2, canvas.height / 2)
      ctx.rotate(rotation * Math.PI / 180)
      ctx.drawImage(image, -width / 2, -height / 2, width, height)
      const blob = await toJpeg(canvas, q)
      if (!blob) return file
      if (blob.size <= maxBytes) {
        // 다시 저장한 게 오히려 크고 원본이 한도 안이면 원본을 씀
        if (!rotation && blob.size >= file.size && file.size <= maxBytes) return file
        return new File([blob], jpegName(file.name), { type: 'image/jpeg', lastModified: Date.now() })
      }
      if (q > 0.6) q = Math.round((q - 0.1) * 100) / 100
      else side = Math.round(side * 0.8)
    }
    return file
  } catch {
    return file
  } finally {
    if (image && 'close' in image && typeof image.close === 'function') image.close() // ImageBitmap 메모리 바로 돌려주기
  }
}
