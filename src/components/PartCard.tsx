import { motion } from 'motion/react';
import { AlertCircle, CheckCircle2, ChevronRight } from 'lucide-react';
import { isActiveInStock, resolveEffectiveCondition } from '../domain/matcher.ts';
import type { ComboEvaluation, InventoryItem, PartCondition } from '../domain/types.ts';
import { PartImage } from './PartImage.tsx';

interface PartCardProps {
  item: InventoryItem;
  combos: ComboEvaluation[];
  onInspectCombo: (combo: ComboEvaluation) => void;
}

function conditionBadgeClass(condition: PartCondition): string {
  if (condition === 'New (Sealed)') return 'badge badge-new-sealed';
  if (condition === 'New (Unsealed)') return 'badge badge-new-unsealed';
  return 'badge badge-used';
}

function conditionShortLabel(condition: PartCondition): string {
  if (condition === 'New (Sealed)') return 'NEW · SEALED';
  if (condition === 'New (Unsealed)') return 'NEW · UNSEALED';
  return 'USED';
}

export function PartCard({ item, combos, onInspectCombo }: PartCardProps) {
  const active = isActiveInStock(item);
  const effectiveCondition = resolveEffectiveCondition(item);

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -3, scale: 1.01 }}
      whileTap={{ scale: 0.99 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      className={`part-card ${active ? '' : 'is-reserved'}`}
    >
      <div className="part-card-top">
        <div className="part-thumb">
          <PartImage category={item.category} partName={item.partName} />
          {item.qty > 1 && <span className="qty-badge">×{item.qty}</span>}
        </div>

        <div className="part-info">
          <div className="part-id-row">
            <span className="mono-id">{item.itemId}</span>
            <span className={conditionBadgeClass(effectiveCondition)}>
              {conditionShortLabel(effectiveCondition)}
            </span>
            <span className="badge badge-cat">{item.category}</span>
            {item.setId && <span className="badge badge-set">{item.setId}</span>}
            {!active && <span className="badge badge-reserved">{item.status}</span>}
          </div>

          <h3 className="part-name">{item.partName}</h3>
          <p className="part-sub" title={item.color}>
            {item.color || 'Standard color'}
          </p>
          <p className="part-origin" title={item.originRelease}>
            {item.originRelease}
          </p>
        </div>
      </div>

      {combos.length > 0 && (
        <div className="part-combos-list">
          {combos.slice(0, 2).map((combo) => {
            const isComplete = combo.status === 'complete';
            return (
              <button
                key={combo.id}
                type="button"
                className={`part-combo-pill ${isComplete ? 'is-complete' : 'is-almost'}`}
                onClick={() => onInspectCombo(combo)}
              >
                <span className="part-combo-pill-left">
                  {isComplete ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                  <span className="part-combo-pill-text">
                    {isComplete
                      ? `Complete Stock Set · ${combo.spec.name}`
                      : `1 Part Away · ${combo.spec.name} (needs ${combo.missingSlots[0]})`}
                  </span>
                </span>
                <ChevronRight size={14} style={{ flexShrink: 0 }} />
              </button>
            );
          })}
        </div>
      )}
    </motion.article>
  );
}
