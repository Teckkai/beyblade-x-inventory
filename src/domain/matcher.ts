import { STOCK_COMBOS } from './stockCombos.ts';
import type {
  ComboEvaluation,
  ComboStatus,
  ConditionTier,
  InventoryItem,
  InventorySearchFilters,
  MatchedSlot,
  MissingSlot,
  PartCategory,
  PartCondition,
  PartGroup,
  SlotRole,
  StockComboSpec,
} from './types.ts';

interface RequiredSlotDef {
  role: SlotRole;
  expectedPartName: string;
  colorKey?: 'blade' | 'ratchet' | 'bit';
  strictColor?: boolean;
  optional?: boolean;
}

const BLADE_CATEGORIES: ReadonlySet<PartCategory> = new Set([
  'Blade',
  'Expand Blade',
  'CX Lock Chip',
  'CX Main Blade',
  'CX Assist',
  'CX Metal',
  'CX Over',
]);

const BIT_CATEGORIES: ReadonlySet<PartCategory> = new Set(['Bit', 'Fused Bit']);

const SPECIAL_IMAGE_FILENAMES: Readonly<Record<string, string>> = {
  "Heaven's Ring": "Heaven&#x27;s Ring.png",
};

export function getPartGroup(category: PartCategory): Exclude<PartGroup, 'All'> {
  if (category === 'Ratchet') return 'Ratchets';
  if (BIT_CATEGORIES.has(category)) return 'Bits';
  return 'Blades';
}

export function getPartImageUrl(category: PartCategory, partName: string): string {
  const folder =
    category === 'Ratchet' ? 'Ratchet' : BIT_CATEGORIES.has(category) ? 'Bit' : 'Blade';
  const filename = SPECIAL_IMAGE_FILENAMES[partName] ?? `${partName}.png`;
  return `./${folder}/${encodeURIComponent(filename)}`;
}

/**
 * Resolves the real physical condition of an item.
 * Mixed sets in the Used tab sometimes carry the set's condition label on the
 * sheet row even when notes/color explicitly mark the blade as USED.
 */
export function resolveEffectiveCondition(item: InventoryItem): PartCondition {
  if (/^USED\b/.test(item.notes.trim()) || /\(USED\)/i.test(item.color)) {
    return 'Used';
  }
  return item.partCondition;
}

export function isActiveInStock(item: InventoryItem): boolean {
  return item.status === 'In Stock' && item.qty > 0;
}

export function isNewCondition(condition: PartCondition): boolean {
  return condition === 'New (Sealed)' || condition === 'New (Unsealed)';
}

function getSlotDefs(spec: StockComboSpec): RequiredSlotDef[] {
  switch (spec.kind) {
    case 'standard':
      return [
        {
          role: 'Blade',
          expectedPartName: spec.blade,
          colorKey: 'blade',
          strictColor: spec.strictBladeColor,
        },
        { role: 'Ratchet', expectedPartName: spec.ratchet, colorKey: 'ratchet' },
        { role: 'Bit', expectedPartName: spec.bit, colorKey: 'bit' },
      ];
    case 'expand':
      return [
        {
          role: 'Expand Blade',
          expectedPartName: spec.expandBlade,
          colorKey: 'blade',
          strictColor: spec.strictBladeColor,
        },
        { role: 'Bit', expectedPartName: spec.bit, colorKey: 'bit' },
      ];
    case 'fused': {
      const slots: RequiredSlotDef[] = [
        {
          role: 'Main Blade',
          expectedPartName: spec.mainBlade,
          colorKey: 'blade',
          strictColor: spec.strictBladeColor,
        },
        { role: 'Fused Bit', expectedPartName: spec.fusedBit, colorKey: 'bit' },
      ];
      if (spec.lockChip) {
        slots.push({ role: 'Lock Chip', expectedPartName: spec.lockChip, optional: true });
      }
      if (spec.assist) {
        slots.push({ role: 'Assist', expectedPartName: spec.assist, optional: true });
      }
      return slots;
    }
    case 'cx': {
      const slots: RequiredSlotDef[] = [
        {
          role: 'Main Blade',
          expectedPartName: spec.mainBlade,
          colorKey: 'blade',
          strictColor: spec.strictBladeColor,
        },
        { role: 'Ratchet', expectedPartName: spec.ratchet, colorKey: 'ratchet' },
        { role: 'Bit', expectedPartName: spec.bit, colorKey: 'bit' },
      ];
      if (spec.lockChip) {
        slots.push({ role: 'Lock Chip', expectedPartName: spec.lockChip, optional: true });
      }
      if (spec.assist) {
        slots.push({ role: 'Assist', expectedPartName: spec.assist, optional: true });
      }
      return slots;
    }
  }
}

