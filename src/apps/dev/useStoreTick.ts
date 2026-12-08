import { useEffect, useState } from 'react';
import { onStoreChange, type Collection } from '../../data/store';

/** 스토어(localStorage/클라우드) 변경 시 리렌더를 유발하는 카운터 */
export function useStoreTick(keys?: Collection[]): number {
  const [tick, setTick] = useState(0);
  useEffect(() => onStoreChange(() => setTick(t => t + 1), keys), [keys]);
  return tick;
}

export const DEV = '#0f172a';
