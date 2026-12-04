import { useEffect, useMemo, useSyncExternalStore } from 'react'
import type { DrillItem, InteractionRendererProps } from '../types'
import type { ControllerSnapshot, SessionController } from './sessionController'
import { selectRendererState } from './sessionEngine'

const BLITZ_TICK_MS = 250

export interface UseSessionResult<TItem extends DrillItem, TAnswer> {
  snapshot: ControllerSnapshot<TItem>
  /** Ready to spread into the plugin's `Renderer`; null when no item is on screen. */
  rendererProps: InteractionRendererProps<TItem, TAnswer> | null
}

/**
 * React binding for a session controller. Ticks timed sessions while `active`;
 * the deadline itself is enforced by the engine, so a paused tick never extends a blitz.
 */
export function useSession<TItem extends DrillItem, TAnswer>(
  controller: SessionController<TItem, TAnswer>,
  active: boolean,
): UseSessionResult<TItem, TAnswer> {
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot)
  const session = snapshot.session
  const timed = snapshot.status === 'active' && session !== null && session.endsAt !== null

  useEffect(() => {
    if (!timed || !active) return
    const id = window.setInterval(controller.tick, BLITZ_TICK_MS)
    return () => window.clearInterval(id)
  }, [controller, timed, active])

  const rendererProps = useMemo((): InteractionRendererProps<TItem, TAnswer> | null => {
    const view = session ? selectRendererState(session) : null
    if (!view) return null
    return {
      ...view,
      active,
      onSubmit: controller.submit,
      onRevealHint: controller.revealHint,
      onNext: controller.next,
    }
  }, [session, active, controller])

  return { snapshot, rendererProps }
}
