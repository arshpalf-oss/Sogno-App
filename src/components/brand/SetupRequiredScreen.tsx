import { SognoLogo, VegMark } from "./SognoBrand";

export function SetupRequiredScreen() {
  return (
    <main className="min-h-screen bg-[#FAF6F0] text-[#2A1A12] flex items-center justify-center p-6">
      <div className="w-full max-w-xl rounded-3xl border border-[#E4D8C7] bg-[#FFFDF9] p-7 sm:p-10 shadow-sm space-y-6">
        <div className="flex items-center justify-between gap-4">
          <SognoLogo />
          <VegMark label="Eggless · Pure Veg" />
        </div>

        <div className="space-y-2">
          <span className="inline-block rounded-full bg-[#FAF2E1] border border-[#E6D0A7] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#805B22]">
            Deployment Setup Required
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1A12]">
            Almost ready to serve Moradabad
          </h1>
          <p className="text-sm leading-relaxed text-[#5C4437]">
            Sogno is running safely in production fail-closed mode because no database is configured yet.
            Add your environment variables in <strong>Vercel → Project Settings → Environment Variables</strong> and redeploy.
          </p>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-[#E4D8C7] bg-[#FAF6F0] p-4 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#266044]">
              Option 1 — Live Production (MongoDB Atlas)
            </p>
            <ul className="font-mono text-xs text-[#3D2418] space-y-1">
              <li>MONGODB_URI=mongodb+srv://...</li>
              <li>SESSION_SECRET=&lt;32+ char random string&gt;</li>
              <li>TRACKING_TOKEN_SECRET=&lt;32+ char random string&gt;</li>
              <li>MEDIA_SIGNING_SECRET=&lt;32+ char random string&gt;</li>
              <li>CRON_SECRET=&lt;random string&gt;</li>
            </ul>
            <p className="text-[11px] text-[#725A4E]">
              Then run <code className="font-mono">npm run seed</code> with custom admin credentials and configure cloud storage (<code className="font-mono">STORAGE_PROVIDER=vercel_blob</code> or <code className="font-mono">cloudinary</code>).
            </p>
          </div>

          <div className="rounded-2xl border border-[#E6D0A7] bg-[#FAF2E1]/60 p-4 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#805B22]">
              Option 2 — Instant Demo Preview (No Database Yet)
            </p>
            <p className="font-mono text-xs text-[#3D2418]">
              SOGNO_ALLOW_DEMO_STORE=true
            </p>
            <p className="text-[11px] text-[#5C4437]">
              Boots the full storefront and <code className="font-mono">/admin</code> portal with seeded Moradabad demo data in ephemeral serverless memory. Do not accept real customer orders in demo mode.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
