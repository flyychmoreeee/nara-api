import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { swaggerDocument } from './config/swagger';
import { errorResponse, successResponse } from './lib/response';
import { errorHandler } from './middlewares/errorHandler';
import { swaggerBasicAuth } from './middlewares/swaggerAuth';
import apiRoutes from './routes';

const app = express();

app.use(cors());
app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

// Root endpoint
app.get('/', (_req, res) => {
  successResponse(res, {
    app: 'NARA Academic Assistant API',
    runtime: 'Express.js + TypeScript (Vercel Serverless)',
    docs: '/api/documentation',
    health: '/api/ping',
  });
});

// Swagger UI (CDN assets so it works reliably on Vercel Serverless)
const swaggerOptions: swaggerUi.SwaggerUiOptions = {
  customCssUrl: 'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.17.14/swagger-ui.min.css',
  customJs: [
    'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.17.14/swagger-ui-bundle.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.17.14/swagger-ui-standalone-preset.min.js',
  ],
};

app.use(
  '/api/documentation',
  swaggerBasicAuth,
  swaggerUi.serve,
  swaggerUi.setup(swaggerDocument, swaggerOptions)
);

// API Routes
app.use('/api', apiRoutes);

// 404 Handler
app.use((_req, res) => {
  errorResponse(res, 'Endpoint not found', 404);
});

// Global Error Handler
app.use(errorHandler);

export default app;
