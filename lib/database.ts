import { PrismaClient } from "@prisma/client";
import type { DamageReport } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

export type ReportRow = DamageReport;
const runtime = globalThis as typeof globalThis & { sekolahLayakDatabase?: PrismaClient };

export function database() {
  runtime.sekolahLayakDatabase ??= new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 }),
  });
  return runtime.sekolahLayakDatabase;
}
