import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  evaluateStockCombos,
  findCombosForPart,
  getPartGroup,
  getPartImageUrl,
  isActiveInStock,
  searchInventory,
} from './matcher.ts';
import type { InventoryPayload } from './types.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const inventoryPath = path.resolve(__dirname, '../data/inventory.json');
const inventoryPayload = JSON.parse(readFileSync(inventoryPath, 'utf8')) as InventoryPayload;
const items = inventoryPayload.items;

describe('domain/matcher', () => {
  it('maps part categories to Blades, Ratchets, and Bits and resolves image URLs', () => {
    assert.equal(getPartGroup('Blade'), 'Blades');
    assert.equal(getPartGroup('Expand Blade'), 'Blades');
    assert.equal(getPartGroup('CX Main Blade'), 'Blades');
    assert.equal(getPartGroup('CX Lock Chip'), 'Blades');
    assert.equal(getPartGroup('CX Assist'), 'Blades');
    assert.equal(getPartGroup('CX Metal'), 'Blades');
    assert.equal(getPartGroup('Ratchet'), 'Ratchets');
    assert.equal(getPartGroup('Bit'), 'Bits');
    assert.equal(getPartGroup('Fused Bit'), 'Bits');

    assert.equal(getPartImageUrl('Blade', 'Shark Scale'), './Blade/Shark%20Scale.png');
    assert.equal(getPartImageUrl('Ratchet', '4-50'), './Ratchet/4-50.png');
    assert.equal(getPartImageUrl('Bit', 'Under Flat (UF)'), './Bit/Under%20Flat%20(UF).png');
    assert.equal(
      getPartImageUrl('Blade', "Heaven's Ring"),
      './Blade/Heaven%26%23x27%3Bs%20Ring.png',
    );
  });

  it('filters inventory by Blades, Ratchets, Bits, condition, stock mode, and query', () => {
    const blades = searchInventory(items, {
      query: '',
      partGroup: 'Blades',
      conditionTab: 'All',
      stockMode: 'In Stock',
    });
    assert.ok(blades.length > 0);
    assert.ok(blades.every((i) => getPartGroup(i.category) === 'Blades' && isActiveInStock(i)));

    const ratchets = searchInventory(items, {
      query: '4-50',
      partGroup: 'Ratchets',
      conditionTab: 'All',
      stockMode: 'In Stock',
    });
    assert.ok(ratchets.length >= 2);
    assert.ok(ratchets.every((i) => i.partName === '4-50' && isActiveInStock(i)));

    const bits = searchInventory(items, {
      query: 'Rush',
      partGroup: 'Bits',
      conditionTab: 'New',
      stockMode: 'In Stock',
    });
    assert.ok(bits.length >= 3);
    assert.ok(bits.every((i) => i.partName.includes('Rush')));
  });

  it('never double-counts Qty = 0 or Reserved rows in stock combo evaluations', () => {
    const evaluations = evaluateStockCombos(items);
    const reservedIds = new Set(items.filter((i) => !isActiveInStock(i)).map((i) => i.itemId));
    assert.ok(reservedIds.size > 0, 'expected reserved rows in inventory.json');

    for (const evaluation of evaluations) {
      assert.notEqual(evaluation.existingSetId, 'SET-N06', 'SET-N06 is fully reserved');
      for (const slot of evaluation.matchedSlots) {
        assert.equal(
          reservedIds.has(slot.item.itemId),
          false,
          `reserved item ${slot.item.itemId} leaked into ${evaluation.id}`,
        );
      }
    }
  });

  it('detects all 9 complete existing stock sets with accurate condition tiers', () => {
    const evaluations = evaluateStockCombos(items);
    const bySetId = new Map(
      evaluations.filter((e) => e.existingSetId).map((e) => [e.existingSetId!, e]),
    );

    const expectedAllNewComplete = ['SET-N01', 'SET-N03', 'SET-N05', 'SET-N07', 'SET-N09'];
    for (const setId of expectedAllNewComplete) {
      const ev = bySetId.get(setId);
      assert.ok(ev, `expected evaluation for ${setId}`);
      assert.equal(ev.status, 'complete', `${setId} should be complete`);
      assert.equal(ev.conditionTier, 'All New', `${setId} should be All New`);
      assert.deepEqual(ev.missingSlots, []);
    }

    const expectedMixedComplete = ['SET-U01', 'SET-U02', 'SET-U03', 'SET-U04'];
    for (const setId of expectedMixedComplete) {
      const ev = bySetId.get(setId);
      assert.ok(ev, `expected evaluation for ${setId}`);
      assert.equal(ev.status, 'complete', `${setId} should be complete`);
      assert.equal(ev.conditionTier, 'Mixed (Used + New)', `${setId} should be Mixed (Used + New)`);
      assert.deepEqual(ev.missingSlots, []);
    }

    // Verify SET-U03 Hells Nether Z requires no ratchet (2 slots total)
    const hellsNether = bySetId.get('SET-U03')!;
    assert.equal(hellsNether.spec.kind, 'expand');
    assert.equal(hellsNether.matchedSlots.length, 2);
  });

  it('detects almost-complete existing sets and loose stock combo opportunities', () => {
    const evaluations = evaluateStockCombos(items);
    const bySetId = new Map(
      evaluations.filter((e) => e.existingSetId).map((e) => [e.existingSetId!, e]),
    );

    const setN02 = bySetId.get('SET-N02');
    assert.ok(setN02);
    assert.equal(setN02.status, 'almost-complete');
    assert.deepEqual(setN02.missingSlots, ['Level (L)']);

    const setN04 = bySetId.get('SET-N04');
    assert.ok(setN04);
    assert.equal(setN04.status, 'almost-complete');
    assert.deepEqual(setN04.missingSlots, ['3-60']);

    const setN08 = bySetId.get('SET-N08');
    assert.ok(setN08);
    assert.equal(setN08.status, 'almost-complete');
    assert.deepEqual(setN08.missingSlots, ['Wizard Rod']);

    const looseEvals = evaluations.filter((e) => e.source === 'assembled-from-loose');
    const impactDrakeRed = looseEvals.find((e) => e.spec.id === 'ux-11-impact-drake-9-60lr');
    assert.ok(impactDrakeRed, 'expected loose UX-11 Impact Drake 9-60LR almost-complete');
    assert.equal(impactDrakeRed.status, 'almost-complete');
    assert.equal(impactDrakeRed.conditionTier, 'Mixed (Used + New)');
    assert.deepEqual(impactDrakeRed.missingSlots, ['Low Rush (LR)']);

    const dranStrike = looseEvals.find((e) => e.spec.id === 'bx-49-dran-strike-4-50ff');
    assert.ok(dranStrike, 'expected loose BX-49 Dran Strike 4-50FF almost-complete');
    assert.equal(dranStrike.status, 'almost-complete');
    assert.equal(dranStrike.conditionTier, 'Mixed (Used + New)');
    assert.deepEqual(dranStrike.missingSlots, ['Free Flat (FF)']);
  });

  it('links individual inventory items back to their matching stock combo evaluations', () => {
    const evaluations = evaluateStockCombos(items);
    const sharkScaleBlade = items.find((i) => i.itemId === 'U-011')!;
    const combos = findCombosForPart(sharkScaleBlade, evaluations);
    assert.equal(combos.length, 1);
    assert.equal(combos[0].existingSetId, 'SET-U02');
    assert.equal(combos[0].status, 'complete');
  });
});
