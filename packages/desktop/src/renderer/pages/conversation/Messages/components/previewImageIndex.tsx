/**
 * @license
 * Copyright 2026 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useLayoutEffect, useRef, useState } from 'react';

/**
 * Dense preview indices for Arco `Image.PreviewGroup` (BUG-111).
 *
 * PreviewGroup only injects `_index` into `<Image>` elements reachable through its
 * own children, so images rendered inside custom components (FilePreview,
 * MessageToolGroup) fall back to a module-global uuid as their registration id.
 * The preview arrows compute `current ± 1` against `0..size-1`, so a sparse uuid
 * breaks navigation.
 *
 * This registry hands out `0..n-1` in mount order instead. Each consumer passes
 * the index explicitly (`<Image index={index} key={index} />`); Arco prefers the
 * explicit `index` (`image.js:74-77`). When an image in the middle unmounts, the
 * later entries shift down and re-render, and the keyed Image remounts so Arco's
 * memoized id is re-registered at the new dense position.
 */

type Entry = { setIndex: (index: number) => void };

type Registry = {
  register: (entry: Entry) => number;
  unregister: (entry: Entry) => void;
};

const PreviewImageIndexContext = createContext<Registry | null>(null);

export const PreviewImageIndexProvider: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const registryRef = useRef<Registry | null>(null);
  if (!registryRef.current) {
    const entries: Entry[] = [];
    registryRef.current = {
      register: (entry) => {
        entries.push(entry);
        return entries.length - 1;
      },
      unregister: (entry) => {
        const position = entries.indexOf(entry);
        if (position < 0) return;
        entries.splice(position, 1);
        for (let i = position; i < entries.length; i += 1) {
          entries[i].setIndex(i);
        }
      },
    };
  }
  return <PreviewImageIndexContext.Provider value={registryRef.current}>{children}</PreviewImageIndexContext.Provider>;
};

/**
 * Returns:
 *   - `null` when there is no provider (image is outside the message PreviewGroup),
 *   - `undefined` while the layout-effect slot is still being assigned,
 *   - a dense `0..n-1` index once assigned.
 */
export const usePreviewImageIndex = (): number | null | undefined => {
  const registry = useContext(PreviewImageIndexContext);
  const [index, setIndex] = useState<number | undefined>(undefined);
  const entryRef = useRef<Entry | null>(null);
  if (!entryRef.current) {
    entryRef.current = { setIndex };
  }
  entryRef.current.setIndex = setIndex;

  useLayoutEffect(() => {
    if (!registry) return undefined;
    const entry = entryRef.current as Entry;
    setIndex(registry.register(entry));
    return () => registry.unregister(entry);
  }, [registry]);

  if (!registry) return null;
  return index;
};
