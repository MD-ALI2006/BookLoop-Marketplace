/**
 * Defence in depth against NoSQL operator injection: recursively removes keys that start
 * with `$` or contain `.` from the request body. (Schemas already reject unexpected shapes;
 * this catches anything that slips through a route that forgets to validate.)
 */
function strip(value) {
  if (Array.isArray(value)) return value.map(strip);
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) {
      if (key.startsWith('$') || key.includes('.')) {
        delete value[key];
      } else {
        value[key] = strip(value[key]);
      }
    }
  }
  return value;
}

export function sanitizeBody(req, _res, next) {
  if (req.body) strip(req.body);
  next();
}
