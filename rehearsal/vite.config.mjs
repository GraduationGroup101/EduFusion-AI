import {mergeConfig} from '../frontend/node_modules/vite/dist/node/index.js';
import {fileURLToPath} from 'node:url';
import base from '../frontend/vite.config.js';
export default mergeConfig(base,{root:fileURLToPath(new URL('../frontend',import.meta.url)),
  server:{proxy:{'/api':{target:'http://127.0.0.1:4182',changeOrigin:true,ws:true}}}});
