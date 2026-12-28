import { ArrowRight, Download } from 'lucide-react';
import { FilmReveal } from '../components/MotionPrimitives';
import { TeamSection } from '../components/TeamSection';
import { RELEASE_CONFIG } from '../config/release';
import { navigate } from '../lib/router';

export function AboutPage() {
  return (
    <div className="min-h-screen bg-[#070605] pt-28 text-[#F5F2EC]">
      <div className="mx-auto max-w-[1320px] px-5 pb-20 sm:px-6 lg:px-12">
        <FilmReveal>
          <p className="font-mono text-[11.5px] tracking-[0.22em] text-[#C9AC77] uppercase">
            About Chithrika
          </p>
          <h1 className="mt-4 max-w-4xl font-serif text-[clamp(2.6rem,5.6vw,4.8rem)] font-medium leading-[1.02] text-[#FAF8F4]">
            Create. Publish. Read. Discover.
          </h1>
          <p className="mt-6 max-w-2xl text-[16.5px] leading-[1.7] text-[#C8C1B4]">
            Chithrika began as an Android-first filmmaking studio for writers, directors, and students without expensive resources. With <strong className="text-[#FAF8F4]">Chithrika Publish</strong>, it expands into a free-first encrypted digital flipbook platform where stories travel cleanly from mobile creation to browser reading.
          </p>
        </FilmReveal>

        <div className="mt-14 grid grid-cols-1 gap-6 border-y border-[#25211C] py-12 md:grid-cols-3">
          <div>
            <p className="font-mono text-[11px] tracking-[0.14em] text-[#C9AC77] uppercase">
              Privacy &amp; Encryption
            </p>
            <h2 className="mt-2 font-serif text-2xl text-[#FAF8F4]">
              AES-256-GCM before upload
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[#9E978B]">
              Books are encrypted on the creator’s device. Decryption keys travel strictly inside the URL fragment (<code className="font-mono text-[#E5CFA0]">#k=</code>), never stored with the encrypted package.
            </p>
          </div>
          <div>
            <p className="font-mono text-[11px] tracking-[0.14em] text-[#C9AC77] uppercase">
              Free-First Stack
            </p>
            <h2 className="mt-2 font-serif text-2xl text-[#FAF8F4]">
              Built for zero lock-in
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[#9E978B]">
              Lightweight frontend for Netlify paired with private encrypted storage architecture ready for Cloudflare R2 and Workers free tiers.
            </p>
          </div>
          <div>
            <p className="font-mono text-[11px] tracking-[0.14em] text-[#C9AC77] uppercase">
              No Login Barrier
            </p>
            <h2 className="mt-2 font-serif text-2xl text-[#FAF8F4]">
              Token-protected ownership
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[#9E978B]">
              Authors publish immediately without accounts and retain full edit, unpublish, and delete control using a scrypt-hashed private management token.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap gap-4">
          <button
            type="button"
            onClick={() => navigate('/publish')}
            className="inline-flex h-12 items-center gap-2 bg-[#C9AC77] px-7 text-[12.5px] font-semibold tracking-[0.06em] text-[#070605] hover:bg-[#E5CFA0]"
          >
            Publish a Book
            <ArrowRight className="h-4 w-4" />
          </button>
          <a
            href={RELEASE_CONFIG.apkUrl}
            download={RELEASE_CONFIG.apkFilename}
            rel="noopener noreferrer"
            className="inline-flex h-12 items-center gap-2 border border-[#2F2A23] px-7 text-[12.5px] font-medium text-[#FAF8F4] hover:border-[#C9AC77]"
          >
            <Download className="h-4 w-4" />
            Download Android App ({RELEASE_CONFIG.version})
          </a>
        </div>
      </div>

      <TeamSection />
    </div>
  );
}
