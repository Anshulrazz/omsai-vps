export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { ensureDatabaseSeeded } = await import("@/lib/auto-seed");
    await ensureDatabaseSeeded().catch((err) => {
      console.warn("[auto-seed] Startup seed skipped:", (err as Error).message);
    });
  }
}
