/**
 * validate({ body, query, params }) parses each part of the request with a zod schema.
 * On success the parsed (trimmed, coerced, defaulted) values are available on `req.valid`
 * and `req.body` is replaced, so controllers never see unvalidated input.
 * On failure the ZodError is passed to the error handler, which returns a 400 with field errors.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    req.valid = {};
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      req.valid[part] = schemas[part].parse(req[part] ?? {});
    }
    if (req.valid.body) req.body = req.valid.body;
    next();
  };
}
