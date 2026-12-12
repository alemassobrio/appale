import { useCallback, useEffect, useRef, useState } from 'react'

const POPUP_TRANSITION_MS = 220

export function usePopupTransition(
  onClose: () => void,
) {
  const [isClosing, setIsClosing] = useState(false)
  const isClosingRef = useRef(false)
  const timeoutRef = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current)
      }
    },
    [],
  )

  const close = useCallback(
    (afterClose?: () => void) => {
      if (isClosingRef.current) return
      isClosingRef.current = true
      setIsClosing(true)
      timeoutRef.current = window.setTimeout(() => {
        timeoutRef.current = null
        isClosingRef.current = false
        if (afterClose) {
          afterClose()
        } else {
          onClose()
        }
      }, POPUP_TRANSITION_MS)
    },
    [onClose],
  )

  return { isClosing, close }
}
