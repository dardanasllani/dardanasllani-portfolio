import { portfolio } from '@/lib/content'
import { Slot } from '@/components/receipt/slot'
import { Receipt } from '@/components/receipt/receipt'
import { Stub } from '@/components/receipt/stub'
import { PaperBody } from '@/components/receipt/body'

export default function HomePage() {
  return (
    <>
      <Slot email={portfolio.profile.email} />
      <main id="content" className="frame grid pb-24 lg:grid-cols-[minmax(0,680px)_1fr] print:block print:p-0">
        <Receipt {...portfolio} />
        <Stub profile={portfolio.profile} />
      </main>
      <PaperBody />
    </>
  )
}
