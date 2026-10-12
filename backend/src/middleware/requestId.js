const { randomUUID } = require('node:crypto');
const requestId = (req, res, next) => {
  const supplied = req.get('X-Request-ID');
  req.requestId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(supplied || '') ? supplied.toLowerCase() : randomUUID();
  res.set('X-Request-ID', req.requestId);
  next();
};
module.exports = { requestId };
