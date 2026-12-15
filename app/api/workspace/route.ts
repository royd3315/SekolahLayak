import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { endSession, hashPassword, passwordMatches, startSession, userFromRequest } from "../../../lib/auth";
import { database, type ReportRow } from "../../../lib/database";
import { deletePhoto, downloadPhoto, photoStorageConfigured, uploadPhoto } from "../../../lib/cloudinary";
import { demoSchools, facilities } from "../../../lib/schools";
import { maxPhotoBytes, photoTypes } from "../../../lib/report-constraints";

const isUuid = (value: string) => /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
const problem = (error: string, status: number) => Response.json({ error }, { status });
const serializeReport = (value: ReportRow) => ({
  id: value.id, school_id: value.schoolId, facility: value.facility, description: value.description,
  created_at: value.createdAt.toISOString(), has_photo: true,
});

export async function GET(request: NextRequest) {
  if (!process.env.DATABASE_URL) {
    if (process.env.VERCEL_ENV === "production") return problem("Database produksi belum dikonfigurasi.", 503);
    return Response.json({ demo: true, schools: demoSchools, user: null });
  }
  try {
    const user = await userFromRequest(request);
    const photo = request.nextUrl.searchParams.get("photo");
    if (photo !== null) {
      if (!user) return problem("Silakan masuk.", 401);
      if (!isUuid(photo)) return problem("Foto tidak ditemukan.", 404);
      const report = await database().damageReport.findFirst({ where: { id: photo, reporterId: user.id } });
      if (!report) return problem("Foto tidak ditemukan.", 404);
      const image = await downloadPhoto(report.photoPublicId);
      const contentType = image.headers.get("content-type")?.split(";")[0];
      if (!image.ok || !contentType || !photoTypes.includes(contentType)) return problem("Foto tidak dapat dimuat.", 502);
      return new Response(image.body, { headers: {
        "Content-Type": contentType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
      } });
    }
    const schools = await database().school.findMany({ orderBy: { name: "asc" } });
    const reports = user ? await database().damageReport.findMany({ where: { reporterId: user.id },
      orderBy: { createdAt: "desc" }, take: 20 }) : [];
    return Response.json({ demo: false, user, reports: reports.map(serializeReport), schools: schools.map((school) => ({
      id: school.id, name: school.name, region: school.region, progress: school.progress,
      is_remote: school.isRemote, disaster_affected: school.disasterAffected,
    })) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return problem("Data sekolah atau foto gagal dimuat. Coba lagi.", 503);
  }
}

export async function POST(request: NextRequest) {
  if (request.headers.get("x-sekolahlayak") !== "1") return problem("Permintaan tidak valid.", 403);
  if (!process.env.DATABASE_URL) return problem("PostgreSQL belum dikonfigurasi.", 503);
  const action = request.nextUrl.searchParams.get("action");
  try {
    if (action === "logout") return await endSession(request);
    if (action === "login" || action === "register") {
      const body = await request.json().catch(() => null);
      const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
      const password = body?.password;
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          typeof password !== "string" || password.length < 12 || password.length > 128) {
        return problem("Isi email dan kata sandi 12–128 karakter.", 400);
      }
      const existing = await database().user.findUnique({ where: { email } });
      if (action === "login") {
        const valid = await passwordMatches(password, existing?.passwordHash);
        if (!existing || !valid) return problem("Email atau kata sandi tidak sesuai.", 401);
        return await startSession(request, { id: existing.id, email: existing.email });
      }
      if (existing) return problem("Email sudah terdaftar. Silakan masuk.", 409);
      const user = await database().user.create({ data: { email, passwordHash: await hashPassword(password) } });
      return await startSession(request, { id: user.id, email: user.email });
    }
    if (action !== "report") return problem("Tindakan tidak diketahui.", 400);
    const user = await userFromRequest(request);
    if (!user) return problem("Silakan masuk.", 401);
    if (!photoStorageConfigured()) return problem("Cloudinary belum dikonfigurasi.", 503);
    if (Number(request.headers.get("content-length")) > maxPhotoBytes + 64 * 1024) return problem("Foto maksimal 4 MB.", 413);
    const form = await request.formData().catch(() => null);
    const schoolId = String(form?.get("school_id") ?? "");
    const facility = String(form?.get("facility") ?? "");
    const description = String(form?.get("description") ?? "").trim();
    const photo = form?.get("photo");
    if (!isUuid(schoolId) || !facilities.includes(facility) || description.length < 20 || description.length > 1500 ||
        !(photo instanceof File) || !photoTypes.includes(photo.type) || photo.size === 0 || photo.size > maxPhotoBytes) {
      return problem("Lengkapi sekolah, fasilitas, deskripsi 20–1.500 karakter, dan foto JPG, PNG, atau WebP maksimal 4 MB.", 400);
    }
    if (!await database().school.findUnique({ where: { id: schoolId } })) return problem("Sekolah tidak ditemukan.", 404);
    const id = randomUUID();
    const assetId = "sekolahlayak/" + id;
    let report: ReportRow;
    try {
      const photoPublicId = await uploadPhoto(assetId, photo);
      report = await database().damageReport.create({ data: { id, schoolId, reporterId: user.id, facility, description, photoPublicId } });
    } catch (error) {
      // Check for a committed row before removing its photo after an uncertain write.
      const committed = await database().damageReport.findFirst({ where: { id, reporterId: user.id } });
      if (!committed) {
        await deletePhoto(assetId).catch(() => undefined);
        throw error;
      }
      report = committed;
    }
    return Response.json({ report: serializeReport(report) }, { status: 201 });
  } catch (error) {
    if ((error as { code?: string })?.code === "P2002") return problem("Email sudah terdaftar. Silakan masuk.", 409);
    return problem("Permintaan gagal diproses. Coba lagi.", 503);
  }
}
