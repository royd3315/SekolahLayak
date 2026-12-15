"use client";

import { useEffect, useState } from "react";

export function ReportPhoto({ photo, reportId }: {
  photo?: File;
  reportId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    let objectUrl = "";
    async function load() {
      try {
        let blob: Blob;
        if (photo) blob = photo;
        else if (reportId) {
          const result = await fetch("/api/workspace?photo=" + encodeURIComponent(reportId));
          if (!result.ok) throw new Error("Foto gagal dimuat");
          blob = await result.blob();
        } else return;
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setSource(objectUrl);
      } catch {
        if (active) setError(true);
      }
    }
    void load();
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, photo, reportId]);

  if (!photo && !reportId) return null;
  return (
    <div className="mt-3">
      <button type="button" className="text-sm font-semibold text-emerald-800 underline"
        aria-expanded={open} onClick={() => { setSource(""); setError(false); setOpen(!open); }}>
        {open ? "Tutup foto" : "Lihat foto kerusakan"}
      </button>
      {open && (error ? <p role="status">Foto gagal dimuat. Tutup dan buka lagi untuk mencoba ulang.</p> :
        source ? <img src={source} alt="Foto kerusakan yang dilampirkan pada laporan" className="mt-3 max-h-72 rounded-lg object-contain" onError={() => setError(true)} /> :
          <p role="status">Memuat foto…</p>)}
    </div>
  );
}
