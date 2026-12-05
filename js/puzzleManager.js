(function (root) {
  'use strict';

  /**
   * Exact subset-sum solver for a single abacus column.
   * Returns a valid combination of bead indices per rail if solvable, else null.
   */
  function findColumnSolution(column) {
    const flatBeads = [];
    for (let r = 0; r < column.rails.length; r += 1) {
      const rail = column.rails[r];
      for (let b = 0; b < rail.beads.length; b += 1) {
        flatBeads.push({ r, b, value: rail.beads[b].value });
      }
    }

    const total = flatBeads.length;
    const limit = 1 << total;
    for (let mask = 0; mask < limit; mask += 1) {
      let sum = 0;
      for (let i = 0; i < total; i += 1) {
        if (mask & (1 << i)) sum += flatBeads[i].value;
      }
      if (sum === column.target) {
        const chosen = [];
        for (let i = 0; i < total; i += 1) {
          if (mask & (1 << i)) chosen.push(flatBeads[i]);
        }
        return chosen;
      }
    }
    return null;
  }

  function isAbacusSolvable(abacusNode) {
    for (let c = 0; c < abacusNode.columns.length; c += 1) {
      if (!findColumnSolution(abacusNode.columns[c])) {
        return false;
      }
    }
    return true;
  }

  class PuzzleManager {
    constructor(abacusNodes = []) {
      this.nodes = abacusNodes;
    }

    setNodes(abacusNodes) {
      this.nodes = abacusNodes || [];
    }

    getSolvedIds() {
      const set = new Set();
      for (let i = 0; i < this.nodes.length; i += 1) {
        if (this.nodes[i].solved) set.add(this.nodes[i].id);
      }
      return set;
    }

    getSolvedCount() {
      let count = 0;
      for (let i = 0; i < this.nodes.length; i += 1) {
        if (this.nodes[i].solved) count += 1;
      }
      return count;
    }

    isAllSolved() {
      if (!this.nodes.length) return false;
      for (let i = 0; i < this.nodes.length; i += 1) {
        if (!this.nodes[i].solved) return false;
      }
      return true;
    }

    getAllColumnSummaries() {
      const list = [];
      for (let i = 0; i < this.nodes.length; i += 1) {
        const n = this.nodes[i];
        for (let c = 0; c < n.columns.length; c += 1) {
          const col = n.columns[c];
          list.push({
            nodeId: n.id,
            nodeName: n.name,
            label: col.label,
            current: col.currentSum,
            target: col.target,
            solved: col.solved
          });
        }
      }
      return list;
    }

    validateAllSolvable() {
      for (let i = 0; i < this.nodes.length; i += 1) {
        if (!isAbacusSolvable(this.nodes[i])) {
          return { ok: false, failedNode: this.nodes[i].id };
        }
      }
      return { ok: true };
    }
  }

  const exportsObj = {
    PuzzleManager,
    findColumnSolution,
    isAbacusSolvable
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.CoralAbacus = root.CoralAbacus || {};
    root.CoralAbacus.PuzzleManager = PuzzleManager;
    root.CoralAbacus.PuzzleUtils = exportsObj;
  }
})(typeof window !== 'undefined' ? window : globalThis);
