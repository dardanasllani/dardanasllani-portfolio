import Link from 'next/link'

export const metadata = { title: 'Not found' }

export default function NotFound() {
  return (
    <main id="surface" tabIndex={-1} className="lost">
      <div className="wrap">
        <h1 className="name">404</h1>
        <p className="readout-static" aria-hidden="true">
          <span className="ro-dot" />
          Scanning: nothing on the belt
        </p>
        <p>There is no page at this address.</p>
        <p className="actions">
          <Link className="btn" href="/">
            Back to the home page
          </Link>
        </p>
      </div>
    </main>
  )
}
