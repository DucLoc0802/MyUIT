'use client';

import Image from 'next/image';
import { useState } from 'react';
import type { StudyResource } from '@/config/study-resources';

export function StudyResourceLogo({ logo }: { logo: StudyResource['logo'] }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="study-resource-logo" aria-hidden="true">
      {logo.kind === 'image' && !failed ? (
        <Image
          src={logo.src}
          width={logo.width}
          height={logo.height}
          sizes="112px"
          alt=""
          unoptimized={logo.src.endsWith('.ico')}
          style={{ maxWidth: logo.width, maxHeight: logo.height }}
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="study-resource-logo-text">
          {logo.kind === 'text' ? logo.text : logo.fallback}
        </span>
      )}
    </div>
  );
}