function itemMatchesSlotRole(item: InventoryItem, role: SlotRole): boolean {
  switch (role) {
    case 'Blade':
    case 'Expand Blade':
    case 'Main Blade':
    case 'Lock Chip':
    case 'Assist':
      return BLADE_CATEGORIES.has(item.category);
    case 'Ratchet':
      return item.category === 'Ratchet';
    case 'Bit':
    case 'Fused Bit':
      return BIT_CATEGORIES.has(item.category);
  }
}

function matchesColorHints(item: InventoryItem, hints?: string[]): boolean {
  if (!hints || hints.length === 0) return true;
  const haystack = `${item.color} ${item.originRelease} ${item.notes}`.toLowerCase();
  return hints.some((hint) => haystack.includes(hint.toLowerCase()));
}

function computeConditionTier(matchedSlots: MatchedSlot[]): ConditionTier {
  if (matchedSlots.length === 0) return 'All New';
  let hasNew = false;
  let hasUsed = false;
  for (const slot of matchedSlots) {
    if (isNewCondition(slot.effectiveCondition)) {
      hasNew = true;
    } else {
      hasUsed = true;
    }
  }
  if (hasNew && hasUsed) return 'Mixed (Used + New)';
  return hasUsed ? 'All Used' : 'All New';
}

function scoreCandidate(item: InventoryItem, spec: StockComboSpec, slotDef: RequiredSlotDef): number {
  let score = 0;
  const hints = slotDef.colorKey ? spec.colorHints?.[slotDef.colorKey] : undefined;
  if (hints && matchesColorHints(item, hints)) {
    score += 100;
  }
  const releaseHaystack = `${item.originRelease} ${item.notes}`.toLowerCase();
  if (spec.releaseHint && releaseHaystack.includes(spec.releaseHint.toLowerCase())) {
    score += 60;
  } else if (releaseHaystack.includes(spec.code.toLowerCase())) {
    score += 35;
  }
  const cond = resolveEffectiveCondition(item);
  if (cond === 'New (Sealed)') score += 20;
  else if (cond === 'New (Unsealed)') score += 10;
  return score;
}

function pickBestItemForSlot(
  pool: readonly InventoryItem[],
  usedIds: ReadonlySet<string>,
  spec: StockComboSpec,
  slotDef: RequiredSlotDef,
  enforceStrictColor: boolean,
): InventoryItem | undefined {
  const hints = slotDef.colorKey ? spec.colorHints?.[slotDef.colorKey] : undefined;
  const candidates = pool.filter((item) => {
    if (usedIds.has(item.itemId)) return false;
    if (item.partName !== slotDef.expectedPartName) return false;
    if (!itemMatchesSlotRole(item, slotDef.role)) return false;
    if (enforceStrictColor && slotDef.strictColor && hints && !matchesColorHints(item, hints)) {
      return false;
    }
    return true;
  });

  if (candidates.length === 0) return undefined;
  return [...candidates].sort((a, b) => scoreCandidate(b, spec, slotDef) - scoreCandidate(a, spec, slotDef))[0];
}

