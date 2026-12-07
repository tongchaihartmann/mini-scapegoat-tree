# mini-scapegoat-tree

A self-balancing binary search tree that keeps itself balanced by rebuilding
subtrees when their height exceeds a logarithmic bound.

```js
import { ScapegoatTree } from './src/index.js';

const tree = new ScapegoatTree();
tree.insert(5);
tree.insert(3);
tree.insert(7);

tree.has(3);      // true
tree.has(4);      // false
tree.toArray();   // [3, 5, 7]
tree.length;      // 3

tree.delete(5);   // true
tree.has(5);      // false
```

The constructor also accepts an optional balance factor:

```js
const tree = new ScapegoatTree(0.6);
```

## Why this exists

Most self-balancing trees store extra state (balance factors, colours, or
sizes) on every node. A scapegoat tree does not. Instead it enforces a height
bound of `log_{1/alpha}(n)` and, when an insertion breaks that bound, walks back
up the insertion path to find the shallowest ancestor whose subtree is
sufficiently unbalanced and rebuilds that subtree into a perfectly balanced
one. The trade-off is that a single insertion can be O(n) when a rebuild is
triggered, but the amortised cost is O(log n). Deletions are handled lazily: the
tree remembers its maximum size and rebuilds the whole tree once it has shrunk
below `alpha * maxSize`.

The implementation uses an explicit parent pointer on every node so the
scapegoat search can walk upward without recursion. This keeps the hot path
iterative and avoids stack growth on degenerate inputs.

## Edge cases

- Duplicate insertions are ignored and return `false`.
- Deleting a missing value returns `false` and leaves the tree unchanged.
- `alpha` must be strictly between `0.5` and `1`; anything else throws a
  `RangeError`.
- The tree stores values with the `<` and `>` operators, so it works with any
  values that support those operators (numbers, strings, and so on).

## Performance

The window keeps a bounded buffer, so `push` is constant time and memory does not
grow with the length of the stream. `peak` and `trough` are linear in the window
size, which is the trade that keeps `push` cheap.

