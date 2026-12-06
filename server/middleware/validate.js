export const validateBody = (schema) => (req, _res, next) => {
  const result = schema.parse(req.body);
  req.body = result;
  req.validatedBody = result;
  next();
};

export const validateQuery = (schema) => (req, _res, next) => {
  const result = schema.parse(req.query);
  req.validatedQuery = result;
  next();
};

export const validateParams = (schema) => (req, _res, next) => {
  const result = schema.parse(req.params);
  req.validatedParams = result;
  next();
};
