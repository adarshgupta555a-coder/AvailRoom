import "dotenv/config";
import { createContainer } from "./container.js";

const startServer = async (): Promise<void> => {
  const { env, logger, prisma, bullMqManager, app } = createContainer();

  try {
    await prisma.$connect();
    logger.info("Database connected successfully");

    await bullMqManager.start();

    const server = app.listen(env.port, () => {
      logger.info(
        { port: env.port, environment: env.nodeEnv },
        "Server running"
      );
    });

    const shutdown = async (signal: string): Promise<void> => {
      logger.info({ signal }, "Shutdown signal received");
      server.close(async () => {
        try {
          await bullMqManager.shutdown();
          await prisma.$disconnect();
          logger.info("Database disconnected");
          process.exit(0);
        } catch (error) {
          logger.error({ err: error }, "Shutdown error");
          process.exit(1);
        }
      });
    };

    process.on("SIGTERM", () => void shutdown("SIGTERM"));
    process.on("SIGINT", () => void shutdown("SIGINT"));
  } catch (error) {
    logger.error({ err: error }, "Failed to start server");
    await prisma.$disconnect();
    process.exit(1);
  }
};

void startServer();
