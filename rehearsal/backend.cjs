// Real, unmodified Express application and configuration; no accounting stubs.
const app=require('../backend/src/index');
const {pool}=require('../backend/src/db');
const server=app.listen(4183,'127.0.0.1',()=>console.log('real Express listening 4183'));
process.on('SIGTERM',()=>server.close(async()=>{await pool.end();process.exit(0);}));
