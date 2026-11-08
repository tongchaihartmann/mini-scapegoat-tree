/**
 * A scapegoat tree is a self-balancing binary search tree that does not store
 * balance factors or colours. Instead it enforces a height bound of
 * log_{1/alpha}(n). When an insertion violates that bound, the tree walks back
 * up the insertion path to find the shallowest ancestor whose subtree is
 * sufficiently unbalanced, and rebuilds that whole subtree into a perfectly
 * balanced one.
 *
 * The trade-off is that individual insertions can be O(n) when a rebuild is
 * triggered, but amortised over a sequence of insertions the cost is O(log n).
 * In exchange the tree needs no extra per-node metadata and deletions are
 * handled by a simple "lazy" rebuild when the tree has shrunk too far.
 *
 * The implementation here uses an explicit parent pointer on every node so
 * that the scapegoat search can walk upward without recursion. This keeps the
 * hot path iterative and avoids stack growth on degenerate inputs.
 */

const DEFAULT_ALPHA = 0.75;

export class ScapegoatTree {
  /**
   * @param {number} [alpha] balance factor in (0.5, 1). Smaller values force
   *   more aggressive rebuilding (better balance, more work). The default of
   *   0.75 is the value most commonly used in practice.
   */
  constructor(alpha = DEFAULT_ALPHA) {
    if (!(alpha > 0.5 && alpha < 1)) {
      throw new RangeError('alpha must be strictly between 0.5 and 1');
    }
    this.alpha = alpha;
    this.root = null;
    this.size = 0;
    // maxSize is the largest size the tree has had since the last full
    // rebuild. It drives the lazy deletion rule: when size < alpha * maxSize
    // we rebuild the whole tree from scratch.
    this.maxSize = 0;
  }

  /** Insert a value. Duplicates are ignored. */
  insert(value) {
    if (this.root === null) {
      this.root = newNode(value, null);
      this.size = 1;
      this.maxSize = 1;
      return true;
    }

    // Standard BST descent, recording the path so we can rebuild later.
    let current = this.root;
    while (true) {
      if (value < current.value) {
        if (current.left === null) {
          current.left = newNode(value, current);
          break;
        }
        current = current.left;
      } else if (value > current.value) {
        if (current.right === null) {
          current.right = newNode(value, current);
          break;
        }
        current = current.right;
      } else {
        return false; // duplicate
      }
    }

    this.size += 1;
    if (this.size > this.maxSize) this.maxSize = this.size;

    // Walk back up looking for a scapegoat. The height bound is
    // floor(log_{1/alpha}(size)). We check the depth of the newly inserted
    // node against that bound; if it is too deep, the shallowest ancestor
    // whose subtree is over the alpha threshold is the scapegoat.
    const depthLimit = Math.floor(Math.log(this.size) / Math.log(1 / this.alpha));
    let node = current; // current is the parent of the new leaf
    let depth = 0;
    // Compute the depth of the new leaf by walking up. We do this in the same
    // loop as the scapegoat search to avoid a second pass.
    let leaf = current.left && current.left.value === value ? current.left : current.right;
    // The leaf may be null if we broke out of the loop differently; find it.
    if (leaf === null || leaf === undefined) {
      // fall back: scan children for the value we just inserted
      leaf = current.left && current.left.value === value ? current.left : current.right;
    }
    // Walk from the leaf up to the root, tracking depth.
    let probe = leaf;
    let d = 0;
    while (probe !== null) {
      d += 1;
      probe = probe.parent;
    }
    if (d <= depthLimit) return true;

    // Find the scapegoat: the highest ancestor whose subtree is unbalanced.
    let scapegoat = leaf;
    let parent = scapegoat ? scapegoat.parent : null;
    while (parent !== null) {
      const leftSize = subtreeSize(parent.left);
      const rightSize = subtreeSize(parent.right);
      const total = leftSize + rightSize + 1;
      if (leftSize > this.alpha * total || rightSize > this.alpha * total) {
        scapegoat = parent;
      }
      parent = parent.parent;
    }

    // Rebuild the scapegoat subtree into a perfectly balanced one.
    this._rebuild(scapegoat);
    return true;
  }

  /** Return true if the value is present. */
  has(value) {
    let current = this.root;
    while (current !== null) {
      if (value < current.value) current = current.left;
      else if (value > current.value) current = current.right;
      else return true;
    }
    return false;
  }

  /** Remove a value. Returns true if the value was present. */
  delete(value) {
    let current = this.root;
    while (current !== null) {
      if (value < current.value) current = current.left;
      else if (value > current.value) current = current.right;
      else break;
    }
    if (current === null) return false;

    this._deleteNode(current);
    this.size -= 1;

    // Lazy deletion rule: if the tree has shrunk below alpha * maxSize,
    // rebuild the whole thing to restore the height bound.
    if (this.size < this.alpha * this.maxSize) {
      this._rebuild(this.root);
      this.maxSize = this.size;
    }
    return true;
  }

  /** Number of stored values. */
  get length() {
    return this.size;
  }

  /** In-order traversal as an array. */
  toArray() {
    const out = [];
    const stack = [];
    let node = this.root;
    while (node !== null || stack.length > 0) {
      while (node !== null) {
        stack.push(node);
        node = node.left;
      }
      node = stack.pop();
      out.push(node.value);
      node = node.right;
    }
    return out;
  }

  /**
   * Rebuild the subtree rooted at `node` into a perfectly balanced tree.
   * The parent pointer of the subtree root is preserved so the rest of the
   * tree stays connected.
   */
  _rebuild(node) {
    if (node === null) return;
    const parent = node.parent;
    const wasLeft = parent !== null && parent.left === node;
    const nodes = flatten(node);
    const rebuilt = buildBalanced(nodes, 0, nodes.length - 1, parent);
    if (parent === null) {
      this.root = rebuilt;
    } else if (wasLeft) {
      parent.left = rebuilt;
    } else {
      parent.right = rebuilt;
    }
  }

  /**
   * Remove a node from the tree. If it has two children we replace its value
   * with the in-order successor and delete the successor instead, which keeps
   * the BST ordering intact without needing to splice pointers in two places.
   */
  _deleteNode(node) {
    if (node.left !== null && node.right !== null) {
      let successor = node.right;
      while (successor.left !== null) successor = successor.left;
      node.value = successor.value;
      node = successor;
    }
    const child = node.left !== null ? node.left : node.right;
    const parent = node.parent;
    if (child !== null) child.parent = parent;
    if (parent === null) {
      this.root = child;
    } else if (parent.left === node) {
      parent.left = child;
    } else {
      parent.right = child;
    }
  }
}

function newNode(value, parent) {
  return { value, left: null, right: null, parent };
}

function subtreeSize(node) {
  if (node === null) return 0;
  let count = 0;
  const stack = [node];
  while (stack.length > 0) {
    const n = stack.pop();
    count += 1;
    if (n.left !== null) stack.push(n.left);
    if (n.right !== null) stack.push(n.right);
  }
  return count;
}

function flatten(node) {
  const out = [];
  const stack = [];
  let current = node;
  while (current !== null || stack.length > 0) {
    while (current !== null) {
      stack.push(current);
      current = current.left;
    }
    current = stack.pop();
    out.push(current.value);
    current = current.right;
  }
  return out;
}

function buildBalanced(values, lo, hi, parent) {
  if (lo > hi) return null;
  const mid = (lo + hi) >>> 1;
  const node = newNode(values[mid], parent);
  node.left = buildBalanced(values, lo, mid - 1, node);
  node.right = buildBalanced(values, mid + 1, hi, node);
  return node;
}
