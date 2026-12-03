import {defineConfig,devices} from '@playwright/test';

export default defineConfig({
 testDir:'./e2e',workers:2,fullyParallel:true,retries:0,timeout:120000,
 use:{reducedMotion:'reduce',baseURL:process.env.PLAYWRIGHT_BASE_URL??'http://127.0.0.1:4173',trace:'retain-on-failure',screenshot:'only-on-failure',
  launchOptions:{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}},
 reporter:[['list'],['html',{open:'never'}]],
 projects:[{name:'desktop',use:{...devices['Desktop Chrome']}},{name:'phone',testIgnore:['**/rust-particles.spec.ts','**/release-lifecycle.spec.ts','**/documentation-library.spec.ts','**/salamander-reference.spec.ts'],use:{...devices['iPhone 13'],deviceScaleFactor:1,defaultBrowserType:'chromium'}}],
 webServer:process.env.PLAYWRIGHT_BASE_URL?undefined:{command:'npm exec vite -- preview --host 127.0.0.1 --port 4173 --strictPort',url:'http://127.0.0.1:4173',reuseExistingServer:false},
});
