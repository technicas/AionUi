/**
 * A bare document filename in prose (e.g. "see FEATURES.md").
 *
 * The name has no directory of its own, so existence is decided at runtime:
 * probe the candidate paths derived from the containing document / workspace
 * and only then render the normal LocalFileLink. A missing file stays plain
 * text — no underline, no click, and never a window.
 */

import { ipcBridge } from '@/common';
import React, { useEffect, useState } from 'react';
import LocalFileLink from './LocalFileLink';
import type { LocalFileLinkReference } from './markdownUtils';

type BareDocFileLinkProps = {
  name: string;
  candidates: string[];
  onOpen?: (path: string, reference?: LocalFileLinkReference) => void | Promise<void>;
  onReveal?: (path: string) => void;
};

const BareDocFileLink: React.FC<BareDocFileLinkProps> = ({ name, candidates, onOpen, onReveal }) => {
  const [reference, setReference] = useState<LocalFileLinkReference | null>(null);
  const candidateKey = candidates.join('\u0001');

  useEffect(() => {
    let cancelled = false;
    setReference(null);
    const probe = async (): Promise<void> => {
      for (const candidate of candidates) {
        try {
          // eslint-disable-next-line no-await-in-loop -- ordered candidates; stop at the first hit.
          const exists = await ipcBridge.fs.pathExists.invoke({ path: candidate });
          if (cancelled) return;
          if (exists) {
            setReference({ filePath: candidate, rawReference: name });
            return;
          }
        } catch {
          // A failed probe means "not found here"; keep looking.
        }
      }
    };
    void probe();
    return () => {
      cancelled = true;
    };
    // candidateKey captures the list; name only affects the label.
  }, [candidateKey, name]);

  if (!reference) return <>{name}</>;

  return (
    <LocalFileLink reference={reference} onOpen={onOpen} onReveal={onReveal}>
      {name}
    </LocalFileLink>
  );
};

export default BareDocFileLink;
