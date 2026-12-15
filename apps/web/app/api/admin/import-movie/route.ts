import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_BYTES = 2 * 1024 * 1024 * 1024;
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

export async function POST(request: Request) {
  let stage = "validating request";
  try {
    const authHeader = request.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!token) return Response.json({ error: "Please sign in again." }, { status: 401 });
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !anonKey) return Response.json({ error: "Storage is not configured." }, { status: 500 });

    const authClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: { user }, error: authError } = await authClient.auth.getUser(token);
    if (authError || !user || user.app_metadata?.role !== "owner" && user.app_metadata?.role !== "admin") return Response.json({ error: "Owner permission required." }, { status: 403 });

    const body = await request.json() as { url?: string; fileName?: string };
    if (!body.url || typeof body.url !== "string" || body.url.length > 4096) return Response.json({ error: "Enter a valid direct video URL." }, { status: 400 });
    const safeName = (typeof body.fileName === "string" ? body.fileName : "movie.mp4").split(/[\\/]/).pop()!.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
    const ext = safeName.match(/\.(mp4|m4v|mov|webm|mkv|avi|mpeg|mpg|ogv)$/i)?.[0]?.toLowerCase();
    if (!ext) return Response.json({ error: "The link must point to a video file with a supported extension." }, { status: 400 });

    stage = "validating source link";
    let source = await validatePublicHttpsUrl(body.url);
    let sourceResponse: Response | null = null;
    for (let hop = 0; hop <= 4; hop++) {
      stage = "connecting to source server";
      sourceResponse = await fetch(source, { redirect: "manual", signal: AbortSignal.timeout(240000) });
      if ([301, 302, 303, 307, 308].includes(sourceResponse.status)) {
        const location = sourceResponse.headers.get("location");
        await sourceResponse.body?.cancel();
        if (!location || hop === 4) throw new Error("Too many redirects or invalid redirect.");
        source = await validatePublicHttpsUrl(new URL(location, source).toString());
        continue;
      }
      break;
    }
    if (!sourceResponse?.ok || !sourceResponse.body) throw new Error("Could not download the video. Use a direct downloadable file link.");
    const contentType = (sourceResponse.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const length = Number(sourceResponse.headers.get("content-length") || 0);
    if (length > MAX_BYTES) {
      await sourceResponse.body.cancel();
      const sizeGb = (length / (1024 * 1024 * 1024)).toFixed(2);
      throw new Error(`The source file is ${sizeGb} GB. CHERA currently accepts files up to 2 GB.`);
    }
    if (contentType && !VIDEO_TYPES.has(contentType) && contentType !== "application/octet-stream" && contentType !== "binary/octet-stream") {
      await sourceResponse.body.cancel();
      throw new Error(`The source server returned Content-Type "${contentType}", which CHERA does not recognize as a video. For MKV, the expected type is video/x-matroska or video/matroska. The source may be returning a web page instead of the actual file.`);
    }

    stage = "streaming video into Supabase Storage";
    let receivedBytes = 0;
    const limitedBody = sourceResponse.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) { receivedBytes += chunk.byteLength; if (receivedBytes > MAX_BYTES) throw new Error("The video is larger than 2 GB."); controller.enqueue(chunk); }
    }));
    const mediaPath = user.id + "/" + crypto.randomUUID() + "-" + safeName;
    const uploadUrl = supabaseUrl.replace(/\/$/, "") + "/storage/v1/object/movie-media/" + mediaPath.split("/").map(encodeURIComponent).join("/");
    stage = "uploading video to Supabase Storage";
    const uploadResponse = await fetch(uploadUrl, {
      method: "POST",
      headers: { apikey: anonKey, Authorization: "Bearer " + token, "Content-Type": contentType || "application/octet-stream", "x-upsert": "false" },
      body: limitedBody,
      duplex: "half",
      signal: AbortSignal.timeout(240000)
    } as RequestInit & { duplex: "half" });
    if (!uploadResponse.ok) {
      const detail = await uploadResponse.text();
      return Response.json({ error: "Storage upload failed: " + detail.slice(0, 500) }, { status: uploadResponse.status });
    }
    return Response.json({ mediaPath, fileName: safeName, contentType });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const cause = error instanceof Error && error.cause instanceof Error ? error.cause.message : "";
    const combined = message + " " + cause;
    const isTimeout = (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) || /timed out|timeout/i.test(combined);
    const isFetchFailure = /fetch failed|network error|socket|connection reset|ECONNRESET|ETIMEDOUT|UND_ERR/i.test(combined);
    let detail = message;
    if (isTimeout) detail = "The operation timed out while " + stage + ". The source or storage server may be too slow or may have closed the connection.";
    else if (isFetchFailure) detail = "A network connection failed while " + stage + ". The remote server may have closed the connection. Try a stable direct-download URL or a smaller file.";
    console.error("[CHERA movie import]", { stage, name: error instanceof Error ? error.name : "UnknownError", message, cause });
    return Response.json({ error: detail + " (Stage: " + stage + ")" }, { status: isTimeout || isFetchFailure ? 502 : 400 });
  }
}
