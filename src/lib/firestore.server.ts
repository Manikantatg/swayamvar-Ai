// Server-only Firebase access over REST (firebase-admin does not run on the edge runtime).
// The service account never leaves the server; browsers never talk to Firestore directly.

type ServiceAccount = { project_id: string; client_email: string; private_key: string };
type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
export type Doc = Record<string, unknown> & { id: string };

let cached: { token: string; exp: number } | null = null;

function account(): ServiceAccount {
  const raw = process.env["FIREBASE_SERVICE_ACCOUNT"];
  if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT is not configured");
  return JSON.parse(raw) as ServiceAccount;
}

export function projectId() {
  return account().project_id;
}

const b64u = (bytes: Uint8Array) => {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const b64uStr = (s: string) => b64u(new TextEncoder().encode(s));

export async function accessToken(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.exp - 60 > now) return cached.token;
  const sa = account();
  const head = b64uStr(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64uStr(
    JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit https://www.googleapis.com/auth/devstorage.read_write",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const pem = sa.private_key.replace(/-----[^-]+-----|\s/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${head}.${claim}`)));
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${head}.${claim}.${b64u(sig)}`,
  });
  if (!res.ok) throw new Error(`Firebase auth failed [${res.status}]: ${await res.text()}`);
  const t = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: t.access_token, exp: now + t.expires_in };
  return t.access_token;
}

// ---- value encoding ----
type FsValue = Record<string, unknown>;
function enc(v: unknown): FsValue {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === "string") return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
  if (typeof v === "object") return { mapValue: { fields: encFields(v as Record<string, unknown>, true) } };
  return { stringValue: String(v) };
}
function encFields(o: Record<string, unknown>, nested = false) {
  const f: Record<string, FsValue> = {};
  // A top-level "id" is the document name, not a field; nested ids (variants, addresses) are kept.
  for (const [k, v] of Object.entries(o)) if ((nested || (k !== "id" && k !== "_updateTime")) && v !== undefined) f[k] = enc(v);
  return f;
}
function dec(v: FsValue): Json {
  if ("nullValue" in v) return null;
  if ("booleanValue" in v) return v["booleanValue"] as boolean;
  if ("integerValue" in v) return Number(v["integerValue"]);
  if ("doubleValue" in v) return Number(v["doubleValue"]);
  if ("stringValue" in v) return v["stringValue"] as string;
  if ("timestampValue" in v) return v["timestampValue"] as string;
  if ("arrayValue" in v) return (((v["arrayValue"] as { values?: FsValue[] }).values) ?? []).map(dec);
  if ("mapValue" in v) return decFields(((v["mapValue"] as { fields?: Record<string, FsValue> }).fields) ?? {});
  return null;
}
function decFields(f: Record<string, FsValue>) {
  const o: Record<string, Json> = {};
  for (const [k, v] of Object.entries(f)) o[k] = dec(v);
  return o;
}
type RawDoc = { name: string; fields?: Record<string, FsValue>; updateTime?: string };
const toDoc = (d: RawDoc): Doc & { _updateTime?: string | undefined } => ({
  ...decFields(d.fields ?? {}),
  id: d.name.split("/").pop()!,
  _updateTime: d.updateTime,
});

// ---- REST calls ----
const base = () => `https://firestore.googleapis.com/v1/projects/${projectId()}/databases/(default)/documents`;
const docName = (path: string) => `projects/${projectId()}/databases/(default)/documents/${path}`;

async function call(url: string, init: RequestInit = {}) {
  const res = await fetch(url, {
    ...init,
    headers: { authorization: `Bearer ${await accessToken()}`, "content-type": "application/json", ...(init.headers ?? {}) },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const body = await res.text();
    throw Object.assign(new Error(`Firestore request failed [${res.status}]: ${body}`), { status: res.status, body });
  }
  return res.json();
}

export async function getDoc<T = Doc>(collection: string, id: string): Promise<(T & { _updateTime?: string | undefined }) | null> {
  const d = (await call(`${base()}/${collection}/${encodeURIComponent(id)}`)) as RawDoc | null;
  return d ? (toDoc(d) as T & { _updateTime?: string | undefined }) : null;
}

export async function listDocs<T = Doc>(collection: string): Promise<T[]> {
  const out: T[] = [];
  let page = "";
  do {
    const r = (await call(`${base()}/${collection}?pageSize=300${page ? `&pageToken=${page}` : ""}`)) as
      | { documents?: RawDoc[]; nextPageToken?: string }
      | null;
    for (const d of r?.documents ?? []) out.push(toDoc(d) as T);
    page = r?.nextPageToken ?? "";
  } while (page);
  return out;
}

export async function setDoc(collection: string, id: string, data: Record<string, unknown>) {
  await call(`${base()}/${collection}/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ fields: encFields(data) }) });
}

/** Writes only if the document hasn't changed since it was read (optimistic concurrency). */
export async function setDocIfUnchanged(collection: string, id: string, data: Record<string, unknown>, updateTime?: string) {
  await call(`${base()}:commit`, {
    method: "POST",
    body: JSON.stringify({
      writes: [
        {
          update: { name: docName(`${collection}/${id}`), fields: encFields(data) },
          currentDocument: updateTime ? { updateTime } : { exists: false },
        },
      ],
    }),
  });
}

export async function deleteDoc(collection: string, id: string) {
  await call(`${base()}/${collection}/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export function newId() {
  return crypto.randomUUID();
}

// ---- Firebase Auth admin (lookup users by email / id) ----
export async function lookupUsers(by: { email?: string[]; localId?: string[] }) {
  const r = (await call(`https://identitytoolkit.googleapis.com/v1/projects/${projectId()}/accounts:lookup`, {
    method: "POST",
    body: JSON.stringify(by),
  })) as { users?: { localId: string; email?: string }[] } | null;
  return r?.users ?? [];
}