function findSpecForExistingSet(
  setItems: readonly InventoryItem[],
  specs: readonly StockComboSpec[],
): StockComboSpec | undefined {
  let bestSpec: StockComboSpec | undefined;
  let bestScore = -1;

  for (const spec of specs) {
    const slotDefs = getSlotDefs(spec);
    const usedIds = new Set<string>();
    let matchedRequired = 0;
    let matchedOptional = 0;
    let releaseMatches = 0;
    let colorHintMatches = 0;

    for (const slotDef of slotDefs) {
      const picked = pickBestItemForSlot(setItems, usedIds, spec, slotDef, false);
      if (!picked) continue;
      usedIds.add(picked.itemId);
      if (slotDef.optional) {
        matchedOptional += 1;
      } else {
        matchedRequired += 1;
      }
      const haystack = `${picked.originRelease} ${picked.color} ${picked.notes}`.toLowerCase();
      if (spec.releaseHint && haystack.includes(spec.releaseHint.toLowerCase())) {
        releaseMatches += 1;
      }
      const hints = slotDef.colorKey ? spec.colorHints?.[slotDef.colorKey] : undefined;
      if (hints && matchesColorHints(picked, hints)) {
        colorHintMatches += 1;
      }
    }

    if (matchedRequired === 0) continue;

    // Require either 2+ matched required slots, or releaseHint match
    const requiredCount = slotDefs.filter((s) => !s.optional).length;
    const isComplete = matchedRequired === requiredCount;
    const score =
      matchedRequired * 100 +
      (isComplete ? 200 : 0) +
      releaseMatches * 80 +
      colorHintMatches * 30 +
      matchedOptional * 15;

    if (score > bestScore) {
      bestScore = score;
      bestSpec = spec;
    }
  }

  return bestSpec;
}

function evaluateSpecAgainstPool(
  spec: StockComboSpec,
  primaryPool: readonly InventoryItem[],
  source: 'existing-set' | 'assembled-from-loose',
  existingSetId?: string,
): ComboEvaluation | undefined {
  const slotDefs = getSlotDefs(spec);
  const usedIds = new Set<string>();
  const matchedSlots: MatchedSlot[] = [];
  const missingSlotDetails: MissingSlot[] = [];
  const enforceStrictColor = source === 'assembled-from-loose';

  for (const slotDef of slotDefs) {
    const picked = pickBestItemForSlot(primaryPool, usedIds, spec, slotDef, enforceStrictColor);
    if (picked) {
      usedIds.add(picked.itemId);
      matchedSlots.push({
        role: slotDef.role,
        expectedPartName: slotDef.expectedPartName,
        item: picked,
        effectiveCondition: resolveEffectiveCondition(picked),
      });
    } else if (!slotDef.optional) {
      missingSlotDetails.push({
        role: slotDef.role,
        expectedPartName: slotDef.expectedPartName,
      });
    }
  }

  const requiredMatchedCount = matchedSlots.filter(
    (m) => m.role !== 'Lock Chip' && m.role !== 'Assist',
  ).length;

  if (requiredMatchedCount === 0) return undefined;

  let status: ComboStatus;
  if (missingSlotDetails.length === 0) {
    status = 'complete';
  } else if (missingSlotDetails.length === 1) {
    // For 2-part combos (expand/fused) assembled from loose parts, avoid noisy matches
    // unless the matched piece is the blade, fused bit, or explicitly originates from this release.
    if (source === 'assembled-from-loose' && requiredMatchedCount === 1) {
      const onlyMatch = matchedSlots[0];
      const isSignatureSlot =
        onlyMatch.role === 'Expand Blade' ||
        onlyMatch.role === 'Main Blade' ||
        onlyMatch.role === 'Fused Bit';
      const matchesOrigin =
        !!spec.releaseHint &&
        onlyMatch.item.originRelease.toLowerCase().includes(spec.releaseHint.toLowerCase());
      if (!isSignatureSlot && !matchesOrigin) {
        return undefined;
      }
    }
    status = 'almost-complete';
  } else {
    return undefined;
  }

  return {
    id: existingSetId ? `${existingSetId}::${spec.id}` : `loose::${spec.id}`,
    spec,
    status,
    conditionTier: computeConditionTier(matchedSlots),
    matchedSlots,
    missingSlots: missingSlotDetails.map((m) => m.expectedPartName),
    missingSlotDetails,
    existingSetId,
    source,
  };
}

