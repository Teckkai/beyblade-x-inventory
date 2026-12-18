import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  ExternalLink,
  Layers,
  Package,
  Search,
  X,
} from 'lucide-react';
import rawInventory from './data/inventory.json';
import {
  evaluateStockCombos,
  findCombosForPart,
  getPartGroup,
  isActiveInStock,
  searchInventory,
} from './domain/matcher.ts';
import type {
  ComboEvaluation,
  ConditionFilter,
  InventoryPayload,
  PartGroup,
  StockModeFilter,
} from './domain/types.ts';
import { ComboCard } from './components/ComboCard.tsx';
import { ComboModal } from './components/ComboModal.tsx';
import { PartCard } from './components/PartCard.tsx';

type PrimaryView = 'parts' | 'combos';
type ComboStatusFilter = 'all' | 'complete' | 'almost-complete';
type ComboTierFilter = 'all' | 'All New' | 'Mixed (Used + New)';

const inventory = rawInventory as InventoryPayload;
const SHEET_URL =
  'https://docs.google.com/spreadsheets/d/10t5xJMrGxgaIVOVNeULyNkgOQOjxVYJzAR73BG257QE/edit';

const PART_GROUPS: readonly PartGroup[] = ['All', 'Blades', 'Ratchets', 'Bits'];
const CONDITION_FILTERS: readonly ConditionFilter[] = ['All', 'New', 'Used'];
const STOCK_MODES: readonly StockModeFilter[] = ['In Stock', 'Loose Only', 'In Sets', 'All'];

function formatSyncDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-MY', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function App() {
  const [view, setView] = useState<PrimaryView>('parts');
  const [query, setQuery] = useState('');
  const [partGroup, setPartGroup] = useState<PartGroup>('All');
  const [conditionTab, setConditionTab] = useState<ConditionFilter>('All');
  const [stockMode, setStockMode] = useState<StockModeFilter>('In Stock');

  const [comboStatusFilter, setComboStatusFilter] = useState<ComboStatusFilter>('all');
  const [comboTierFilter, setComboTierFilter] = useState<ComboTierFilter>('all');
  const [selectedCombo, setSelectedCombo] = useState<ComboEvaluation | null>(null);

  const evaluations = useMemo(() => evaluateStockCombos(inventory.items), []);

  const summary = useMemo(() => {
    const active = inventory.items.filter(isActiveInStock);
    const totalUnits = active.reduce((sum, item) => sum + item.qty, 0);
    const looseRows = active.filter((item) => item.setId.trim() === '');
    const looseUnits = looseRows.reduce((sum, item) => sum + item.qty, 0);
    const complete = evaluations.filter((e) => e.status === 'complete');
    const completeAllNew = complete.filter((e) => e.conditionTier === 'All New').length;
    const completeMixed = complete.filter((e) => e.conditionTier === 'Mixed (Used + New)').length;
    const almostComplete = evaluations.filter((e) => e.status === 'almost-complete');

    return {
      activeRows: active.length,
      totalUnits,
      looseRows: looseRows.length,
      looseUnits,
      completeCount: complete.length,
      completeAllNew,
      completeMixed,
      almostCompleteCount: almostComplete.length,
    };
  }, [evaluations]);

  const groupCounts = useMemo(() => {
    const base = searchInventory(inventory.items, {
      query,
      partGroup: 'All',
      conditionTab,
      stockMode,
    });
    const counts: Record<PartGroup, number> = {
      All: base.length,
      Blades: 0,
      Ratchets: 0,
      Bits: 0,
    };
    for (const item of base) {
      counts[getPartGroup(item.category)] += 1;
    }
    return counts;
  }, [query, conditionTab, stockMode]);

  const filteredParts = useMemo(
    () =>
      searchInventory(inventory.items, {
        query,
        partGroup,
        conditionTab,
        stockMode,
      }),
    [query, partGroup, conditionTab, stockMode],
  );

  const filteredCombos = useMemo(() => {
    const q = query.trim().toLowerCase();
    return evaluations.filter((ev) => {
      if (comboStatusFilter !== 'all' && ev.status !== comboStatusFilter) return false;
      if (comboTierFilter !== 'all' && ev.conditionTier !== comboTierFilter) return false;
      if (q.length > 0) {
        const haystack = [
          ev.spec.code,
          ev.spec.name,
          ev.spec.variant ?? '',
          ev.existingSetId ?? '',
          ev.conditionTier,
          ...ev.matchedSlots.map(
            (s) => `${s.item.itemId} ${s.item.partName} ${s.item.color} ${s.item.originRelease}`,
          ),
          ...ev.missingSlots,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [evaluations, comboStatusFilter, comboTierFilter, query]);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-block">
          <div className="brand-mark" aria-hidden="true">
            BX
          </div>
          <div>
            <h1 className="brand-title">Bey X Zon Inventory</h1>
            <p className="brand-subtitle">
              Temerloh · Split parts &amp; official stock combos
            </p>
          </div>
        </div>

        <div className="header-actions">
          <span className="sync-pill" title={`Synced at ${inventory.syncedAt}`}>
            <span className="sync-dot" />
            Synced {formatSyncDate(inventory.syncedAt)}
          </span>
          <a href={SHEET_URL} target="_blank" rel="noreferrer" className="sheet-link">
            Open Google Sheet
            <ExternalLink size={14} />
          </a>
        </div>
      </header>

      <section className="summary-strip" aria-label="Inventory summary">
        <motion.button
          type="button"
          className="stat-card stat-cyan"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.99 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          onClick={() => {
            setView('parts');
            setStockMode('In Stock');
            setPartGroup('All');
          }}
        >
          <span className="stat-top">
            In-Stock Parts
            <Package size={15} />
          </span>
          <span className="stat-value">{summary.totalUnits}</span>
          <span className="stat-meta">{summary.activeRows} active SKUs across New &amp; Used</span>
        </motion.button>

        <motion.button
          type="button"
          className="stat-card stat-emerald"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.99 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          onClick={() => {
            setView('combos');
            setComboStatusFilter('complete');
            setComboTierFilter('all');
          }}
        >
          <span className="stat-top">
            Complete Stock Combos
            <CheckCircle2 size={15} />
          </span>
          <span className="stat-value">{summary.completeCount}</span>
          <span className="stat-meta">
            {summary.completeAllNew} All New · {summary.completeMixed} Mixed Used+New
          </span>
        </motion.button>

        <motion.button
          type="button"
          className="stat-card stat-amber"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.99 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          onClick={() => {
            setView('combos');
            setComboStatusFilter('almost-complete');
            setComboTierFilter('all');
          }}
        >
          <span className="stat-top">
            1 Part Away
            <AlertTriangle size={15} />
          </span>
          <span className="stat-value">{summary.almostCompleteCount}</span>
          <span className="stat-meta">Official stock sets missing 1 part</span>
        </motion.button>

        <motion.button
          type="button"
          className="stat-card stat-violet"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.99 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          onClick={() => {
            setView('parts');
            setStockMode('Loose Only');
            setPartGroup('All');
          }}
        >
          <span className="stat-top">
            Loose Parts
            <Box size={15} />
          </span>
          <span className="stat-value">{summary.looseUnits}</span>
          <span className="stat-meta">{summary.looseRows} ungrouped split rows</span>
        </motion.button>
      </section>

      <section className="controls-bar" aria-label="Search and filters">
        <div className="controls-top-row">
          <div className="segmented-tabs" role="tablist" aria-label="Primary view">
            <button
              type="button"
              role="tab"
              aria-selected={view === 'parts'}
              className={`segmented-btn ${view === 'parts' ? 'is-active' : ''}`}
              onClick={() => setView('parts')}
            >
              {view === 'parts' && (
                <motion.span
                  layoutId="primary-view-pill"
                  className="segmented-pill-bg"
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                />
              )}
              <Layers size={15} />
              Parts Search
              <span className="tab-count">{filteredParts.length}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={view === 'combos'}
              className={`segmented-btn ${view === 'combos' ? 'is-active' : ''}`}
              onClick={() => setView('combos')}
            >
              {view === 'combos' && (
                <motion.span
                  layoutId="primary-view-pill"
                  className="segmented-pill-bg"
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                />
              )}
              <CheckCircle2 size={15} />
              Stock Combos
              <span className="tab-count">{filteredCombos.length}</span>
            </button>
          </div>

          <div className="search-box">
            <Search size={16} className="search-icon" />
            <input
              type="search"
              className="search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                view === 'parts'
                  ? 'Search blade, ratchet, bit, ID (N-001), SET-U02, color...'
                  : 'Search official combo, code (UX-15), part, or SET ID...'
              }
              aria-label="Search inventory"
            />
            {query && (
              <button
                type="button"
                className="search-clear"
                onClick={() => setQuery('')}
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {view === 'parts' ? (
          <div className="filters-row">
            <div className="segmented-tabs" role="tablist" aria-label="Part category group">
              {PART_GROUPS.map((group) => (
                <button
                  key={group}
                  type="button"
                  role="tab"
                  aria-selected={partGroup === group}
                  className={`segmented-btn ${partGroup === group ? 'is-active' : ''}`}
                  style={{ padding: '7px 13px', fontSize: '0.82rem' }}
                  onClick={() => setPartGroup(group)}
                >
                  {partGroup === group && (
                    <motion.span
                      layoutId="part-group-pill"
                      className="segmented-pill-bg"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                    />
                  )}
                  {group}
                  <span className="tab-count">{groupCounts[group]}</span>
                </button>
              ))}
            </div>

            <div className="filter-group">
              {CONDITION_FILTERS.map((cond) => (
                <button
                  key={cond}
                  type="button"
                  className={`filter-chip ${conditionTab === cond ? 'is-active' : ''}`}
                  onClick={() => setConditionTab(cond)}
                >
                  {cond === 'All' ? 'All Conditions' : cond}
                </button>
              ))}

              <span className="filter-divider" />

              {STOCK_MODES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`filter-chip ${stockMode === mode ? 'is-active' : ''}`}
                  onClick={() => setStockMode(mode)}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="filters-row">
            <div className="filter-group">
              <button
                type="button"
                className={`filter-chip ${comboStatusFilter === 'all' ? 'is-active' : ''}`}
                onClick={() => setComboStatusFilter('all')}
              >
                All Official Matches ({evaluations.length})
              </button>
              <button
                type="button"
                className={`filter-chip is-emerald ${comboStatusFilter === 'complete' ? 'is-active' : ''}`}
                onClick={() => setComboStatusFilter('complete')}
              >
                Ready to Sell ({summary.completeCount})
              </button>
              <button
                type="button"
                className={`filter-chip is-amber ${comboStatusFilter === 'almost-complete' ? 'is-active' : ''}`}
                onClick={() => setComboStatusFilter('almost-complete')}
              >
                1 Part Away ({summary.almostCompleteCount})
              </button>
            </div>

            <div className="filter-group">
              <button
                type="button"
                className={`filter-chip ${comboTierFilter === 'all' ? 'is-active' : ''}`}
                onClick={() => setComboTierFilter('all')}
              >
                Any Condition
              </button>
              <button
                type="button"
                className={`filter-chip is-emerald ${comboTierFilter === 'All New' ? 'is-active' : ''}`}
                onClick={() => setComboTierFilter('All New')}
              >
                All New
              </button>
              <button
                type="button"
                className={`filter-chip is-amber ${comboTierFilter === 'Mixed (Used + New)' ? 'is-active' : ''}`}
                onClick={() => setComboTierFilter('Mixed (Used + New)')}
              >
                Mixed (Used + New)
              </button>
            </div>
          </div>
        )}
      </section>

      <main>
        {view === 'parts' ? (
          filteredParts.length > 0 ? (
            <div className="parts-grid">
              {filteredParts.map((item) => (
                <PartCard
                  key={item.itemId}
                  item={item}
                  combos={findCombosForPart(item, evaluations)}
                  onInspectCombo={setSelectedCombo}
                />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <Search size={30} style={{ color: '#64748b' }} />
              <h3>No parts matched your filter</h3>
              <p>Try clearing the search query or switching back to All parts / In Stock.</p>
            </div>
          )
        ) : filteredCombos.length > 0 ? (
          <div className="combos-grid">
            {filteredCombos.map((evaluation) => (
              <ComboCard
                key={evaluation.id}
                evaluation={evaluation}
                onSelect={setSelectedCombo}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <CheckCircle2 size={30} style={{ color: '#64748b' }} />
            <h3>No official stock combos matched</h3>
            <p>Only official Beyblade X stock combos are shown. Adjust your search or tier filter.</p>
          </div>
        )}
      </main>

      <ComboModal evaluation={selectedCombo} onClose={() => setSelectedCombo(null)} />
    </div>
  );
}
export default App;
