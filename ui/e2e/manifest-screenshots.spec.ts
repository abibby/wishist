import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const self = {
    id: 1,
    username: 'alex',
    name: 'Alex Example',
    email: 'alex@example.test',
    avatar_url: '',
}
const friend = {
    id: 2,
    username: 'sam',
    name: 'Sam Example',
    email: 'sam@example.test',
    avatar_url: '',
}
const items = [
    {
        id: 1,
        username: 'alex',
        name: 'Cozy wool blanket',
        description: 'A warm, soft blanket for winter evenings.',
        url: 'https://example.test/blanket',
        price: 7999,
        order: 0,
    },
    {
        id: 2,
        username: 'alex',
        name: 'Ceramic coffee mug',
        description: '',
        url: '',
        price: 2400,
        order: 1,
    },
    {
        id: 3,
        username: 'alex',
        name: 'Desk plant',
        description: '',
        url: '',
        price: null,
        order: 2,
    },
]

function tokenForAlex(): string {
    const encode = (value: object) =>
        btoa(JSON.stringify(value)).replace(/=/g, '')
    const now = Math.floor(Date.now() / 1000)
    return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({
        sub: '1',
        preferred_username: 'alex',
        name: 'Alex Example',
        exp: now + 3600,
        nbf: now,
        iat: now,
        scope: '',
    })}.test`
}

async function setup(page: Page, authenticated = true) {
    await page.addInitScript(
        async ({ token }) => {
            if (!token) return
            const request = indexedDB.open('auth-tokens')
            request.onupgradeneeded = () => {
                request.result.createObjectStore('auth-tokens')
            }
            await new Promise<void>((resolve, reject) => {
                request.onerror = () => reject(request.error)
                request.onsuccess = () => {
                    const transaction = request.result.transaction(
                        'auth-tokens',
                        'readwrite',
                    )
                    transaction.objectStore('auth-tokens').put(token, 'token')
                    transaction.oncomplete = () => resolve()
                    transaction.onerror = () => reject(transaction.error)
                }
            })
        },
        { token: authenticated ? tokenForAlex() : null },
    )

    await page.route(
        url => new URL(url).pathname.startsWith('/api/'),
        async route => {
            const url = new URL(route.request().url())
            const path = url.pathname.replace(/^\/api/, '')
            let body: unknown = []

            if (path === '/user/current') body = self
            else if (path === '/user') {
                body =
                    url.searchParams.get('username') === 'sam'
                        ? [friend]
                        : [self]
            } else if (path === '/item') {
                const username = url.searchParams.get('username')
                const id = url.searchParams.get('id')
                const listedItems =
                    username === 'sam'
                        ? items.map(item => ({
                              ...item,
                              username: 'sam',
                              thinking_count: 1,
                              purchased_count: 0,
                          }))
                        : items
                body = listedItems.filter(
                    item =>
                        (username === null || item.username === username) &&
                        (id === null || item.id === Number(id)),
                )
            } else if (path === '/friend') {
                body = [
                    {
                        ...friend,
                        friend_id: friend.id,
                        last_updated: '2026-01-01T00:00:00Z',
                    },
                ]
            } else if (path === '/user-item') {
                body =
                    url.searchParams.get('item_username') === 'sam'
                        ? [{ item_username: 'sam', item_id: 1, type: 'thinking' }]
                        : []
            }
            await route.fulfill({ json: body })
        },
    )
}

async function captureManifestScreenshot(
    page: Page,
    testInfo: TestInfo,
    filename: string,
) {
    if (process.env.GENERATE_MANIFEST_SCREENSHOTS !== '1') return
    await expect(page.locator('div[class*="pageSpinnerLine"]')).toBeHidden()
    const outputDir = path.resolve('public/screenshots')
    await mkdir(outputDir, { recursive: true })
    const outputFilename = `${testInfo.project.name}_${filename}`
    await page.screenshot({
        path: path.join(outputDir, outputFilename),
        animations: 'disabled',
    })
}

test('shows the signed out home screen', async ({ page }) => {
    await setup(page, false)
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Wishist' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Login' })).toBeVisible()
})

test('renders the current wishlist', async ({ page }, testInfo) => {
    await setup(page)
    await page.goto('/list/alex')
    await expect(page.getByRole('heading', { name: 'My Wishlist' })).toBeVisible()
    await expect(page.locator('input[name="title"]').nth(0)).toHaveValue(
        'Cozy wool blanket',
    )
    await expect(page.locator('input[name="title"]').nth(1)).toHaveValue(
        'Ceramic coffee mug',
    )
    await captureManifestScreenshot(page, testInfo, 'list.png')
})

test('opens an item editor from the wishlist', async ({ page }, testInfo) => {
    await setup(page)
    await page.goto('/list/alex')
    await expect(page.locator('input[name="title"]').first()).toHaveValue(
        'Cozy wool blanket',
    )
    await page.locator('ul li').first().getByRole('button').click()
    await expect(page.getByRole('heading', { name: 'Edit item' })).toBeVisible()
    await expect(page.getByLabel('Description')).toHaveValue('A warm, soft blanket for winter evenings.')
    await captureManifestScreenshot(page, testInfo, 'list_edit.png')
})

test('shows a friend wishlist and its item details', async ({ page }, testInfo) => {
    await setup(page)
    await page.goto('/list/sam')
    await expect(page.getByRole('heading', { name: "Sam Example's Wishlist" })).toBeVisible()
    await expect(page.getByText('Cozy wool blanket')).toBeVisible()
    await captureManifestScreenshot(page, testInfo, 'list_friend.png')

    await page.getByText('Cozy wool blanket').click()
    await expect(page.getByRole('heading', { name: 'Cozy wool blanket' })).toBeVisible()
    await expect(page.getByText('A warm, soft blanket for winter evenings.')).toBeVisible()
    await captureManifestScreenshot(page, testInfo, 'list_friend_details.png')
})
