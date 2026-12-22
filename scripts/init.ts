import { readFileSync } from "node:fs";
import { sql } from "../lib/db";

await sql.unsafe(readFileSync("db/schema.sql", "utf8"));
console.log("Tables ready");
await sql.end();
