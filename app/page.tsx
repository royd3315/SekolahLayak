"use client";

import { useEffect, useState, type FormEvent } from "react";
import { facilities, type School } from "../lib/schools";
import { listDemoReports, saveDemoReport } from "../lib/demo-reports";
import { ReportPhoto } from "./report-photo";
import { Input } from "../components/ui/input";
import { Button } from "../components/ui/button";
import { maxPhotoBytes, photoTypes } from "../lib/report-constraints";

const button = "action";
const panel = "panel";
type User = { id: string; email: string };
type Report = {
  id: string;
  school_id: string;
  facility: string;
  description: string;
  created_at: string;
  has_photo?: boolean;
  photo?: File;
};
type Workspace = { demo: boolean; user: User | null; schools: School[]; reports?: Report[] };

async function json<T>(response: Response): Promise<T> {
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Permintaan gagal diproses.");
  return data;
}

function post(action: string, body?: FormData | object) {
  const headers: Record<string, string> = { "x-sekolahlayak": "1" };
  if (!(body instanceof FormData) && body) headers["content-type"] = "application/json";
  return fetch("/api/workspace?action=" + action, {
    method: "POST", headers, body: body instanceof FormData ? body : body && JSON.stringify(body),
  });
}

export default function Home() {
  const [schools, setSchools] = useState<School[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [demo, setDemo] = useState<boolean | null>(null);
  const [dataError, setDataError] = useState("");
  const [session, setSession] = useState<User | null>(null);
  const [register, setRegister] = useState(false);
  const [filter, setFilter] = useState("all");
  const [region, setRegion] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const [facility, setFacility] = useState(facilities[0]);
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState("");
  const [estimate, setEstimate] = useState("");
  const [busy, setBusy] = useState(false);
  const [reports, setReports] = useState<Report[]>([]);
  const [historyError, setHistoryError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const data = await json<Workspace>(await fetch("/api/workspace", { signal: controller.signal }));
        if (controller.signal.aborted) return;
        setDemo(data.demo);
        setSchools(data.schools);
        setSession(data.user);
        setReports(data.reports ?? []);
        if (data.demo) {
          try {
            const history = await listDemoReports();
            if (!controller.signal.aborted) setReports((current) => [
              ...current, ...history.filter((item) => !current.some((entry) => entry.id === item.id)),
            ].sort((a, b) => b.created_at.localeCompare(a.created_at)));
          } catch {
            if (!controller.signal.aborted) setHistoryError("Riwayat laporan demo gagal dimuat.");
          }
        }
      } catch {
        if (!controller.signal.aborted) setDataError("Data sekolah gagal dimuat. Muat ulang halaman untuk mencoba lagi.");
      } finally {
        if (!controller.signal.aborted) setLoaded(true);
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  const visibleReports = reports;
  const matching = schools.filter((school) =>
    (filter === "all" || (filter === "remote" ? school.is_remote : school.disaster_affected)) &&
    (school.name + " " + school.region).toLocaleLowerCase("id").includes(query.trim().toLocaleLowerCase("id"))
  );
  const filtered = matching.filter((school) => !region || school.region === region);
  const regions = [...new Set(schools.map((school) => school.region))].sort();
  const chart = regions
    .map((name) => ({ name, schools: matching.filter((school) => school.region === name) }))
    .filter((entry) => entry.schools.length)
    .map((entry) => ({ name: entry.name, progress: Math.round(entry.schools.reduce((sum, school) => sum + school.progress, 0) / entry.schools.length) }));

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      const result = await json<{ user: User }>(await post(register ? "register" : "login", {
        email: form.get("email"), password: form.get("password"),
      }));
      setSession(result.user);
      try {
        const workspace = await json<Workspace>(await fetch("/api/workspace"));
        setReports((current) => {
          const history = workspace.reports ?? [];
          return [...current.filter((report) => !history.some((entry) => entry.id === report.id)), ...history];
        });
      } catch {
        setHistoryError("Riwayat laporan gagal dimuat.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Akun gagal dimuat.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await json(await post("logout"));
      setSession(null);
      setReports([]);
      setHistoryError("");
      setMessage("");
      setDescription("");
      setSelected("");
      setFacility(facilities[0]);
      setEstimate("");
    } catch {
      setMessage("Gagal keluar. Silakan coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!demo && !session) return;
    const form = event.currentTarget;
    const payload = new FormData(form);
    const photo = payload.get("photo");
    const text = description.trim();
    if (!schools.some((school) => school.id === selected) || text.length < 20 || text.length > 1500 ||
        !(photo instanceof File) || !photoTypes.includes(photo.type) ||
        photo.size < 1 || photo.size > maxPhotoBytes) {
      setMessage("Lengkapi sekolah, deskripsi 20–1.500 karakter, dan foto JPG, PNG, atau WebP maksimal 4 MB.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      let report: Report;
      if (demo) {
        const entry = { id: crypto.randomUUID(), school_id: selected, facility,
          description: text, created_at: new Date().toISOString(), photo };
        await saveDemoReport(entry);
        report = entry;
      } else {
        payload.set("school_id", selected);
        payload.set("facility", facility);
        payload.set("description", text);
        ({ report } = await json<{ report: Report }>(await post("report", payload)));
      }
      setReports((previous) => [report, ...previous.filter((entry) => entry.id !== report.id)]);
      form.reset();
      setSelected("");
      setFacility(facilities[0]);
      setDescription("");
      setEstimate("");
      setMessage(demo ? "Laporan demo tersimpan di browser ini." : "Laporan berhasil dikirim.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Laporan gagal dikirim.");
    } finally {
      setBusy(false);
    }
  }

  async function requestEstimate() {
    if (!session || description.trim().length < 20) return;
    setBusy(true);
    setEstimate("");
    setMessage("");
    try {
      const response = await fetch("/api/estimate", {
        method: "POST",
        headers: { "content-type": "application/json", "x-sekolahlayak": "1" },
        body: JSON.stringify({ facility, description }),
      });
      const result = await json<{ estimate: string }>(response);
      setEstimate(result.estimate);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Perkiraan AI gagal dibuat.");
    } finally {
      setBusy(false);
    }
  }


  return (
    <>
      <header className="site-header">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <a href="#" className="brand"><span aria-hidden="true">SL</span>SekolahLayak</a>
          <nav aria-label="Navigasi utama" className="flex items-center gap-4 text-sm font-semibold">
            <a href="#dashboard">Dasbor</a>
            <a href="#laporkan" className={button}>Laporkan Kerusakan</a>
          </nav>
        </div>
      </header>
      <main className="mx-auto grid max-w-6xl gap-7 px-5 py-8 sm:py-12">
        <section className="hero">
          <div>
            <p className="hero-kicker">Revitalisasi fasilitas sekolah</p>
            <h1>Pantau renovasi sekolah di wilayah prioritas</h1>
            <p className="mt-4 max-w-lg text-emerald-50">Ikuti progres di wilayah 3T dan daerah terdampak bencana. Laporkan fasilitas yang membutuhkan perbaikan.</p>
            <a href="#dashboard" className="hero-link">Lihat progres <span aria-hidden="true">↓</span></a>
          </div>
          <div className="hero-stats">
            <div><strong>{loaded && !dataError ? schools.length : "—"}</strong><span>Sekolah terpantau</span></div>
            <div><strong>{loaded && !dataError ? regions.length : "—"}</strong><span>Wilayah tercakup</span></div>
            <div><strong>{loaded && !dataError ? schools.filter((school) => school.progress === 100).length : "—"}</strong><span>Renovasi selesai</span></div>
          </div>
        </section>
        <section id="dashboard" className={panel}>
          <h2 className="text-2xl font-bold">Dasbor revitalisasi</h2>
          {demo && <p className="mt-2 text-sm text-emerald-800">Mode demo · Data sekolah dan wilayah bersifat fiktif.</p>}
          {!loaded && <p className="mt-2" role="status">Memuat data sekolah…</p>}
          {dataError && <p className="mt-2" role="alert">{dataError}</p>}
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <label>Cari sekolah atau wilayah
              <Input type="search" placeholder="Misalnya Pesisir" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            <label>Kategori wilayah
              <select value={filter} onChange={(event) => { setFilter(event.target.value); setRegion(""); }}>
                <option value="all">Semua kategori</option><option value="remote">Wilayah 3T</option>
                <option value="disaster">Terdampak bencana</option>
              </select>
            </label>
            <label>Wilayah
              <select value={region} onChange={(event) => setRegion(event.target.value)}>
                <option value="">Semua wilayah</option>
                {regions.map((name) => <option key={name}>{name}</option>)}
              </select>
            </label>
          </div>
          <div className="dashboard-results">
          {chart.length > 0 && <div className="region-chart">
            <h3 className="font-semibold">Rata-rata progres per wilayah</h3>
            <p className="mt-1 text-sm">Pilih batang untuk melihat daftar sekolah di wilayah tersebut.</p>
            {chart.map((entry) => <button type="button" key={entry.name}
              aria-pressed={region === entry.name} onClick={() => setRegion(region === entry.name ? "" : entry.name)}
              className="mt-3 block w-full rounded-lg bg-white p-3 text-left aria-pressed:ring-2 aria-pressed:ring-emerald-700">
              <span className="flex justify-between gap-3 text-sm"><span>{entry.name}</span><strong>{entry.progress}%</strong></span>
              <span className="mt-2 block h-2 rounded-full bg-emerald-100"><span className="block h-2 rounded-full bg-emerald-700" style={{ width: entry.progress + "%" }} /></span>
            </button>)}
          </div>}
          <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">Daftar sekolah {loaded && !dataError && <span className="count">{filtered.length}</span>}</h3>
            {(query || region || filter !== "all") && <Button type="button" variant="ghost" size="sm"
              onClick={() => { setQuery(""); setRegion(""); setFilter("all"); }}>Atur ulang filter</Button>}
          </div>
          <div className="grid gap-3 xl:grid-cols-2">
            {filtered.map((school) => <article key={school.id} className="school-card">
              <h3 className="font-bold">{school.name}</h3>
              <p className="mt-1 text-sm">{[school.region, school.is_remote && "3T", school.disaster_affected && "Terdampak bencana"].filter(Boolean).join(" · ")}</p>
              <p className="mt-2 text-sm">Progres renovasi <strong>{school.progress}%</strong></p>
              <progress className="school-progress" max={100} value={school.progress} aria-label={`Progres ${school.name}`} />
              <a href="#laporkan" className="text-sm font-semibold text-emerald-800 underline" onClick={() => setSelected(school.id)}>Laporkan kondisi</a>
            </article>)}
            {loaded && !dataError && !filtered.length && <p className="text-sm">Belum ada sekolah untuk filter ini.</p>}
          </div>
          </div>
          </div>
        </section>
        <section id="laporkan" className={panel}>
          <h2 className="text-2xl font-bold">Laporan kerusakan</h2>
          {demo && <p className="mt-2 text-sm text-slate-600">Laporan dan foto demo tersimpan di browser ini. Estimator AI tersedia setelah layanan dikonfigurasi.</p>}
          {demo === null ? <p className="mt-2 text-sm">{loaded ? "Formulir sedang tidak tersedia." : "Memuat formulir…"}</p> : !demo && !session ?
            <form onSubmit={signIn} className="mt-4 grid max-w-lg gap-4">
              <label>Email<Input name="email" type="email" required autoComplete="email" maxLength={254} /></label>
              <label>Kata sandi<Input name="password" type="password" required minLength={12} maxLength={128}
                autoComplete={register ? "new-password" : "current-password"} /></label>
              <Button disabled={busy} className={button}>{register ? "Buat akun" : "Masuk"}</Button>
              <button type="button" disabled={busy} className="justify-self-start text-sm underline"
                onClick={() => { setRegister(!register); setMessage(""); }}>
                {register ? "Sudah punya akun? Masuk" : "Belum punya akun? Daftar"}
              </button>
            </form> :
            <form onSubmit={submitReport} className="mt-4 grid max-w-2xl gap-4">
              {session && <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>{session.email}</span>
                <button type="button" disabled={busy} onClick={signOut} className="underline">Keluar</button>
              </div>}
              <fieldset disabled={busy} className="grid min-w-0 gap-4">
              <label>Sekolah<select required value={selected} onChange={(event) => setSelected(event.target.value)}>
                <option value="">Pilih sekolah</option>
                {schools.map((school) => <option key={school.id} value={school.id}>{school.name}</option>)}
              </select></label>
              <label>Fasilitas<select value={facility} onChange={(event) => { setFacility(event.target.value); setEstimate(""); }}>
                {facilities.map((name) => <option key={name}>{name}</option>)}
              </select></label>
              <label>Deskripsi kerusakan<textarea required minLength={20} maxLength={1500} rows={4}
                value={description} onChange={(event) => { setDescription(event.target.value); setEstimate(""); }} /></label>
              <label>Foto kerusakan (JPG, PNG, atau WebP · maks. 4 MB)
                <Input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required />
              </label>
              <div className="flex flex-wrap gap-3">
                <Button className={button} disabled={busy}>Kirim laporan</Button>
                {!demo && <Button type="button" variant="outline"
                  disabled={busy || description.trim().length < 20} onClick={requestEstimate}>Perkirakan dengan AI</Button>}
              </div>
              </fieldset>
              {estimate && <div className="rounded-xl bg-emerald-50 p-4" role="status">
                <h3 className="font-semibold">Perkiraan awal AI</h3>
                <p className="mt-2 whitespace-pre-wrap text-sm">{estimate}</p>
              </div>}
            </form>}
          {message && <p className="mt-4 text-sm" role="status">{message}</p>}
          {(demo || session) && (visibleReports.length > 0 || historyError) && <div className="mt-7 border-t border-emerald-900/10 pt-5">
            <h3 className="font-semibold">Riwayat laporan{demo && " demo"}</h3>
            {historyError && <p role="status">{historyError}</p>}
            <ul className="mt-3 grid gap-3">
              {visibleReports.map((report) => <li key={report.id} className="school-card">
                <div className="flex flex-wrap justify-between gap-2">
                  <strong>{schools.find((school) => school.id === report.school_id)?.name ?? "Sekolah"}</strong>
                  <time dateTime={report.created_at} className="text-sm">{report.created_at.slice(0, 10)}</time>
                </div>
                <p className="text-sm font-semibold">{report.facility}</p>
                <p className="mt-2 break-words text-sm">{report.description}</p>
                <ReportPhoto photo={report.photo} reportId={report.has_photo ? report.id : undefined} />
              </li>)}
            </ul>
          </div>}
        </section>
      </main>
      <footer className="mx-auto max-w-6xl px-5 pb-8 text-sm text-slate-600">SekolahLayak · Rodianto (T0123015)</footer>
    </>
  );
}
