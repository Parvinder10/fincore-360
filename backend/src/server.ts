import fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { config } from './config.js';

import { authRoutes } from './modules/auth/authRoutes.js';
import { customerRoutes } from './modules/customers/customerRoutes.js';
import { loanRoutes } from './modules/loans/loanRoutes.js';
import { repaymentRoutes } from './modules/repayments/repaymentRoutes.js';
import { transactionRoutes } from './modules/transactions/transactionRoutes.js';
import { reportRoutes } from './modules/reports/reportRoutes.js';
import { userRoutes } from './modules/users/userRoutes.js';
import { aiRoutes } from './modules/ai/aiRoutes.js';

export async function buildServer(): Promise<FastifyInstance> {
  const server = fastify({
    logger: false, // keep test/dev output clean
    disableRequestLogging: true,
  });

  // CORS
  await server.register(cors, {
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Defect-Scenario'],
  });

  // JWT
  await server.register(jwt, {
    secret: config.JWT_SECRET,
  });

  // Swagger OpenAPI documentation
  await server.register(swagger, {
    swagger: {
      info: {
        title: 'FINCORE 360 Financial Management & QA API',
        description: 'Production-ready financial API with double-entry ledger & calculations engine',
        version: '1.0.0',
      },
      host: `localhost:${config.PORT}`,
      schemes: ['http'],
      consumes: ['application/json'],
      produces: ['application/json'],
    },
  });

  await server.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: false,
    },
  });

  // Health check
  server.get('/health', async () => {
    return {
      status: 'UP',
      service: 'FINCORE 360 Core API',
      timestamp: new Date().toISOString(),
      environment: config.NODE_ENV,
    };
  });

  // Register API routes
  await server.register(authRoutes, { prefix: '/api/auth' });
  await server.register(customerRoutes, { prefix: '/api/customers' });
  await server.register(loanRoutes, { prefix: '/api/loans' });
  await server.register(repaymentRoutes, { prefix: '/api/repayments' });
  await server.register(transactionRoutes, { prefix: '/api/transactions' });
  await server.register(reportRoutes, { prefix: '/api/reports' });
  await server.register(userRoutes, { prefix: '/api/users' });
  await server.register(aiRoutes, { prefix: '/api/ai' });

  // Global Error Handler
  server.setErrorHandler((error, request, reply) => {
    const statusCode = error.statusCode || 500;
    return reply.status(statusCode).send({
      error: error.name || 'InternalServerError',
      message: error.message || 'An unexpected error occurred.',
      statusCode,
    });
  });

  return server;
}
