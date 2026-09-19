'use client';

import { useCallback, useRef, useState } from 'react';

/**
 * useWorldUi — the small React state the world's DOM pieces need, in one place.
 * The runtime (a canvas loop, outside React) calls the returned handlers; nothing
 * here feeds back into an engine.
 */
export interface WorldUi {
  caption: string | null;
  collectCount: number;
  popKey: number;
  onCaption: (text: string | null) => void;
  onCollectArrive: (count: number) => void;
  /** Read by the end screen: how many collectibles actually landed. */
  landedRef: React.MutableRefObject<number>;
}

export function useWorldUi(): WorldUi {
  const [caption, setCaption] = useState<string | null>(null);
  const [collectCount, setCollectCount] = useState(0);
  const [popKey, setPopKey] = useState(0);
  const landedRef = useRef(0);
  const onCaption = useCallback((text: string | null) => { setCaption(text); }, []);
  const onCollectArrive = useCallback((count: number) => {
    landedRef.current = count;
    setCollectCount(count);
    setPopKey((k) => k + 1);
  }, []);
  return { caption, collectCount, popKey, onCaption, onCollectArrive, landedRef };
}
