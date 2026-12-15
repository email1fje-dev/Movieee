import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 2 * 1024 * 1024 * 1024;
const CHUNK_BYTES = 6 * 1024 * 1024;
const VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime", "video/x-matroska", "video/matroska", "video/mpeg", "video/ogg"]);

function isPublicAddress(address: string) {
  if (isIP(address) === 4) {
    const p = address.split(".").map(Number);
    return !(p[0] === 0 || p[0] === 10 || p[0] === 127 || p[0] >= 224 ||
      (p[0] === 100 && p[1] >= 64 && p[1] <= 127) ||
      (p[0] === 169 && p[1] === 254) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
      (p[0] === 192 && p[1] === 168) || (p[0] === 192 && p[1] === 0) ||
      (p[0] === 198 && (p[1] === 18 || p[1] === 19)) || (p[0] === 192 && p[1] === 88 && p[2] === 99));
  }
  if (isIP(address) === 6) {
    const a = address.toLowerCase();
    if (a.startsWith("::ffff:") || a === "::" || a === "::1" || a.startsWith("fe8") || a.startsWith("fe9") || a.startsWith("fea") || a.startsWith("feb") || a.startsWith("fc") || a.startsWith("fd") || a.startsWith("ff")) return false;
    const first = parseInt(a.split(":")[0] || "0", 16);
    return first >= 0x2000 && first <= 0x3fff;
  }
  return false;
}

async function validatePublicHttpsUrl(raw: string) {
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) throw new Error("Only public HTTPS direct-file links are supported.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) throw new Error("This address is not allowed.");
  const ipType = isIP(host);
  const addresses = ipType ? [{ address: host }] : await lookup(host, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(a => !isPublicAddress(a.address))) throw new Error("The link must point to a public internet server.");
  return url;
}

async function sourceRangeResponse(rawUrl: string, start: number, end: number) {
  let source = await validatePublicHttpsUrl(rawUrl);
  for (let hop = 0; hop <= 4; hop++) {
    const response = await fetch(source, {
      method: "GET",
      headers: { Range: `bytes=${start}-${end}`, "Accept-Encoding": "identity" },
      redirect: "manual",
      signal: AbortSignal.timeout(45000)
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      await response.body?.cancel();
      if (!location || hop === 4) throw new Error("Too many redirects or invalid redirect from the source server.");
      source = await validatePublicHttpsUrl(new URL(location, source).toString());
      continue;
    }
    return response;
  }
  throw new Error("Could not follow the source download link.");
}

function getStorageEndpoint(supabaseUrl: string) {
  const parsed = new URL(supabaseUrl);
  const host = parsed.hostname.endsWith(".supabase.co")
    ? parsed.hostname.replace(/\.supabase\.co$/, ".storage.supabase.co")
    : parsed.hostname;
  return `https://${host}/storage/v1/upload/resumable`;
}

function validateTusUrl(raw: string, endpoint: string) {
  const url = new URL(raw, endpoint);
  const base = new URL(endpoint);
  if (url.origin !== base.origin || !url.pathname.startsWith("/storage/v1/upload/resumable/") || url.username || url.password) {
    throw new Error("Invalid resumable upload session.");
  }
  return url.toString();
}

async function authenticate(request: Request) {
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) throw new Error("Please sign in again.");
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) throw new Error("Storage is not configured.");
  const client = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error } = await client.auth.getUser(token);
  if (error || !user || (user.app_metadata?.role !== "owner" && user.app_metadata?.role !== "admin")) {
    throw new Error("Owner permission required.");
  }
  return { token, user, supabaseUrl, anonKey };
}

