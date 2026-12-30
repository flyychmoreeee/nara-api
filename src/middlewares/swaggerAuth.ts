import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';

export function swaggerBasicAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Basic ')) {
    res.setHeader('WWW-Authenticate', 'Basic realm="Swagger API Docs"');
    res.status(401).send('Unauthorized');
    return;
  }

  const base64Credentials = authHeader.slice('Basic '.length);
  const decoded = Buffer.from(base64Credentials, 'base64').toString('utf8');
  const separatorIndex = decoded.indexOf(':');

  if (separatorIndex === -1) {
    res.setHeader('WWW-Authenticate', 'Basic realm="Swagger API Docs"');
    res.status(401).send('Unauthorized');
    return;
  }

  const username = decoded.slice(0, separatorIndex);
  const password = decoded.slice(separatorIndex + 1);

  if (username !== env.swagger.user || password !== env.swagger.password) {
    res.setHeader('WWW-Authenticate', 'Basic realm="Swagger API Docs"');
    res.status(401).send('Unauthorized');
    return;
  }

  next();
}
