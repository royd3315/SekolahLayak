const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL belum dikonfigurasi.");
const database = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function seed() {
  await database.school.createMany({
    skipDuplicates: true,
    data: [
      { id: "428e1953-8b39-4a34-b735-b48fc3657561", name: "SD Contoh Wana", region: "Wilayah Contoh Barat", isRemote: true, progress: 75 },
      { id: "428e1953-8b39-4a34-b735-b48fc3657562", name: "SD Contoh Pesisir", region: "Wilayah Contoh Timur", isRemote: true, disasterAffected: true, progress: 40 },
      { id: "428e1953-8b39-4a34-b735-b48fc3657563", name: "SD Contoh Lembah", region: "Wilayah Contoh Barat", disasterAffected: true, progress: 100 },
    ],
  });
}

seed().catch(() => {
  console.error("Data contoh gagal dimasukkan. Periksa koneksi PostgreSQL dan status migrasi.");
  process.exitCode = 1;
}).finally(() => database.$disconnect());
