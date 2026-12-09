import { expect, test } from '@playwright/test'

const user = { id: '101', username: 'memo01', nickname: '폴더 검증', address: '', provider: 'email', role: 'USER', firstLogin: false }
const token = `fixture.${Buffer.from(JSON.stringify({ sid: user.id })).toString('base64url')}.token`

for (const width of [360, 1024, 1280]) {
  test(`메모 만들기 그룹에서 폴더와 메모를 만든다 (${width}px)`, async ({ page, baseURL }) => {
    const folders = [{ id: '1', name: '기존 폴더' }]
    const timestamp = new Date().toISOString()
    const draft = { id: '8', title: '가계부 초안', body: '작성 중인 내용', color: '노랑', pinned: false, checklist: false, items: [], draft: true, folderId: '1', createdAt: timestamp, updatedAt: timestamp }
    const memos = new Map([[draft.id, draft]])
    await page.setViewportSize({ width, height: 800 })
    await page.addInitScript(({ user, token }) => {
      sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
    }, { user, token })
    await page.context().route('**/*', async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      if (url.origin !== baseURL) return route.abort()
      if (!url.pathname.startsWith('/api/')) return route.continue()
      if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
      if (url.pathname === '/api/memo-folders') {
        if (request.method() === 'POST') {
          const { name } = request.postDataJSON()
          if (folders.some((folder) => folder.name === name)) {
            return route.fulfill({ status: 409, json: { message: '같은 이름의 폴더가 있어요.' } })
          }
          const folder = { id: String(folders.length + 1), name }
          folders.push(folder)
          return route.fulfill({ status: 201, json: folder })
        }
        return route.fulfill({ json: folders })
      }
      if (url.pathname === '/api/memos' && request.method() === 'POST') {
        const memo = { id: '10', createdAt: timestamp, updatedAt: timestamp, ...request.postDataJSON() }
        memos.set(memo.id, memo)
        return route.fulfill({ status: 201, json: memo })
      }
      if (url.pathname === '/api/memos') {
        expect(url.searchParams.get('includeTrash')).toBe('true')
        return route.fulfill({ json: [...memos.values()] })
      }
      if (url.pathname === '/api/memos/10' && request.method() === 'PATCH') {
        const { trashed, ...changes } = request.postDataJSON()
        const memo = { ...memos.get('10')!, ...changes }
        if (trashed === true) memo.trashedAt = timestamp
        if (trashed === false) delete memo.trashedAt
        memos.set('10', memo)
        return route.fulfill({ json: memo })
      }
      if (url.pathname === '/api/memos/trash/10' && request.method() === 'DELETE') {
        memos.delete('10')
        return route.fulfill({ status: 204 })
      }
      if (url.pathname === '/api/me/home-memos') return route.fulfill({ json: { ids: null } })
      if (url.pathname === '/api/notifications') return route.fulfill({ json: { items: [], unreadCount: 0 } })
      if (['/api/memos', '/api/events', '/api/event-categories', '/api/event-presets', '/api/notices/popups'].includes(url.pathname)) {
        return route.fulfill({ json: [] })
      }
      return route.fulfill({ status: 404, json: {} })
    })

    await page.goto('/my/memo')
    const menuButton = page.getByRole('button', { name: '메모 메뉴', exact: true })
    const menu = page.getByRole('dialog', { name: '메모 메뉴' })
    await expect(menu).toBeHidden()
    await menuButton.click()
    await expect(menuButton).toHaveAttribute('aria-expanded', 'true')
    const actions = menu.getByRole('group', { name: '메모 및 폴더 만들기' })
    const newMemo = actions.getByRole('button', { name: '+ 새 메모', exact: true })
    const newFolder = actions.getByRole('button', { name: '+ 새 폴더', exact: true })
    await expect(newMemo).toBeVisible()
    await expect(newFolder).toBeVisible()
    const memoBox = (await newMemo.boundingBox())!
    const folderBox = (await newFolder.boundingBox())!
    const actionsBox = (await actions.boundingBox())!
    expect(folderBox.y).toBe(memoBox.y)
    expect(Math.abs(folderBox.width - memoBox.width)).toBeLessThan(1)
    expect(folderBox.height).toBe(memoBox.height)
    expect(folderBox.height).toBeGreaterThanOrEqual(44)
    expect(folderBox.x).toBeGreaterThanOrEqual(memoBox.x + memoBox.width)
    expect(folderBox.x + folderBox.width).toBeLessThan(actionsBox.x + actionsBox.width)
    expect(actionsBox.x + actionsBox.width).toBeLessThanOrEqual(width)
    await menu.getByRole('button', { name: /^임시 메모/ }).click()
    await expect(page.getByRole('heading', { name: '임시 메모 1개' })).toBeVisible()
    await expect(page.getByRole('button', { name: /가계부 초안/ })).toBeVisible()

    await menuButton.click()
    await newFolder.focus()
    await newFolder.press('Enter')
    const dialog = page.getByRole('dialog', { name: '폴더 만들기' })
    const name = dialog.getByRole('textbox', { name: '폴더 이름' })
    const create = dialog.getByRole('button', { name: '만들기', exact: true })
    await expect(create).toBeDisabled()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(menuButton).toBeFocused()

    await menuButton.click()
    await newFolder.click()
    await name.fill('기존 폴더')
    await create.click()
    await expect(dialog.getByRole('alert')).toHaveText('같은 이름의 폴더가 있어요.')
    await expect(name).toHaveValue('기존 폴더')
    await name.fill('  여행 계획  ')
    await create.click()
    await expect(dialog).toBeHidden()
    await expect(page.getByRole('heading', { name: '여행 계획 0개' })).toBeVisible()
    expect(folders).toEqual([{ id: '1', name: '기존 폴더' }, { id: '2', name: '여행 계획' }])

    const memoSave = page.waitForRequest((request) => request.method() === 'POST' && request.url().endsWith('/api/memos'))
    await menuButton.click()
    await newMemo.click()
    const memoTitle = page.getByRole('textbox', { name: '메모 제목' })
    await expect(memoTitle).toBeVisible()
    expect((await memoSave).postDataJSON()).toMatchObject({ folderId: '2' })
    await memoTitle.fill('여행 준비')
    const moveToTrash = async () => {
      await page.getByRole('button', { name: '메모 삭제', exact: true }).click()
      const confirm = page.getByRole('dialog', { name: '휴지통으로 이동' })
      await confirm.getByRole('button', { name: '휴지통으로 이동', exact: true }).click()
      await expect(confirm).toBeHidden()
    }
    const openTrash = async () => {
      await menuButton.click()
      await menu.getByRole('button', { name: /^휴지통/ }).click()
      await expect(page.getByText('휴지통으로 이동한 메모는 30일 후 자동으로 영구 삭제돼요.')).toBeVisible()
    }

    await moveToTrash()
    await expect(page.getByRole('heading', { name: '여행 계획 0개' })).toBeVisible()
    await page.reload()
    await openTrash()
    const trashed = page.getByRole('article', { name: '여행 준비' })
    await trashed.getByRole('button', { name: '복원' }).click()
    await expect(page.getByText('휴지통이 비어 있어요.')).toBeVisible()

    await menuButton.click()
    await menu.getByRole('button', { name: /^여행 계획/ }).click()
    await page.getByRole('button', { name: /여행 준비/ }).click()
    await expect(memoTitle).toHaveValue('여행 준비')
    await moveToTrash()
    await openTrash()
    await trashed.getByRole('button', { name: '영구 삭제' }).click()
    const purge = page.getByRole('dialog', { name: '메모 영구 삭제' })
    await purge.getByRole('button', { name: '영구 삭제', exact: true }).click()
    await expect(page.getByText('휴지통이 비어 있어요.')).toBeVisible()
    expect(memos.has('10')).toBe(false)
  })
}
