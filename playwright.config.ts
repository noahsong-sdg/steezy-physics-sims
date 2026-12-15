import {pageDirectory} from './scripts/output-ownership.mjs';
import {defineConfig,devices} from '@playwright/test';

const output=process.env.CI?null:pageDirectory('browser-results');
export default defineConfig({
 outputDir:output?output+'/results':'test-results',
 testDir:'./e2e',workers:1,fullyParallel:true,retries:0,timeout:120000,
 use:{reducedMotion:'reduce',baseURL:process.env.PLAYWRIGHT_BASE_URL??'http://127.0.0.1:4173',trace:'retain-on-failure',screenshot:'only-on-failure',
  launchOptions:{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}},
 reporter:[['list'],['html',{open:'never',outputFolder:output?output+'/report':'playwright-report'}]],
 projects:[{name:'desktop',use:{...devices['Desktop Chrome']}}],
 webServer:process.env.PLAYWRIGHT_BASE_URL?undefined:{command:'node scripts/browser-preview.mjs',url:'http://127.0.0.1:4173',reuseExistingServer:false},
});
