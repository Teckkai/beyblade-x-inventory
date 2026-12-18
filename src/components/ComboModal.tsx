import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, HelpCircle, X } from 'lucide-react';
import type { ComboEvaluation, PartCondition } from '../domain/types.ts';
import { PartImage } from './PartImage.tsx';

interface ComboModalProps {
  evaluation: ComboEvaluation | null;
  onClose: () => void;
}

function conditionClass(condition: PartCondition): string {
  if (condition === 'New (Sealed)') return 'badge badge-new-sealed';
  if (condition === 'New (Unsealed)') return 'badge badge-new-unsealed';
  return 'badge badge-used';
}

function kindLabel(kind: ComboEvaluation['spec']['kind']): string {
  switch (kind) {
    case 'standard':
      return 'Standard 3-Piece Stock Combo';
    case 'expand':
      return 'Expand Blade Stock Combo (No Ratchet)';
    case 'fused':
      return 'CX Fused Bit Stock Combo (No Ratchet)';
    case 'cx':
      return 'CX System Stock Combo';
  }
}

export function ComboModal({ evaluation, onClose }: ComboModalProps) {
  useEffect(() => {
    if (!evaluation) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [evaluation, onClose]);

  return (
    <AnimatePresence>
      {evaluation && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          onClick={onClose}
        >
          <motion.div
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-label={`${evaluation.spec.code} ${evaluation.spec.name}`}
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <div className="combo-code-row">
                  <span className="combo-code">{evaluation.spec.code}</span>
                  {evaluation.existingSetId ? (
                    <span className="badge badge-set">{evaluation.existingSetId}</span>
                  ) : (
                    <span className="badge badge-cat">Loose Stock Assembly</span>
                  )}
                  <span
                    className={
                      evaluation.status === 'complete'
                        ? evaluation.conditionTier === 'All New'
                          ? 'status-pill is-complete-new'
                          : 'status-pill is-complete-mixed'
                        : 'status-pill is-almost'
                    }
                  >
                    {evaluation.status === 'complete' ? (
                      <CheckCircle2 size={13} />
                    ) : (
                      <AlertTriangle size={13} />
                    )}
                    {evaluation.status === 'complete' ? 'Ready to Sell' : '1 Part Away'}
                  </span>
                </div>

                <h2 className="combo-title" style={{ fontSize: '1.4rem', marginTop: 4 }}>
                  {evaluation.spec.name}
                </h2>
                <p className="combo-variant">
                  {kindLabel(evaluation.spec.kind)}
                  {evaluation.spec.variant ? ` · ${evaluation.spec.variant}` : ''} ·{' '}
                  {evaluation.conditionTier}
                </p>
              </div>

              <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
                <X size={18} />
              </button>
            </div>

            <div className="modal-slots-list">
              {evaluation.matchedSlots.map((slot) => (
                <div key={`${slot.role}-${slot.item.itemId}`} className="modal-slot-row">
                  <div className="modal-slot-img">
                    <PartImage
                      category={slot.item.category}
                      partName={slot.item.partName}
                      size={28}
                    />
                  </div>
                  <div className="modal-slot-body">
                    <div className="modal-slot-title-row">
                      <span className="slot-role">{slot.role}</span>
                      <span className="mono-id">{slot.item.itemId}</span>
                      <span className={conditionClass(slot.effectiveCondition)}>
                        {slot.effectiveCondition}
                      </span>
                      <span className="badge badge-cat">{slot.item.tab} Tab</span>
                      {slot.item.qty > 1 && (
                        <span className="badge badge-cat">Qty ×{slot.item.qty}</span>
                      )}
                    </div>
                    <div className="modal-slot-name">{slot.item.partName}</div>
                    <p className="modal-slot-notes">
                      {slot.item.color} · {slot.item.originRelease}
                    </p>
                    {slot.item.notes && (
                      <p className="modal-slot-notes" style={{ color: '#64748b' }}>
                        {slot.item.notes}
                      </p>
                    )}
                  </div>
                </div>
              ))}

              {evaluation.missingSlotDetails.map((missing) => (
                <div key={`missing-${missing.role}`} className="modal-slot-row is-missing">
                  <div className="modal-slot-img">
                    <HelpCircle size={28} style={{ color: '#f59e0b' }} />
                  </div>
                  <div className="modal-slot-body">
                    <div className="modal-slot-title-row">
                      <span className="slot-role">{missing.role}</span>
                      <span className="badge badge-used">Missing Official Part</span>
                    </div>
                    <div className="modal-slot-name" style={{ color: '#fcd34d' }}>
                      {missing.expectedPartName}
                    </div>
                    <p className="modal-slot-notes">
                      Add an in-stock {missing.expectedPartName} ({missing.role}) to complete{' '}
                      {evaluation.spec.code} {evaluation.spec.name}.
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
