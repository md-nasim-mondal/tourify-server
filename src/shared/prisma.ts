import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { Pool } from "pg";

const rawUrl = process.env.DATABASE_URL!;
const isLocalDb =
  rawUrl.includes("localhost") ||
  rawUrl.includes("127.0.0.1") ||
  rawUrl.includes("host=/");

let poolConfig: ConstructorParameters<typeof Pool>[0];
if (isLocalDb) {
  poolConfig = { connectionString: rawUrl };
} else {
  const parsed = new URL(rawUrl);
  parsed.searchParams.delete("sslmode");
  poolConfig = {
    connectionString: parsed.toString(),
    ssl: { rejectUnauthorized: false },
  };
}

const pool = new Pool(poolConfig);
const adapter = new PrismaPg(pool);

export const prisma = new PrismaClient({
  adapter,
  log: [
    {
      emit: "event",
      level: "error",
    },
    {
      emit: "event",
      level: "warn",
    },
  ],
});
