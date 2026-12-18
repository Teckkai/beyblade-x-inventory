import { motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, ChevronRight, HelpCircle } from 'lucide-react';
import type { ComboEvaluation, PartCondition } from '../domain/types.ts';
import { PartImage } from './PartImage.tsx';

interface ComboCardProps {
  evaluation: ComboEvaluation;
  onSelect: (evaluation: ComboEvaluation) => void;
}

function slotConditionClass(condition: PartCondition): string {
  if (condition === 'New (Sealed)') return 'badge badge-new-sealed';
  if (condition === 'New (Unsealed)') return 'badge badge-new-unsealed';
  return 'badge badge-used';
}

function slotConditionShort(condition: PartCondition): string {
  if (condition === 'New (Sealed)') return 'SEALED';
  if (condition === 'New (Unsealed)') return 'UNSEALED';
  return 'USED';
}

export function ComboCard({ evaluation, onSelect }: ComboCardProps) {
  const { spec, status, conditionTier, matchedSlots, missingSlotDetails, existingSetId } =
    evaluation;
  const isComplete = status === 'complete';
  const isAllNew = conditionTier === 'All New';

  const cardStateClass = isComplete
    ? isAllNew
      ? 'is-complete-new'
      : 'is-complete-mixed'
    : 'is-almost';

  const statusPillClass = isComplete
    ? isAllNew
      ? 'status-pill is-complete-new'
      : 'status-pill is-complete-mixed'
    : 'status-pill is-almost';

  return (
    <motion.button
      type="button"
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -3, scale: 1.008 }}
      whileTap={{ scale: 0.99 }}
      transition={{ type: 'spring', stiffness: 380, damping: 26 }}
      className={`combo-card ${cardStateClass}`}
      onClick={() => onSelect(evaluation)}
    >
      <div className="combo-header">
        <div>
          <div className="combo-code-row">
            <span className="combo-code">{spec.code}</span>
            {existingSetId ? (
              <span className="badge badge-set">{existingSetId}</span>
            ) : (
              <span className="badge badge-cat">Loose Stock Match</span>
            )}
            {spec.kind === 'expand' && <span className="badge badge-cat">No Ratchet</span>}
            {spec.kind === 'fused' && <span className="badge badge-cat">Fused Bit</span>}
          </div>
          <h3 className="combo-title">{spec.name}</h3>
          {spec.variant && <p className="combo-variant">{spec.variant}</p>}
        </div>

        <div className="combo-status-stack">
          <span className={statusPillClass}>
            {isComplete ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
            {isComplete ? 'Ready to Sell' : '1 Part Away'}
          </span>
          <span className="badge badge-cat">{conditionTier}</span>
        </div>
      </div>

      <div className="combo-slots-row">
        {matchedSlots.map((slot) => (
          <div key={`${slot.role}-${slot.item.itemId}`} className="combo-slot-tile">
            <span className="slot-role">{slot.role}</span>
            <div className="slot-img-box">
              <PartImage category={slot.item.category} partName={slot.item.partName} size={24} />
            </div>
            <span className="slot-part-name">{slot.item.partName}</span>
            <div className="slot-meta-row">
              <span className="mono-id">{slot.item.itemId}</span>
              <span className={slotConditionClass(slot.effectiveCondition)}>
                {slotConditionShort(slot.effectiveCondition)}
              </span>
            </div>
          </div>
        ))}

        {missingSlotDetails.map((missing) => (
          <div key={`missing-${missing.role}`} className="combo-slot-tile is-missing">
            <span className="slot-role">{missing.role}</span>
            <div className="slot-img-box">
              <HelpCircle size={26} style={{ color: '#f59e0b', opacity: 0.8 }} />
            </div>
            <span className="slot-missing-name">Needs {missing.expectedPartName}</span>
            <span className="badge badge-used">Missing</span>
          </div>
        ))}
      </div>

      <div className="combo-footer">
        <span>
          {isComplete
            ? `All ${matchedSlots.length} official stock parts in inventory`
            : `Missing: ${evaluation.missingSlots.join(', ')}`}
        </span>
        <span className="combo-footer-cta">
          Inspect IDs <ChevronRight size={14} />
        </span>
      </div>
    </motion.button>
  );
}
