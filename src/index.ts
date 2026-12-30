import app from './app';
import { env } from './config/env';

app.listen(env.port, () => {
  console.log(`NARA API running at http://localhost:${env.port}`);
  console.log(`Swagger Docs available at http://localhost:${env.port}/api/documentation`);
});
