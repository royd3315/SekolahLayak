import type { NextRequest } from "next/server";
import { userFromRequest } from "../../../lib/auth";
import { facilities } from "../../../lib/schools";
import { estimateRenovation, estimatorConfigured } from "../../../lib/estimator";

export async function POST(request: NextRequest) {
  if (request.headers.get("x-sekolahlayak") !== "1") {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  if (!process.env.DATABASE_URL || !estimatorConfigured()) {
    return Response.json({ error: "Layanan AI belum dikonfigurasi." }, { status: 503 });
  }
  const user = await userFromRequest(request).catch(() => null);
  if (!user) return Response.json({ error: "Silakan masuk kembali." }, { status: 401 });

  const input = await request.json().catch(() => null);
  if (!input || !facilities.includes(input.facility) ||
      typeof input.description !== "string" || input.description.trim().length < 20 ||
      input.description.length > 1500) {
    return Response.json({ error: "Pilih fasilitas dan isi deskripsi 20–1.500 karakter." }, { status: 400 });
  }

  try {
    const result = await estimateRenovation(input.facility, input.description.trim());
    if (result.error) return Response.json({ error: result.error }, { status: result.status });
    return Response.json({ estimate: result.estimate });
  } catch {
    return Response.json({ error: "Layanan AI sedang tidak tersedia." }, { status: 502 });
  }
}
