export type PartCategory =
  | 'Blade'
  | 'Expand Blade'
  | 'CX Lock Chip'
  | 'CX Main Blade'
  | 'CX Assist'
  | 'CX Metal'
  | 'CX Over'
  | 'Ratchet'
  | 'Bit'
  | 'Fused Bit';

export type PartCondition = 'New (Sealed)' | 'New (Unsealed)' | 'Used';

export type PartGroup = 'All' | 'Blades' | 'Ratchets' | 'Bits';

export type ConditionFilter = 'All' | 'New' | 'Used';

export type StockModeFilter = 'In Stock' | 'All' | 'Loose Only' | 'In Sets';

export type InventoryTab = 'New' | 'Used';

export type RecordType = 'Set' | 'Individual';

export interface InventoryItem {
  itemId: string;
  tab: InventoryTab;
  partCondition: PartCondition;
  recordType: RecordType;
  setId: string;
  category: PartCategory;
  partName: string;
  color: string;
  originRelease: string;
  qty: number;
  status: string;
  setReadiness: string;
  priceRm: number | null;
  notes: string;
}

export interface InventoryPayload {
  spreadsheetId: string;
  syncedAt: string;
  items: InventoryItem[];
}

export interface ColorHints {
  blade?: string[];
  ratchet?: string[];
  bit?: string[];
}

interface StockComboBase {
  id: string;
  code: string;
  name: string;
  variant?: string;
  colorHints?: ColorHints;
  /** When true, blade colorHints must match if a blade is evaluated from loose stock. */
  strictBladeColor?: boolean;
  /** Optional release keyword hint used to disambiguate color variants. */
  releaseHint?: string;
}

export interface StandardStockComboSpec extends StockComboBase {
  kind: 'standard';
  blade: string;
  ratchet: string;
  bit: string;
}

export interface ExpandStockComboSpec extends StockComboBase {
  kind: 'expand';
  expandBlade: string;
  bit: string;
}

export interface FusedStockComboSpec extends StockComboBase {
  kind: 'fused';
  mainBlade: string;
  lockChip?: string;
  assist?: string;
  fusedBit: string;
}

export interface CxStockComboSpec extends StockComboBase {
  kind: 'cx';
  mainBlade: string;
  lockChip?: string;
  assist?: string;
  ratchet: string;
  bit: string;
}

export type StockComboSpec =
  | StandardStockComboSpec
  | ExpandStockComboSpec
  | FusedStockComboSpec
  | CxStockComboSpec;

export type SlotRole =
  | 'Blade'
  | 'Expand Blade'
  | 'Main Blade'
  | 'Lock Chip'
  | 'Assist'
  | 'Ratchet'
  | 'Bit'
  | 'Fused Bit';

export interface MatchedSlot {
  role: SlotRole;
  expectedPartName: string;
  item: InventoryItem;
  effectiveCondition: PartCondition;
}

export interface MissingSlot {
  role: SlotRole;
  expectedPartName: string;
}

export type ComboStatus = 'complete' | 'almost-complete' | 'partial';

export type ConditionTier = 'All New' | 'Mixed (Used + New)' | 'All Used';

export interface ComboEvaluation {
  id: string;
  spec: StockComboSpec;
  status: ComboStatus;
  conditionTier: ConditionTier;
  matchedSlots: MatchedSlot[];
  missingSlots: string[];
  missingSlotDetails: MissingSlot[];
  existingSetId?: string;
  source: 'existing-set' | 'assembled-from-loose';
}

export interface InventorySearchFilters {
  query: string;
  partGroup: PartGroup;
  conditionTab: ConditionFilter;
  stockMode: StockModeFilter;
}
