import { createClient } from "@supabase/supabase-js";
import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const header = request.headers.get("authorization") || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!token || !supabaseUrl || !anonKey) return Response.json({ error: "Please sign in again." }, { status: 401 });
    const supabase = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: { user }, error } = await supabase.auth.getUser(token);
    if (error || !user) return Response.json({ error: "Please sign in again." }, { status: 401 });

    const path = new URL(request.url).searchParams.get("path") || "";
    if (!path.startsWith("railway/") || path.includes("..") || path.length > 1024) return Response.json({ error: "Invalid movie path." }, { status: 400 });

    const endpoint = process.env.AWS_ENDPOINT_URL;
    const region = process.env.AWS_DEFAULT_REGION;
    const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
    const bucket = process.env.AWS_S3_BUCKET_NAME;
    if (!endpoint || !region || !accessKeyId || !secretAccessKey || !bucket) return Response.json({ error: "Railway movie storage is not configured." }, { status: 503 });

    const client = new S3Client({ region, endpoint, forcePathStyle: false, credentials: { accessKeyId, secretAccessKey } });
    const url = await getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: path }), { expiresIn: 21600 });
    return Response.json({ url, expiresIn: 21600 }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[CHERA media URL]", message);
    return Response.json({ error: "Could not prepare secure movie playback." }, { status: 502 });
  }
}
