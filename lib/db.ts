import postgres from "postgres";

// One shared connection. prepare:false is needed for Neon's pooled URL.
export const sql = postgres(process.env.DATABASE_URL!, { prepare: false, onnotice: () => {} });
