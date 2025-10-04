import Link from "next/link";

export default function AuthCodeErrorPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#1a1a1c]">
      <div className="rounded-xl border border-white/10 bg-[#0f0f13] p-8 text-center">
        <h1 className="text-2xl font-bold text-white">Authentication Error</h1>
        <p className="mt-2 text-white/60">
          There was an error signing you in. Please try again.
        </p>
        <Link
          href="/"
          className="mt-4 inline-block rounded-lg bg-emerald-500 px-6 py-2 font-medium text-white transition-colors hover:bg-emerald-600"
        >
          Return Home
        </Link>
      </div>
    </div>
  )
}

