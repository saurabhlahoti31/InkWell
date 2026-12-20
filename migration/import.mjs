import { readFileSync } from "node:fs";
import { deserialize } from "node:v8";
import { MongoClient } from "mongodb";
import assert from "node:assert/strict";
const records = deserialize(readFileSync(".migration/records.bin"));
const client = new MongoClient(process.env.DATABASE_URL);
const db = client.db();
try {
  const mappings = {};
  for (const [key, items] of Object.entries(records)) {
    const name = key[0].toUpperCase() + key.slice(1);
    mappings[name] = items.map(({ id, ...doc }) => {
      if (key === "post") {
        doc.tagIds = doc.tags.map((t) => t.id);
        delete doc.tags;
      }
      if (key === "tag")
        doc.postIds = records.post
          .filter((p) => p.tags.some((t) => t.id === id))
          .map((p) => p.id);
      if (key === "subscriber") {
        id = doc.email;
        delete doc.email;
      }
      return { _id: id, ...doc };
    });
  }
  await client.withSession((session) =>
    session.withTransaction(async () => {
      for (const [k, items] of Object.entries(mappings)) {
        const collection = db.collection(k);
        assert.equal(
          await collection.countDocuments({}, { session }),
          0,
          "Target must be empty: " + k,
        );
        if (items.length) await collection.insertMany(items, { session });
      }
    }),
  );
  for (const [k, items] of Object.entries(mappings)) {
    const all = await db.collection(k).find().toArray();
    assert.equal(all.length, items.length);
    for (const item of items)
      assert.deepStrictEqual(
        all.find((d) => d._id === item._id),
        item,
      );
    console.log(k, items.length, "verified");
  }
} finally {
  await client.close();
}
