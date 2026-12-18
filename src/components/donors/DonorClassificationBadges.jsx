import React from 'react';
import { Badge } from '@/components/ui/badge';
import { classificationLabels } from '@/lib/donorClassification';

export default function DonorClassificationBadges({ donor, showCharacteristics = true, limit = 3 }) {
  const { lifecycle, lifecycleClass, characteristics } = classificationLabels(donor);
  return (
    <div className="flex flex-wrap gap-1">
      <Badge className={lifecycleClass}>{lifecycle}</Badge>
      {showCharacteristics && characteristics.slice(0, limit).map((item) => (
        <Badge key={item.key} className={item.className}>{item.label}</Badge>
      ))}
      {showCharacteristics && characteristics.length > limit && (
        <Badge className="bg-muted text-muted-foreground">+{characteristics.length - limit}</Badge>
      )}
    </div>
  );
}