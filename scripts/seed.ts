import path from "node:path";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { ensureDatabaseSeeded } from "../src/lib/auto-seed";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

ensureDatabaseSeeded()
  .then(async () => {
    await mongoose.disconnect();
    console.log("[seed] Completed successfully.");
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("[seed] Failed:", err);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
