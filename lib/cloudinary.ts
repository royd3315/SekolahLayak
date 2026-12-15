import { createHash } from "node:crypto";

export function photoStorageConfigured() {
  return Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
}

function signedParams(parameters: Record<string, string>) {
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!photoStorageConfigured() || !secret) throw new Error("Photo storage is unavailable");
  const values = { ...parameters, timestamp: String(Math.floor(Date.now() / 1000)) };
  const signed = Object.entries(values).sort(([a], [b]) => a.localeCompare(b))
    .map(([name, value]) => name + "=" + value).join("&");
  return { ...values, api_key: process.env.CLOUDINARY_API_KEY!, signature: createHash("sha1").update(signed + secret).digest("hex") };
}

function endpoint(action: string) {
  return `https://api.cloudinary.com/v1_1/${encodeURIComponent(process.env.CLOUDINARY_CLOUD_NAME!)}/image/${action}`;
}

export async function uploadPhoto(id: string, photo: File) {
  const data = new FormData();
  const parameters = signedParams({ public_id: id, type: "authenticated", overwrite: "false", allowed_formats: "jpg,jpeg,png,webp" });
  for (const [name, value] of Object.entries(parameters)) data.set(name, value);
  data.set("file", photo);
  const response = await fetch(endpoint("upload"), { method: "POST", body: data, signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error("Photo upload failed");
  const result = await response.json();
  if (result.public_id !== id || !["jpg", "jpeg", "png", "webp"].includes(result.format)) throw new Error("Unexpected upload result");
  return id + "." + result.format;
}

export async function deletePhoto(id: string) {
  const data = new URLSearchParams(signedParams({ public_id: id, type: "authenticated" }));
  await fetch(endpoint("destroy"), { method: "POST", body: data, signal: AbortSignal.timeout(10000) });
}

export async function downloadPhoto(reference: string) {
  const dot = reference.lastIndexOf(".");
  const parameters = signedParams({ public_id: reference.slice(0, dot), format: reference.slice(dot + 1),
    type: "authenticated", attachment: "false", expires_at: String(Math.floor(Date.now() / 1000) + 60) });
  return fetch(endpoint("download") + "?" + new URLSearchParams(parameters), {
    cache: "no-store", signal: AbortSignal.timeout(15000),
  });
}
