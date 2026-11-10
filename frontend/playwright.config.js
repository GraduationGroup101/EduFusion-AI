import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./e2e',workers:1,timeout:30000,retries:0,reporter:'list',outputDir:'../output/playwright/phase7c',
 use:{baseURL:'http://127.0.0.1:4177',browserName:'chromium',...(process.env.BETA_TEST_BROWSER_CHANNEL?{channel:process.env.BETA_TEST_BROWSER_CHANNEL}:{}),trace:'retain-on-failure',serviceWorkers:'block'},
 webServer:{command:'npm run dev -- --host 127.0.0.1 --port 4177 --strictPort',url:'http://127.0.0.1:4177',reuseExistingServer:false}});