export function searchInventory(
  items: readonly InventoryItem[],
  filters: InventorySearchFilters,
): InventoryItem[] {
  const query = filters.query.trim().toLowerCase();

  return items.filter((item) => {
    if (filters.stockMode === 'In Stock' && !isActiveInStock(item)) return false;
    if (filters.stockMode === 'Loose Only' && (!isActiveInStock(item) || item.setId.trim() !== '')) {
      return false;
    }
    if (filters.stockMode === 'In Sets' && (!isActiveInStock(item) || item.setId.trim() === '')) {
      return false;
    }

    if (filters.partGroup !== 'All' && getPartGroup(item.category) !== filters.partGroup) {
      return false;
    }

    if (filters.conditionTab !== 'All') {
      const eff = resolveEffectiveCondition(item);
      if (filters.conditionTab === 'New' && !isNewCondition(eff)) return false;
      if (filters.conditionTab === 'Used' && eff !== 'Used') return false;
    }

    if (query.length > 0) {
      const searchable = [
        item.itemId,
        item.partName,
        item.category,
        item.setId,
        item.originRelease,
        item.color,
        item.notes,
      ]
        .join(' ')
        .toLowerCase();
      if (!searchable.includes(query)) return false;
    }

    return true;
  });
}

const STATUS_RANK: Readonly<Record<ComboStatus, number>> = {
  complete: 0,
  'almost-complete': 1,
  partial: 2,
};

const TIER_RANK: Readonly<Record<ConditionTier, number>> = {
  'All New': 0,
  'Mixed (Used + New)': 1,
  'All Used': 2,
};

export function evaluateStockCombos(
  items: readonly InventoryItem[],
  specs: readonly StockComboSpec[] = STOCK_COMBOS,
): ComboEvaluation[] {
  const activeItems = items.filter(isActiveInStock);
  const evaluations: ComboEvaluation[] = [];

  // 1. Evaluate existing grouped sets first (respecting shop's SET-Nxx / SET-Uxx groupings)
  const setsMap = new Map<string, InventoryItem[]>();
  const looseItems: InventoryItem[] = [];

  for (const item of activeItems) {
    const trimmedSetId = item.setId.trim();
    if (trimmedSetId) {
      const group = setsMap.get(trimmedSetId);
      if (group) group.push(item);
      else setsMap.set(trimmedSetId, [item]);
    } else {
      looseItems.push(item);
    }
  }

  for (const [setId, setItems] of setsMap.entries()) {
    const matchedSpec = findSpecForExistingSet(setItems, specs);
    if (!matchedSpec) continue;
    const evaluation = evaluateSpecAgainstPool(matchedSpec, setItems, 'existing-set', setId);
    if (evaluation) {
      evaluations.push(evaluation);
    }
  }

  // 2. Evaluate loose parts across New & Used to find additional complete or 1-part-away stock combos
  for (const spec of specs) {
    const evaluation = evaluateSpecAgainstPool(spec, looseItems, 'assembled-from-loose');
    if (evaluation) {
      evaluations.push(evaluation);
    }
  }

  return evaluations.sort((a, b) => {
    const statusDiff = STATUS_RANK[a.status] - STATUS_RANK[b.status];
    if (statusDiff !== 0) return statusDiff;

    const sourceDiff = (a.source === 'existing-set' ? 0 : 1) - (b.source === 'existing-set' ? 0 : 1);
    if (sourceDiff !== 0) return sourceDiff;

    const tierDiff = TIER_RANK[a.conditionTier] - TIER_RANK[b.conditionTier];
    if (tierDiff !== 0) return tierDiff;

    const keyA = a.existingSetId ?? `${a.spec.code} ${a.spec.name}`;
    const keyB = b.existingSetId ?? `${b.spec.code} ${b.spec.name}`;
    return keyA.localeCompare(keyB);
  });
}

export function findCombosForPart(
  item: InventoryItem,
  evaluations: readonly ComboEvaluation[],
): ComboEvaluation[] {
  if (!isActiveInStock(item)) return [];
  return evaluations.filter((evaluation) =>
    evaluation.matchedSlots.some((slot) => slot.item.itemId === item.itemId),
  );
}
