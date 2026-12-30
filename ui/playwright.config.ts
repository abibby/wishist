import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
    testDir: './e2e',
    fullyParallel: true,
    reporter: 'list',
    use: {
        baseURL: 'http://127.0.0.1:12346',
        reducedMotion: 'reduce',
        serviceWorkers: 'block',
    },
    projects: [
        {
            name: 'mobile',
            use: {
                ...devices['iPhone 13'],
                browserName: 'chromium',
                viewport: { width: 375, height: 667 },
                deviceScaleFactor: 2,
                isMobile: true,
                hasTouch: true,
            },
        },
        {
            name: 'desktop',
            use: {
                browserName: 'chromium',
                viewport: { width: 1280, height: 720 },
                deviceScaleFactor: 1,
                isMobile: false,
                hasTouch: false,
            },
        },
    ],
    webServer: {
        command: 'npm run dev -- --host 127.0.0.1 --port 12346 --strictPort',
        url: 'http://127.0.0.1:12346',
        reuseExistingServer: !process.env.CI,
        timeout: 30_000,
    },
})
