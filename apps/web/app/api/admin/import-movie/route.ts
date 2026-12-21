import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { createClient } from "@supabase/supabase-js";
import {
  S3Client, CreateMultipartUploadCommand, UploadPartCommand,
  CompleteMultipartUploadCommand, PutObjectCommand, PutBucketCorsCommand
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const runtime = "nodejs";
export const maxDuration = 60;
const MAX_BYTES = 2 * 1024 * 1024 * 1024;
const CHUNK_BYTES = 6 * 1024 * 1024;
const VIDEO_TYPES = new Set(["video/mp4","video/webm","video/quicktime","video/x-matroska","video/matroska","video/mpeg","video/ogg"]);

function storage() {
  const endpoint=process.env.AWS_ENDPOINT_URL;
  const region=process.env.AWS_DEFAULT_REGION;
  const accessKeyId=process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey=process.env.AWS_SECRET_ACCESS_KEY;
  const bucket=process.env.AWS_S3_BUCKET_NAME;
  if(!endpoint||!region||!accessKeyId||!secretAccessKey||!bucket) throw new Error("Railway movie storage is not configured. Check the CHERA bucket variables.");
  return {bucket,client:new S3Client({region,endpoint,forcePathStyle:false,credentials:{accessKeyId,secretAccessKey}})};
}
function isPublicAddress(address:string) {
  if(isIP(address)===4){const p=address.split(".").map(Number);return !(p[0]===0||p[0]===10||p[0]===127||p[0]>=224||(p[0]===100&&p[1]>=64&&p[1]<=127)||(p[0]===169&&p[1]===254)||(p[0]===172&&p[1]>=16&&p[1]<=31)||(p[0]===192&&p[1]===168)||(p[0]===192&&p[1]===0)||(p[0]===198&&(p[1]===18||p[1]===19))||(p[0]===192&&p[1]===88&&p[2]===99));}
  if(isIP(address)===6){const a=address.toLowerCase();if(a.startsWith("::ffff:")||a==="::"||a==="::1"||a.startsWith("fe8")||a.startsWith("fe9")||a.startsWith("fea")||a.startsWith("feb")||a.startsWith("fc")||a.startsWith("fd")||a.startsWith("ff"))return false;const first=parseInt(a.split(":")[0]||"0",16);return first>=0x2000&&first<=0x3fff;}
  return false;
}
async function validateUrl(raw:string){const url=new URL(raw);if(url.protocol!=="https:"||url.username||url.password||(url.port&&url.port!=="443"))throw new Error("Only public HTTPS direct-file links are supported.");const host=url.hostname.replace(/^\[|\]$/g,"");if(!host||host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local"))throw new Error("This address is not allowed.");const addresses=isIP(host)?[{address:host}]:await lookup(host,{all:true,verbatim:true});if(!addresses.length||addresses.some(a=>!isPublicAddress(a.address)))throw new Error("The link must point to a public internet server.");return url;}
async function sourceRange(raw:string,start:number,end:number){let source=await validateUrl(raw);for(let hop=0;hop<=4;hop++){const r=await fetch(source,{headers:{Range:`bytes=${start}-${end}`,"Accept-Encoding":"identity"},redirect:"manual",signal:AbortSignal.timeout(45000)});if([301,302,303,307,308].includes(r.status)){const location=r.headers.get("location");await r.body?.cancel();if(!location||hop===4)throw new Error("Too many redirects or invalid redirect from source.");source=await validateUrl(new URL(location,source).toString());continue;}return r;}throw new Error("Could not follow the source link.");}
async function auth(request:Request,requireAdmin=true){const h=request.headers.get("authorization")||"";const token=h.startsWith("Bearer ")?h.slice(7):"";if(!token)throw new Error("Please sign in again.");const url=process.env.NEXT_PUBLIC_SUPABASE_URL,anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;if(!url||!anon)throw new Error("Authentication is not configured.");const sb=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});const {data:{user},error}=await sb.auth.getUser(token);if(error||!user)throw new Error("Please sign in again.");if(requireAdmin&&user.app_metadata?.role!=="owner"&&user.app_metadata?.role!=="admin")throw new Error("Owner permission required.");return {user,token,url,anon,sb};}
function safeFileName(name:string){return name.split(/[\\/]/).pop()!.replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,120);}
export async function POST(request:Request){
 let stage="validating request";
 try{
  const {user}=await auth(request,true);const body=await request.json() as {action?:string;url?:string;fileName?:string;mediaPath?:string;uploadId?:string;totalBytes?:number;offset?:number;contentType?:string;parts?:{PartNumber:number;ETag:string}[]};
  const {bucket,client}=storage();
  if(body.action==="presign-put"){
   const name=safeFileName(body.fileName||"movie.mp4");const type=(body.contentType||"application/octet-stream").toLowerCase();
   if(!/\.(mp4|m4v|mov|webm|mkv|avi|mpeg|mpg|ogv)$/i.test(name)||(!VIDEO_TYPES.has(type)&&type!=="application/octet-stream"&&type!=="binary/octet-stream"))return Response.json({error:"Choose a supported video file."},{status:415});
   const origin = process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : "https://chera-production.up.railway.app";
   await client.send(new PutBucketCorsCommand({Bucket:bucket,CORSConfiguration:{CORSRules:[{AllowedOrigins:[origin],AllowedMethods:["PUT","GET","HEAD"],AllowedHeaders:["*"],ExposeHeaders:["ETag"],MaxAgeSeconds:3600}]}}));
   const key=`railway/${user.id}/${crypto.randomUUID()}-${name}`;
   const command=new PutObjectCommand({Bucket:bucket,Key:key,ContentType:type});
   const uploadUrl=await getSignedUrl(client,command,{expiresIn:900});
   return Response.json({uploadUrl,mediaPath:key});
  }
  if(body.action==="init"){
   if(!body.url||body.url.length>4096)return Response.json({error:"Enter a direct video URL."},{status:400});
   const name=safeFileName(body.fileName||"movie.mp4");if(!/\.(mp4|m4v|mov|webm|mkv|avi|mpeg|mpg|ogv)$/i.test(name))return Response.json({error:"The link must point to a supported video file."},{status:400});
   stage="checking source range support";const probe=await sourceRange(body.url,0,0);const match=(probe.headers.get("content-range")||"").match(/^bytes 0-0\/(\d+)$/i);const type=(probe.headers.get("content-type")||"application/octet-stream").split(";")[0].trim().toLowerCase();await probe.body?.cancel();
   if(probe.status!==206||!match)return Response.json({error:"This link does not support resumable byte-range downloads."},{status:422});
   const totalBytes=Number(match[1]);if(!Number.isSafeInteger(totalBytes)||totalBytes<1||totalBytes>MAX_BYTES)return Response.json({error:"The source file is invalid or exceeds CHERA's 2 GB limit."},{status:413});
   if(!VIDEO_TYPES.has(type)&&type!=="application/octet-stream"&&type!=="binary/octet-stream")return Response.json({error:`Source Content-Type "${type}" is not recognized as video.`},{status:415});
   stage="creating Railway multipart upload";const mediaPath=`railway/${user.id}/${crypto.randomUUID()}-${name}`;
   const created=await client.send(new CreateMultipartUploadCommand({Bucket:bucket,Key:mediaPath,ContentType:type}));
   if(!created.UploadId)throw new Error("Railway did not create a multipart upload session.");
   return Response.json({uploadId:created.UploadId,mediaPath,fileName:name,contentType:type,totalBytes,chunkBytes:CHUNK_BYTES,offset:0});
  }
  if(body.action==="chunk"){
   const total=Number(body.totalBytes),offset=Number(body.offset),key=body.mediaPath||"",uploadId=body.uploadId||"";
   if(!body.url||!key.startsWith(`railway/${user.id}/`)||!uploadId||!Number.isSafeInteger(total)||total<1||total>MAX_BYTES||!Number.isSafeInteger(offset)||offset<0||offset>=total)return Response.json({error:"Invalid multipart upload session."},{status:400});
   const end=Math.min(offset+CHUNK_BYTES-1,total-1);stage="downloading source chunk";const source=await sourceRange(body.url,offset,end);const expected=`bytes ${offset}-${end}/${total}`;
   if(source.status!==206||(source.headers.get("content-range")||"").toLowerCase()!==expected.toLowerCase()||!source.body){await source.body?.cancel();return Response.json({error:"Source stopped honoring byte ranges. Upload paused safely."},{status:502});}
   const bytes=new Uint8Array(await source.arrayBuffer());if(bytes.byteLength!==end-offset+1)return Response.json({error:"Source returned an incomplete chunk. Retry this chunk."},{status:502});
   stage="uploading chunk to Railway";const partNumber=Math.floor(offset/CHUNK_BYTES)+1;const result=await client.send(new UploadPartCommand({Bucket:bucket,Key:key,UploadId:uploadId,PartNumber:partNumber,Body:bytes,ContentLength:bytes.byteLength}));
   if(!result.ETag)throw new Error("Railway did not return a part checksum.");
   return Response.json({offset:end+1,totalBytes:total,complete:end+1>=total,etag:result.ETag,partNumber});
  }
  if(body.action==="complete"){
   const key=body.mediaPath||"",uploadId=body.uploadId||"",parts=body.parts||[];
   if(!key.startsWith(`railway/${user.id}/`)||!uploadId||!parts.length)return Response.json({error:"Multipart completion details are missing."},{status:400});
   stage="completing Railway multipart upload";await client.send(new CompleteMultipartUploadCommand({Bucket:bucket,Key:key,UploadId:uploadId,MultipartUpload:{Parts:parts.sort((a,b)=>a.PartNumber-b.PartNumber)}}));
   return Response.json({complete:true,mediaPath:key});
  }
  return Response.json({error:"Unknown storage action."},{status:400});
 }catch(error){const message=error instanceof Error?error.message:String(error);console.error("[CHERA Railway storage]",{stage,message});const status=/sign in again/i.test(message)?401:/permission required/i.test(message)?403:502;return Response.json({error:message+` (Stage: ${stage})`},{status});}
}
