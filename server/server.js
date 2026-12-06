import { env, logIntegrationStatus } from "./config/env.js";
import http from "http";
import { Server as SocketIOServer } from "socket.io";
import "colors";
import connectDB from "./config/dbConfig.js";
import app from "./app.js";
import { initSocketServer } from "./sockets/socketHandler.js";
import { startScheduler, stopScheduler } from "./services/schedulerService.js";

let httpServer = null;

const bootstrap = async () => {
  try {
    logIntegrationStatus();
    await connectDB();

    httpServer = http.createServer(app);
    const io = new SocketIOServer(httpServer, {
      cors: {
        origin: env.CLIENT_URL,
        credentials: true,
      },
    });

    initSocketServer(io, app);
    startScheduler(io);

    httpServer.listen(env.PORT, () => {
      console.log(`SERVER IS RUNNING AT PORT : ${env.PORT}`.bgGreen);
    });
  } catch (error) {
    console.error(`STARTUP FAILED: ${error.message}`.bgRed);
    process.exit(1);
  }
};

const shutdown = (signal) => {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`.yellow);
  stopScheduler();
  if (httpServer) {
    httpServer.close(() => {
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled Rejection:", reason instanceof Error ? reason.message : reason);
});

process.on("uncaughtException", (err) => {
  console.error("Uncaught Exception:", err.message);
  process.exit(1);
});

bootstrap();
