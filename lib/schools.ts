export type School = {
  id: string;
  name: string;
  region: string;
  is_remote: boolean;
  disaster_affected: boolean;
  progress: number;
};

export const demoSchools: School[] = [
  { id: "demo-1", name: "SD Contoh Wana", region: "Wilayah Contoh Barat", is_remote: true, disaster_affected: false, progress: 75 },
  { id: "demo-2", name: "SD Contoh Pesisir", region: "Wilayah Contoh Timur", is_remote: true, disaster_affected: true, progress: 40 },
  { id: "demo-3", name: "SD Contoh Lembah", region: "Wilayah Contoh Barat", is_remote: false, disaster_affected: true, progress: 100 },
];

export const facilities = ["Ruang kelas", "Toilet dan sanitasi", "Perpustakaan", "Fasilitas lain"];