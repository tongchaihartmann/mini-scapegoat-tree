import test from 'node:test';
import assert from 'node:assert/strict';
import { ScapegoatTree } from '../src/index.js';

test('empty tree has length 0 and no values', () => {
  const t = new ScapegoatTree();
  assert.equal(t.length, 0);
  assert.deepEqual(t.toArray(), []);
  assert.equal(t.has(1), false);
  assert.equal(t.delete(1), false);
});

test('insert and has', () => {
  const t = new ScapegoatTree();
  assert.equal(t.insert(5), true);
  assert.equal(t.insert(3), true);
  assert.equal(t.insert(7), true);
  assert.equal(t.insert(3), false);
  assert.equal(t.length, 3);
  assert.equal(t.has(5), true);
  assert.equal(t.has(3), true);
  assert.equal(t.has(7), true);
  assert.equal(t.has(4), false);
});

test('in-order traversal is sorted', () => {
  const t = new ScapegoatTree();
  for (const v of [10, 5, 15, 3, 7, 12, 18]) t.insert(v);
  assert.deepEqual(t.toArray(), [3, 5, 7, 10, 12, 15, 18]);
});

test('inserting ascending values keeps the tree balanced', () => {
  const t = new ScapegoatTree();
  for (let i = 1; i <= 100; i += 1) t.insert(i);
  assert.equal(t.length, 100);
  assert.deepEqual(t.toArray(), Array.from({ length: 100 }, (_, i) => i + 1));
  // A degenerate BST would have height 100. The height bound guarantees
  // something logarithmic; we check a generous constant factor here.
  assert.ok(treeHeight(t.root) <= 32, `height ${treeHeight(t.root)} too large`);
});

test('deleting a leaf', () => {
  const t = new ScapegoatTree();
  for (const v of [5, 3, 7]) t.insert(v);
  assert.equal(t.delete(3), true);
  assert.equal(t.length, 2);
  assert.equal(t.has(3), false);
  assert.deepEqual(t.toArray(), [5, 7]);
});

test('deleting a node with one child', () => {
  const t = new ScapegoatTree();
  for (const v of [5, 3, 7, 6]) t.insert(v);
  assert.equal(t.delete(7), true);
  assert.equal(t.length, 3);
  assert.equal(t.has(7), false);
  assert.deepEqual(t.toArray(), [3, 5, 6]);
});

test('deleting a node with two children', () => {
  const t = new ScapegoatTree();
  for (const v of [5, 3, 7, 6, 8]) t.insert(v);
  assert.equal(t.delete(7), true);
  assert.equal(t.length, 4);
  assert.equal(t.has(7), false);
  assert.deepEqual(t.toArray(), [3, 5, 6, 8]);
});

test('deleting the root', () => {
  const t = new ScapegoatTree();
  for (const v of [5, 3, 7]) t.insert(v);
  assert.equal(t.delete(5), true);
  assert.equal(t.length, 2);
  assert.equal(t.has(5), false);
  assert.deepEqual(t.toArray(), [3, 7]);
});

test('deleting a missing value is a no-op', () => {
  const t = new ScapegoatTree();
  for (const v of [5, 3, 7]) t.insert(v);
  assert.equal(t.delete(4), false);
  assert.equal(t.length, 3);
  assert.deepEqual(t.toArray(), [3, 5, 7]);
});

test('lazy rebuild after many deletions', () => {
  const t = new ScapegoatTree();
  for (let i = 0; i < 64; i += 1) t.insert(i);
  // Delete enough to drop below alpha * maxSize and force a full rebuild.
  for (let i = 0; i < 32; i += 1) t.delete(i);
  assert.equal(t.length, 32);
  assert.deepEqual(t.toArray(), Array.from({ length: 32 }, (_, i) => i + 32));
  assert.ok(treeHeight(t.root) <= 16, `height ${treeHeight(t.root)} too large`);
});

test('rejects alpha outside (0.5, 1)', () => {
  assert.throws(() => new ScapegoatTree(0.5), RangeError);
  assert.throws(() => new ScapegoatTree(1), RangeError);
  assert.throws(() => new ScapegoatTree(0), RangeError);
  assert.throws(() => new ScapegoatTree(1.5), RangeError);
});

test('custom alpha still keeps the tree balanced', () => {
  const t = new ScapegoatTree(0.6);
  for (let i = 0; i < 200; i += 1) t.insert((i * 37) % 200);
  assert.equal(t.length, 200);
  assert.ok(treeHeight(t.root) <= 40, `height ${treeHeight(t.root)} too large`);
});

function treeHeight(node) {
  if (node === null) return 0;
  return 1 + Math.max(treeHeight(node.left), treeHeight(node.right));
}
