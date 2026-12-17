import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTransaction, wordsToDigits } from '../src/lib/ai/assistant';
import { distribute, roundAllocation, workdaysUntil } from '../src/lib/engine/allocation';
import { simulateTwin } from '../src/lib/engine/analytics';
import { detectItemKey } from '../src/lib/constants';

test('satış cümləsi: miqdar × vahid qiymət', () => {
  const r = parseTransaction('Bu gün 4 kq bal satdım, kilosu 25 manatdan');
  assert.equal(r.type, 'income');
  assert.equal(r.qty, 4);
  assert.equal(r.unit, 'kq');
  assert.equal(r.amount, 100);
  assert.equal(r.item_key, 'bal');
});
test('xərc cümləsi: ümumi məbləğ', () => {
  const r = parseTransaction('Şəkər aldım, 60 manat');
  assert.equal(r.type, 'expense');
  assert.equal(r.amount, 60);
  assert.equal(r.category, 'Xammal');
  assert.equal(r.item_key, 'şəkər');
});
test('sözlə yazılmış rəqəmlər', () => {
  assert.equal(wordsToDigits('iyirmi beş manat'), '25 manat');
  const r = parseTransaction('beş dəst şirniyyat satdım, dəsti altı manatdan');
  assert.equal(r.qty, 5);
  assert.equal(r.amount, 30);
});
test('kommunal xərc kateqoriyası', () => {
  const r = parseTransaction('Elektrik pulu ödədim 45 manat');
  assert.equal(r.type, 'expense');
  assert.equal(r.category, 'Kommunal');
  assert.equal(r.amount, 45);
});
test('məbləğsiz cümlə — çatışmayan sahə', () => {
  const r = parseTransaction('Bu gün paxlava satdım');
  assert.equal(r.type, 'income');
  assert.deepEqual(r.missing, ['məbləğ']);
});
test('məhsul açarının tanınması', () => {
  assert.equal(detectItemKey('karton qutu aldım'), 'qutu');
  assert.equal(detectItemKey('şəkərbura'), 'paxlava');
});
test('bölgü: limitlər aşılmır və cəm dəqiqdir', () => {
  const caps = [255, 212, 170, 170, 127];
  const t = distribute(1000, [1, 0.9, 0.8, 0.7, 0.6], caps);
  const q = roundAllocation(t, caps, 900, 10);
  assert.equal(q.reduce((a, b) => a + b, 0), 900);
  q.forEach((v, i) => assert.ok(v <= caps[i]));
  const q2 = roundAllocation(distribute(1000, [1, 1, 1, 1, 1], [400, 400, 400, 400, 400]), [400, 400, 400, 400, 400], 1000, 10);
  assert.deepEqual(q2, [200, 200, 200, 200, 200]);
});
test('bölünməyən qalıq ən böyük paya düşür', () => {
  const caps = [600, 600];
  const q = roundAllocation(distribute(1003, [1, 1], caps), caps, 1003, 10);
  assert.equal(q.reduce((a, b) => a + b, 0), 1003);
});
test('iş günləri bazar gününü saymır', () => {
  const from = new Date('2026-12-14T10:00:00'); // bazar ertəsi
  assert.equal(workdaysUntil('2026-12-22', from), 6); // 15–21 dek, bazar istisna
});
test('biznes əkizi: üç ssenari və özünüödəmə', () => {
  const r = simulateTwin({ revenue: 1500, cost: 900, variable_ratio: 0.5 }, { investment: 1500, capacity_increase_pct: 50, demand_capture_pct: 80, extra_monthly_cost: 40, price_change_pct: 0 });
  assert.equal(r.scenarios.length, 3);
  assert.ok(r.scenarios[0].extra_profit < r.scenarios[2].extra_profit);
  assert.ok(r.scenarios[1].payback_months! > 0);
});
