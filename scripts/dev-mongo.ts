import { mkdirSync } from "node:fs";
import path from "node:path";
import { MongoMemoryServer } from "mongodb-memory-server";

async function main() {
  const dbPath = path.resolve(process.cwd(), ".data/mongo");
  mkdirSync(dbPath, { recursive: true });

  const server = await MongoMemoryServer.create({
    instance: {
      port: 27017,
      ip: "127.0.0.1",
      dbName: "om_sai_institute",
      dbPath,
      storageEngine: "wiredTiger",
    },
  });

  console.log(`[db:mem] MongoDB listening on ${server.getUri()} (data dir: ${dbPath})`);

  const shutdown = async () => {
    console.log("[db:mem] Shutting down...");
    await server.stop();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("[db:mem] Failed to start:", err);
  process.exit(1);
});
