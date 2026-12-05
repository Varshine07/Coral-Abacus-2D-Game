(function (root) {
  'use strict';

  /**
   * Exact physical rail-respecting solver for a single abacus column.
   * On a non-crossing horizontal rail of k beads, activating m beads means
   * activating the rightmost m beads (indices k-m .. k-1).
   * Returns an array of { r, b, value } if solvable, else null.
   */
  function findColumnSolution(column) {
    const railOptions = [];
    for (let r = 0; r < column.rails.length; r += 1) {
      const beads = column.rails[r].beads;
      const opts = [];
      for (let countActive = 0; countActive <= beads.length; countActive += 1) {
        let sum = 0;
        const picked = [];
        for (let b = beads.length - countActive; b < beads.length; b += 1) {
          sum += beads[b].value;
          picked.push({ r, b, value: beads[b].value });
        }
        opts.push({ sum, picked });
      }
      railOptions.push(opts);
    }

    function search(railIdx, accSum, accPicked) {
      if (railIdx === railOptions.length) {
        return accSum === column.target ? accPicked : null;
      }
      const opts = railOptions[railIdx];
      for (let i = 0; i < opts.length; i += 1) {
        const res = search(railIdx + 1, accSum + opts[i].sum, accPicked.concat(opts[i].picked));
        if (res) return res;
      }
      return null;
    }

    return search(0, 0, []);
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
