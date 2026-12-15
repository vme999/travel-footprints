import { useEffect, useState } from 'react'
import { TabBar, type TabKey } from './components/Chrome'
import { VisitSheet } from './components/VisitSheet'
import { PlaceSheet } from './components/PlaceSheet'
import { Overview } from './pages/Overview'
import { Footprints } from './pages/Footprints'
import { Records } from './pages/Records'
import { Profile } from './pages/Profile'
import type { TargetType, VisitRecord } from './types'

interface VisitSheetState {
  open: boolean
  editing: VisitRecord | null
  preset: { type: TargetType; code: string } | null
}

const CLOSED_VISIT: VisitSheetState = { open: false, editing: null, preset: null }

export default function App() {
  const [tab, setTab] = useState<TabKey>('overview')
  const [visitSheet, setVisitSheet] = useState<VisitSheetState>(CLOSED_VISIT)
  const [placeTarget, setPlaceTarget] = useState<{ type: TargetType; code: string } | null>(null)

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [tab])

  function openAdd(preset: { type: TargetType; code: string } | null = null) {
    setPlaceTarget(null)
    setVisitSheet({ open: true, editing: null, preset })
  }

  function openEdit(record: VisitRecord) {
    setPlaceTarget(null)
    setVisitSheet({ open: true, editing: record, preset: null })
  }

  return (
    <div className="app-shell">
      <div className="app-frame">
        <main className="app-main" key={tab}>
          {tab === 'overview' && <Overview onAdd={() => openAdd()} />}
          {tab === 'footprints' && (
            <Footprints onOpenPlace={(target) => setPlaceTarget(target)} />
          )}
          {tab === 'records' && <Records onEdit={openEdit} onAdd={() => openAdd()} />}
          {tab === 'profile' && <Profile />}
        </main>
        <TabBar active={tab} onChange={setTab} />
      </div>

      <VisitSheet
        open={visitSheet.open}
        editing={visitSheet.editing}
        preset={visitSheet.preset}
        onClose={() => setVisitSheet(CLOSED_VISIT)}
      />

      <PlaceSheet
        open={!!placeTarget}
        target={placeTarget}
        onClose={() => setPlaceTarget(null)}
        onEdit={openEdit}
        onAdd={(target) => openAdd(target)}
      />
    </div>
  )
}
