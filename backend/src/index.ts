import { buildServer } from './server.js';
import { config } from './config.js';

async function start() {
  const server = await buildServer();

  try {
    const address = await server.listen({
      port: config.PORT,
      host: config.HOST,
    });
    console.log(`🚀 FINCORE 360 Backend API running at: ${address}`);
    console.log(`📖 Swagger Documentation available at: ${address}/docs`);
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
