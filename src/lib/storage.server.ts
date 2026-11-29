// Private Firebase Storage (Cloud Storage REST) via the service account. Server-only.
import { accessToken } from "./firestore.server";

const BUCKET = "swayamvar-280f8.firebasestorage.app";
const obj = (name: string) => `https://storage.googleapis.com/storage/v1/b/${BUCKET}/o/${encodeURIComponent(name)}`;

export async function putObject(name: string, bytes: Uint8Array, contentType: string) {
  const res = await fetch(`https://storage.googleapis.com/upload/storage/v1/b/${BUCKET}/o?uploadType=media&name=${encodeURIComponent(name)}`, {
    method: "POST",
    headers: { authorization: `Bearer ${await accessToken()}`, "content-type": contentType },
    body: bytes as unknown as BodyInit,
  });
  if (!res.ok) throw new Error(`Storage upload failed [${res.status}]: ${await res.text()}`);
}

export async function getObject(name: string): Promise<{ b64: string; mime: string } | null> {
  const res = await fetch(`${obj(name)}?alt=media`, { headers: { authorization: `Bearer ${await accessToken()}` } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Storage read failed [${res.status}]: ${await res.text()}`);
  return { b64: toB64(new Uint8Array(await res.arrayBuffer())), mime: res.headers.get("content-type") ?? "image/jpeg" };
}

export async function deleteObject(name: string) {
  const res = await fetch(obj(name), { method: "DELETE", headers: { authorization: `Bearer ${await accessToken()}` } });
  if (!res.ok && res.status !== 404) throw new Error(`Storage delete failed [${res.status}]`);
}

export function toB64(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export function fromB64(b64: string) {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}
