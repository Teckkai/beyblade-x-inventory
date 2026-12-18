import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../src/data');
const SPREADSHEET_ID = '10t5xJMrGxgaIVOVNeULyNkgOQOjxVYJzAR73BG257QE';

function parseRows(raw, condition) {
  const rows = Array.isArray(raw) ? raw : Array.isArray(raw?.values) ? raw.values : [];
  if (rows.length < 2) return [];
  const items = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!Array.isArray(r) || !r[0] || !r[4]) continue;
    const qty = Number(r[7] ?? 0);
    const status = String(r[8] ?? '').trim();
    const notes = String(r[11] ?? '').trim();
    const color = String(r[5] ?? '').trim();
    const notesLower = notes.toLowerCase();
    const colorLower = color.toLowerCase();
    const lowerMeta = `${colorLower} ${notesLower}`;
    const partCondition =
      notesLower.startsWith('used') || colorLower.includes('(used)')
        ? 'Used'
        : lowerMeta.includes('new (sealed)') || lowerMeta.includes('new sealed')
          ? 'New (Sealed)'
          : lowerMeta.includes('new (unsealed)') || lowerMeta.includes('new unsealed') || lowerMeta.includes('new, unsealed')
            ? 'New (Unsealed)'
            : condition === 'New'
              ? lowerMeta.includes('unsealed') || lowerMeta.includes('no original pack')
                ? 'New (Unsealed)'
                : 'New (Sealed)'
              : 'Used';

    items.push({
      itemId: String(r[0]).trim(),
      tab: condition,
      partCondition,
      recordType: String(r[1] ?? 'Individual').trim(),
      setId: String(r[2] ?? '').trim(),
      category: String(r[3] ?? '').trim(),
      partName: String(r[4] ?? '').trim(),
      color,
      originRelease: String(r[6] ?? '').trim(),
      qty: Number.isFinite(qty) ? qty : 0,
      status,
      setReadiness: String(r[9] ?? '').trim(),
      priceRm: r[10] ? Number(r[10]) : null,
      notes,
    });
  }
  return items;
}

const shouldFetch = process.argv.includes('--fetch');
if (shouldFetch) {
  const newRaw = execSync(`gsheets readonly read ${SPREADSHEET_ID} "'New Parts'!A1:L100" --json`, { encoding: 'utf8' });
  const usedRaw = execSync(`gsheets readonly read ${SPREADSHEET_ID} "'Used Parts'!A1:L100" --json`, { encoding: 'utf8' });
  fs.writeFileSync(path.join(dataDir, 'raw_new.json'), newRaw, 'utf8');
  fs.writeFileSync(path.join(dataDir, 'raw_used.json'), usedRaw, 'utf8');
}

const rawNew = JSON.parse(fs.readFileSync(path.join(dataDir, 'raw_new.json'), 'utf8'));
const rawUsed = JSON.parse(fs.readFileSync(path.join(dataDir, 'raw_used.json'), 'utf8'));

const items = [...parseRows(rawNew, 'New'), ...parseRows(rawUsed, 'Used')];
const out = {
  spreadsheetId: SPREADSHEET_ID,
  syncedAt: new Date().toISOString(),
  items,
};

fs.writeFileSync(path.join(dataDir, 'inventory.json'), JSON.stringify(out, null, 2), 'utf8');
console.log(`Synced ${items.length} inventory rows (${items.filter((x) => x.status === 'In Stock' && x.qty > 0).length} active in-stock rows).`);
