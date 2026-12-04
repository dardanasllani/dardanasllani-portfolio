import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-16">
      <div className="paper tear-bottom w-full max-w-[420px] px-7 pt-9 pb-14 text-center text-[14px] leading-[1.6] shadow-[0_22px_40px_-8px_rgb(0_0_0/0.55)]">
        <p className="font-dot text-[56px] font-black leading-none">404</p>
        <h1 className="wide mt-5 bg-red py-2 text-[18px] font-bold uppercase tracking-[0.16em] text-[var(--paper)]">Declined</h1>
        <p className="mt-4">No page at this address.</p>
        <hr className="my-5 border-0 border-t-[1.5px] border-dashed border-ink" />
        <Link href="/" className="wide inline-block bg-ink px-5 py-2.5 font-bold uppercase tracking-[0.06em] text-[var(--paper)] hover:bg-red">
          Back to the receipt
        </Link>
      </div>
    </main>
  )
}
