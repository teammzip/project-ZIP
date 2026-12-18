import { expect, test } from '@playwright/test'

const SITE = 'ZIP – 자취생 생활 도우미'

// 검색 결과 · 브라우저 탭에 화면마다 다른 제목이 보여야 함 (공개 화면 4개)
test('공개 화면마다 고유한 탭 제목을 쓰고, 떠나면 기본 제목으로 돌아간다', async ({ page, baseURL }) => {
  await page.route('**/*', (route) => (new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort()))

  for (const [path, title] of [
    ['/terms', '이용약관 | ZIP'],
    ['/privacy', '개인정보 처리방침 | ZIP'],
    ['/signup', '회원가입 | ZIP'],
    ['/start', SITE],
  ]) {
    await page.goto(path)
    await expect(page).toHaveTitle(title)
  }

  // 화면 안에서 다른 화면으로 옮기면 이전 화면의 제목이 남지 않음
  await page.goto('/signup')
  await expect(page).toHaveTitle('회원가입 | ZIP')
  await page.getByRole('link', { name: '아이디 찾기' }).click()
  await expect(page).toHaveURL(/\/find/)
  await expect(page).toHaveTitle(SITE)
})
