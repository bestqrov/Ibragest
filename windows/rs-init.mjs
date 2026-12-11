// Initialise le replica set local « rs0 » (nécessaire pour les transactions et la synchro).
import { MongoClient } from "mongodb";
const c = new MongoClient("mongodb://127.0.0.1:27017/?directConnection=true", { serverSelectionTimeoutMS: 60000 });
await c.connect();
const admin = c.db("admin");
try {
  await admin.command({ replSetGetStatus: 1 });
  console.log("replica set déjà initialisé");
} catch {
  await admin.command({ replSetInitiate: { _id: "rs0", members: [{ _id: 0, host: "127.0.0.1:27017" }] } });
  console.log("replica set rs0 initialisé");
}
for (let i = 0; i < 60; i++) {
  const s = await admin.command({ hello: 1 });
  if (s.isWritablePrimary) break;
  await new Promise((r) => setTimeout(r, 1000));
}
await c.close();