export async function POST(request: Request) {
  let stage = "validating request";
  try {
    const { token, user, supabaseUrl, anonKey } = await authenticate(request);
    const body = await request.json() as {
      action?: "init" | "chunk";
      url?: string;
      fileName?: string;
      uploadUrl?: string;
      offset?: number;
      totalBytes?: number;
      contentType?: string;
      mediaPath?: string;
    };
    const endpoint = getStorageEndpoint(supabaseUrl);

    if (body.action === "init") {
      if (!body.url || typeof body.url !== "string" || body.url.length > 4096) return Response.json({ error: "Enter a valid direct video URL." }, { status: 400 });
      const safeName = (typeof body.fileName === "string" ? body.fileName : "movie.mp4").split(/[\\/]/).pop()!.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
      if (!/\.(mp4|m4v|mov|webm|mkv|avi|mpeg|mpg|ogv)$/i.test(safeName)) return Response.json({ error: "The link must point to a video file with a supported extension." }, { status: 400 });

      stage = "checking whether the source supports resumable byte ranges";
      const probe = await sourceRangeResponse(body.url, 0, 0);
      const contentRange = probe.headers.get("content-range") || "";
      const match = contentRange.match(/^bytes 0-0\/(\d+)$/i);
      const contentType = (probe.headers.get("content-type") || "application/octet-stream").split(";")[0].trim().toLowerCase();
      await probe.body?.cancel();
      if (probe.status !== 206 || !match) {
        return Response.json({ error: "This download link does not support resumable byte-range requests. CHERA needs a direct link that supports HTTP Range to safely continue large downloads." }, { status: 422 });
      }
      const totalBytes = Number(match[1]);
      if (!Number.isSafeInteger(totalBytes) || totalBytes < 1 || totalBytes > MAX_BYTES) {
        return Response.json({ error: "The source file size is invalid or exceeds CHERA's 2 GB limit." }, { status: 413 });
      }
      if (contentType && !VIDEO_TYPES.has(contentType) && contentType !== "application/octet-stream" && contentType !== "binary/octet-stream") {
        return Response.json({ error: `The source server returned Content-Type "${contentType}", which CHERA does not recognize as a video.` }, { status: 415 });
      }

      stage = "creating a resumable Supabase Storage session";
      const mediaPath = user.id + "/" + crypto.randomUUID() + "-" + safeName;
      const metadata = [
        "bucketName " + Buffer.from("movie-media").toString("base64"),
        "objectName " + Buffer.from(mediaPath).toString("base64"),
        "contentType " + Buffer.from(contentType || "application/octet-stream").toString("base64"),
        "cacheControl " + Buffer.from("3600").toString("base64")
      ].join(",");
      const createResponse = await fetch(endpoint, {
        method: "POST",
        headers: {
          apikey: anonKey,
          Authorization: "Bearer " + token,
          "Tus-Resumable": "1.0.0",
          "Upload-Length": String(totalBytes),
          "Upload-Metadata": metadata,
          "x-upsert": "false"
        },
        signal: AbortSignal.timeout(30000)
      });
      if (createResponse.status !== 201) {
        const detail = await createResponse.text();
        if (createResponse.status === 413 || /maximum size exceeded|entitytoolarge/i.test(detail)) {
          const sizeMb = (totalBytes / 1024 / 1024).toFixed(1);
          return Response.json({
            error: `Supabase Storage rejected this ${sizeMb} MB video because it exceeds the current project's per-file upload limit. This CHERA project is on Supabase Free, which allows up to 50 MB per file. Resumable chunks do not bypass that limit. The project owner must use storage with a suitable file-size limit before importing this video.`,
            code: "STORAGE_FILE_SIZE_LIMIT",
            fileBytes: totalBytes
          }, { status: 413 });
        }
        return Response.json({ error: "Could not start resumable Storage upload: " + detail.slice(0, 400) }, { status: 502 });
      }
      const location = createResponse.headers.get("location");
      if (!location) return Response.json({ error: "Storage did not return an upload session URL." }, { status: 502 });
      const uploadUrl = validateTusUrl(location, endpoint);
      return Response.json({ uploadUrl, mediaPath, fileName: safeName, contentType, totalBytes, chunkBytes: CHUNK_BYTES, offset: 0 });
    }

    if (body.action === "chunk") {
      if (!body.url || !body.uploadUrl || !body.mediaPath || !Number.isSafeInteger(body.offset) || !Number.isSafeInteger(body.totalBytes)) {
        return Response.json({ error: "The resumable upload session is incomplete." }, { status: 400 });
      }
      const totalBytes = body.totalBytes!;
      const offset = body.offset!;
      if (totalBytes < 1 || totalBytes > MAX_BYTES || offset < 0 || offset >= totalBytes) {
        return Response.json({ error: "Invalid upload offset or file size." }, { status: 400 });
      }
      const uploadUrl = validateTusUrl(body.uploadUrl, endpoint);
      if (!body.mediaPath.startsWith(user.id + "/") || body.mediaPath.includes("..")) return Response.json({ error: "Invalid media destination." }, { status: 400 });

      stage = "checking the saved upload offset";
      const head = await fetch(uploadUrl, {
        method: "HEAD",
        headers: { apikey: anonKey, Authorization: "Bearer " + token, "Tus-Resumable": "1.0.0" },
        signal: AbortSignal.timeout(20000)
      });
      if (!head.ok) return Response.json({ error: "The saved Storage upload session is no longer available. Start the import again." }, { status: 410 });
      const storedOffset = Number(head.headers.get("upload-offset") || 0);
      if (!Number.isSafeInteger(storedOffset) || storedOffset < 0 || storedOffset > totalBytes) return Response.json({ error: "Storage returned an invalid resumable offset." }, { status: 502 });
      if (storedOffset >= totalBytes) return Response.json({ offset: totalBytes, totalBytes, complete: true, mediaPath: body.mediaPath });
      if (storedOffset !== offset) return Response.json({ offset: storedOffset, totalBytes, complete: false, resumed: true });

      const end = Math.min(offset + CHUNK_BYTES - 1, totalBytes - 1);
      stage = "downloading the next source chunk";
      const sourceResponse = await sourceRangeResponse(body.url, offset, end);
      const contentRange = sourceResponse.headers.get("content-range") || "";
      const expectedRange = `bytes ${offset}-${end}/${totalBytes}`;
      if (sourceResponse.status !== 206 || contentRange.toLowerCase() !== expectedRange.toLowerCase() || !sourceResponse.body) {
        await sourceResponse.body?.cancel();
        return Response.json({ error: "The source server stopped honoring byte ranges. The import was paused to avoid saving a corrupted video." }, { status: 502 });
      }
      const bytes = new Uint8Array(await sourceResponse.arrayBuffer());
      if (bytes.byteLength !== end - offset + 1) return Response.json({ error: "The source returned an incomplete chunk. Retry this chunk." }, { status: 502 });

      stage = "saving the chunk to Supabase Storage";
      const patch = await fetch(uploadUrl, {
        method: "PATCH",
        headers: {
          apikey: anonKey,
          Authorization: "Bearer " + token,
          "Tus-Resumable": "1.0.0",
          "Upload-Offset": String(offset),
          "Content-Type": "application/offset+octet-stream"
        },
        body: bytes,
        signal: AbortSignal.timeout(45000)
      });
      if (patch.status !== 204) {
        const detail = await patch.text();
        return Response.json({ error: "Storage could not save this chunk: " + detail.slice(0, 350) }, { status: 502 });
      }
      const nextOffset = Number(patch.headers.get("upload-offset") || end + 1);
      return Response.json({ offset: nextOffset, totalBytes, complete: nextOffset >= totalBytes, mediaPath: body.mediaPath, chunkBytes: bytes.byteLength });
    }

    return Response.json({ error: "Unknown import action." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const cause = error instanceof Error && error.cause instanceof Error ? error.cause.message : "";
    console.error("[CHERA resumable movie import]", { stage, name: error instanceof Error ? error.name : "UnknownError", message, cause });
    const status = /Please sign in again/.test(message) ? 401 : /permission required/.test(message) ? 403 : 502;
    return Response.json({ error: message + " (Stage: " + stage + ")" }, { status });
  }
}
