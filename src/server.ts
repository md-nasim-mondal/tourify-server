import { Server } from "http";
import app from "./app";
import envVars from "./config/env";
import { seedAdmin } from "./helpers/seed";
import { prisma } from "./shared/prisma";

let server: Server;

async function main() {
  try {
    const port = Number(envVars.PORT) || 5000;

    await seedAdmin();

    server = app.listen(port, "0.0.0.0", () => {
      console.info(`Tourify Server running on port ${port}`);
    });
  } catch (err) {
    console.error("Error during startup:", err);
    process.exit(1);
  }
}

const shutdown = async () => {
  if (server) {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  } else {
    await prisma.$disconnect();
    process.exit(0);
  }
};

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

main();
