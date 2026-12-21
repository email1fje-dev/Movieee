import { ArrowLeft, ArrowUpRight, Smartphone } from "lucide-react";

export default function Download() {
  return (
    <main className="cheraDownloadPage">
      <a className="cheraDownloadBack" href="/"><ArrowLeft size={16} /> Back to CHERA</a>
      <section className="cheraDownloadCard">
        <span className="cheraDownloadIcon"><Smartphone size={32} /></span>
        <span className="cheraDownloadEyebrow">CHERA · MOBILE</span>
        <h1>Good things take a little time.</h1>
        <p>The CHERA mobile app for Android and iOS is in development. Until launch, you can enjoy the full community experience in your browser.</p>
        <span className="cheraDownloadSoon">COMING SOON</span>
        <a className="cheraLandingPrimary" href="/community">Open the web app <ArrowUpRight size={16} /></a>
      </section>
    </main>
  );
}
