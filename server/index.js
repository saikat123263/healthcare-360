import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
let pg;
let db;
let server;
async function shutdown() {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (db) await db.$disconnect();
  if (pg) await pg.stop();
}
try {
  if (!process.env.DATABASE_URL) {
    if (process.env.NODE_ENV === "production")
      throw new Error("DATABASE_URL is required in production.");
    const { default: EmbeddedPostgres } = await import("embedded-postgres");
    const dir = path.resolve(process.env.HC_DATA_DIR || "data/pg");
    const port = Number(process.env.HC_PG_PORT || 55432);
    await fs.mkdir(path.dirname(dir), { recursive: true });
    pg = new EmbeddedPostgres({
      databaseDir: dir,
      user: "hc_demo",
      password: "local_demo_only",
      port,
      persistent: true,
      autoRehydrateSymlinks: true,
      postgresFlags: ["-h", "127.0.0.1"],
      onLog: () => {},
      onError: console.error,
    });
    try {
      await fs.access(path.join(dir, "PG_VERSION"));
    } catch {
      await pg.initialise();
    }
    await pg.start();
    process.env.DATABASE_URL =
      "postgresql://hc_demo:local_demo_only@127.0.0.1:" +
      port +
      "/postgres?schema=public";
  }
  if (process.env.NODE_ENV !== "production") {
    const require = createRequire(import.meta.url);
    const cli = require.resolve("prisma/build/index.js");
    const result = spawnSync(process.execPath, [cli, "migrate", "deploy"], {
      cwd: root,
      env: process.env,
      stdio: "inherit",
    });
    if (result.status !== 0) throw new Error("Database migrations failed.");
  }
  const { PrismaClient } = await import("@prisma/client");
  db = new PrismaClient();
  await db.$connect();
  if (
    process.env.NODE_ENV !== "production" &&
    process.env.HC_SEED !== "false"
  ) {
    const { seed } = await import("./seed.js");
    await seed(db);
  }
  const { createApp, attachSockets } = await import("./app.js");
  const { Server } = await import("socket.io");
  const app = createApp(db);
  server = createServer(app);
  const io = new Server(server, { maxHttpBufferSize: 25000 });
  app.set("io", io);
  attachSockets(io, db);
  if (process.env.NODE_ENV === "production") {
    const express = (await import("express")).default;
    app.use(express.static(path.join(root, "dist")));
    app.get("*", (_req, res) =>
      res.sendFile(path.join(root, "dist/index.html")),
    );
  } else {
    const { createServer: createVite } = await import("vite");
    const vite = await createVite({
      root,
      server: { middlewareMode: true, hmr: { server } },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }
  const port = Number(process.env.PORT || 3000);
  server.listen(port, "127.0.0.1", () =>
    console.log("HealthCare 24 × 7 running at http://127.0.0.1:" + port),
  );
  for (const sig of ["SIGINT", "SIGTERM"])
    process.on(sig, () => {
      io.close();
      shutdown().finally(() => process.exit(0));
    });
} catch (e) {
  console.error(e);
  await shutdown();
  process.exit(1);
}
