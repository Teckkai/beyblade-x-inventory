import { useState } from 'react';
import { Cog, Disc3, Sparkles } from 'lucide-react';
import { getPartGroup, getPartImageUrl } from '../domain/matcher.ts';
import type { PartCategory } from '../domain/types.ts';

interface PartImageProps {
  category: PartCategory;
  partName: string;
  size?: number;
}

export function PartImage({ category, partName, size = 28 }: PartImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    const group = getPartGroup(category);
    if (group === 'Ratchets') {
      return <Cog size={size} className="text-muted" style={{ color: '#64748b' }} />;
    }
    if (group === 'Bits') {
      return <Sparkles size={size} className="text-muted" style={{ color: '#64748b' }} />;
    }
    return <Disc3 size={size} className="text-muted" style={{ color: '#64748b' }} />;
  }

  return (
    <img
      src={getPartImageUrl(category, partName)}
      alt={partName}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
