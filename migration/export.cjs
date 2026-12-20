const { PrismaClient } = require("@prisma/client");
const db = new PrismaClient();
async function run() {
  const data = {};
  for (const k of [
    "user",
    "category",
    "series",
    "tag",
    "post",
    "page",
    "settings",
    "message",
    "media",
    "subscriber",
  ]) {
    data[k] = await db[k].findMany(
      k === "post" ? { include: { tags: { select: { id: true } } } } : {},
    );
    console.log(k, data[k].length);
  }
  require("fs").writeFileSync(
    ".migration/records.bin",
    require("v8").serialize(data),
    { flag: "wx" },
  );
}
run().finally(() => db.$disconnect());
