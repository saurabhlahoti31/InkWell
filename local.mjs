import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
const dbPath = resolve(".mongo/data");
mkdirSync(dbPath, { recursive: true });
const rs = await MongoMemoryReplSet.create({
  binary: { version: "7.0.24", downloadDir: resolve(".mongo/bin") },
  instanceOpts: [{ dbPath, port: 27027, ip: "127.0.0.1" }],
  replSet: {
    count: 1,
    name: "inkwell",
    storageEngine: "wiredTiger",
    ip: "127.0.0.1",
  },
});
console.log(rs.getUri("inkwell"));
for (const sig of ["SIGINT", "SIGTERM"])
  process.on(sig, async () => {
    await rs.stop({ doCleanup: false });
    process.exit();
  });
