import { NextFunction, Request, Response } from 'express';
import { AnyZodObject, ZodError } from 'zod';
import { AppError } from './errorHandler';

export function validateRequest(schema: {
  body?: AnyZodObject;
  query?: AnyZodObject;
  params?: AnyZodObject;
}) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schema.body) {
        req.body = schema.body.parse(req.body);
      }
      if (schema.query) {
        // Express 4 exposes req.query through a getter. Validate it without
        // assigning back to the read-only request property.
        schema.query.parse(req.query);
      }
      if (schema.params) {
        req.params = schema.params.parse(req.params);
      }
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        next(
          new AppError(
            'Request validation failed',
            400,
            'VALIDATION_ERROR',
            err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
          )
        );
        return;
      }
      next(err);
    }
  };
}
