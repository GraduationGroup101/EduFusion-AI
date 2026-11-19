const express = require('express');
const cors = require('cors');
const { assertDatabaseReady } = require('./db/readiness');
const { logAccountError } = require('./lib/accountError');
const { createCorsOptions } = require('./lib/corsOrigins');
const { requireSameOrigin } = require('./middleware/csrf');
const app = express();
app.set('trust proxy', Number(process.env.TRUST_PROXY ?? ((process.env.VERCEL || process.env.RENDER) ? 1 : 0)));
app.disable('x-powered-by');
app.use(cors(createCorsOptions()));
const production = process.env.NODE_ENV === 'production';
app.use((req, res, next) => {
  res.set('X-Content-Type-Options','nosniff');
  res.set('Cache-Control','no-store');
  res.set('X-Frame-Options','DENY');
  res.set('Referrer-Policy','strict-origin-when-cross-origin');
  if (production) res.set('Strict-Transport-Security','max-age=31536000; includeSubDomains');
  next();
});
app.use(express.json({ limit: '128kb' }));
app.post('/internal/beta/database-spend/consume', require('./beta/spend/postgres').redeem);
app.post('/internal/beta/database-spend/call', require('./beta/spend/postgres').authorize);
app.post('/internal/beta/database-spend/report', require('./beta/spend/postgres').report);
app.post('/internal/beta/database-spend/complete', require('./beta/spend/postgres').complete);
app.use('/api', requireSameOrigin);
app.use('/api/beta/feedback',require('./routes/betaFeedback'));
const betaRoutes = require('./routes/beta');
app.use('/api/beta', betaRoutes.publicRouter);
app.use('/api/admin/beta', betaRoutes.adminRouter);
app.use('/api/admin/beta-reconciliation',require('./routes/betaOperator'));
app.use('/api/admin/beta-spend',require('./routes/betaSpend'));
app.use('/api/admin/beta-client',require('./routes/betaClientAdmin'));
app.use('/api/admin/beta-feedback',require('./routes/betaFeedbackAdmin'));
// Before the lecture-scribe router, whose own paths it would otherwise answer with 404.
app.use('/api/lecture-scribe/visual', require('./routes/lectureVisual'));
for (const [path, file] of Object.entries({ auth:'auth', dashboard:'dashboard', chatbot:'chatbot', admin:'admin', student:'student', 'question-generator':'questionGenerator', 'lecture-scribe':'lectureScribe' })) {
  app.use(`/api/${path}`, require(`./routes/${file}`));
}
app.use('/api/lecture-study', require('./routes/lectureStudy'));
app.use('/api/oral-exam', require('./routes/oralExam'));
app.use('/api/services', require('./routes/services'));
app.get('/api/health', (req,res) => res.json({ status:'ok', timestamp:new Date().toISOString(), revision:process.env.RENDER_GIT_COMMIT||process.env.VERCEL_GIT_COMMIT_SHA||null }));
app.get('/api/ready', async (req,res) => {
  try {
    await assertDatabaseReady();
    res.json({status:'ready'});
  } catch (error) {
    logAccountError('database_readiness', error);
    res.status(503).json({error:'Database or migrations are unavailable'});
  }
});
app.use('/api', (req,res) => res.status(404).json({error:'Endpoint not found'}));
app.use((error,req,res,next) => {
  if(res.headersSent) return next(error);
  const status = error.statusCode || error.status || 500;
  if(status>=500) console.error('Request failed:', error.code || error.name);
  return res.status(status).json({error: status===413 ? 'Request is too large' : status===400 ? 'Invalid request' : 'Something went wrong'});
});
module.exports = app;
