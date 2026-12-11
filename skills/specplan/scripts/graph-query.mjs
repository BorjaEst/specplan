/** Shared by Node and the viewer. Only semantic assertions participate in traversal. */
export function createSpecplanQuery(graph) {
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  const assertions = new Map(graph.assertions.map((assertion) => [assertion.id, assertion]));
  const byPredicate = new Map();
  const parents = new Map();
  const children = new Map();
  const knownKinds = new Set();
  const incoming = new Map();
  const outgoing = new Map();
  function append(index, key, value) {
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(value);
  }
  for (const node of graph.nodes) {
    knownKinds.add(node.kind);
    parents.set(node.id, node.parent ?? null);
    append(children, node.parent ?? null, node.id);
  }
  for (const assertion of graph.assertions) {
    append(byPredicate, assertion.predicate, assertion);
    append(incoming, assertion.target, assertion);
    append(outgoing, assertion.source, assertion);
  }

  const filtered = (list, predicate) => predicate === undefined
    ? (list || []).slice()
    : (list || []).filter((assertion) => assertion.predicate === predicate);

  function relationships(id, predicate) {
    if (!nodes.has(id)) return null;
    return { incoming: filtered(incoming.get(id), predicate), outgoing: filtered(outgoing.get(id), predicate) };
  }

  function navigation(id = null) {
    if (id !== null && !nodes.has(id)) return null;
    return { parent: parents.get(id) ?? null, children: (children.get(id) || []).slice() };
  }

  function checkDirection(direction) {
    if (!['incoming', 'outgoing', 'both'].includes(direction)) throw new Error('Invalid traversal direction');
  }

  function walk(seeds, { direction, maxDepth, admit }) {
    const queue = seeds.map((id) => ({ id, depth: 0 }));
    const visited = new Set(seeds);
    function visit(list, endpoint, depth) {
      for (const assertion of list || []) {
        const peer = assertion[endpoint];
        const isNew = !visited.has(peer);
        if (!admit(assertion, nodes.get(peer), isNew, visited.size) || !isNew) continue;
        visited.add(peer);
        queue.push({ id: peer, depth });
      }
    }
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const current = queue[cursor];
      if (current.depth >= maxDepth) continue;
      if (direction !== 'incoming') visit(outgoing.get(current.id), 'target', current.depth + 1);
      if (direction !== 'outgoing') visit(incoming.get(current.id), 'source', current.depth + 1);
    }
    return queue.map((entry) => nodes.get(entry.id));
  }

  function traverse(id, { direction = 'outgoing', predicate, maxDepth = Infinity } = {}) {
    checkDirection(direction);
    if (maxDepth !== Infinity && (!Number.isInteger(maxDepth) || maxDepth < 0)) throw new Error('Invalid traversal depth');
    if (!nodes.has(id)) return null;
    const links = new Map();
    const reached = walk([id], {
      direction, maxDepth,
      admit(assertion) {
        if (predicate !== undefined && assertion.predicate !== predicate) return false;
        links.set(assertion.id, assertion);
        return true;
      },
    });
    return { nodes: reached, assertions: [...links.values()] };
  }

  function restriction(values, vocabulary, fallback, label) {
    if (values === undefined) return null;
    if (!Array.isArray(values)) throw new Error(`${label} restrictions must be an array`);
    const allowed = new Set(values);
    for (const value of allowed) {
      if (typeof value !== 'string' || !(vocabulary ? Object.hasOwn(vocabulary, value) : fallback.has(value))) {
        throw new Error(`Unknown ${label} "${value}"`);
      }
    }
    return allowed;
  }

  function selectContext(seedIds, {
    predicates, nodeKinds, direction = 'outgoing', maxDepth = 2, maxNodes = 50, maxAssertions = 100,
  } = {}) {
    checkDirection(direction);
    if (!Array.isArray(seedIds) || !seedIds.length) throw new Error('At least one seed node is required');
    const seeds = [...new Set(seedIds)];
    for (const id of seeds) if (!nodes.has(id)) throw new Error(`Unknown seed node "${id}"`);
    if (!Number.isSafeInteger(maxDepth) || maxDepth < 0) throw new Error('Invalid context depth');
    if (!Number.isSafeInteger(maxNodes) || maxNodes < seeds.length) throw new Error('Node limit must cover every seed');
    if (!Number.isSafeInteger(maxAssertions) || maxAssertions < 0) throw new Error('Invalid assertion limit');
    const allowedPredicates = restriction(predicates, graph.vocabulary?.predicates, byPredicate, 'predicate');
    const allowedKinds = restriction(nodeKinds, graph.vocabulary?.nodeKinds, knownKinds, 'node kind');
    const links = new Map();
    const truncated = { nodes: false, assertions: false };
    const reached = walk(seeds, {
      direction, maxDepth,
      admit(assertion, peer, isNew, nodeCount) {
        if (allowedPredicates && !allowedPredicates.has(assertion.predicate)) return false;
        if (isNew && allowedKinds && !allowedKinds.has(peer.kind)) return false;
        if (links.has(assertion.id)) return true;
        if (isNew && nodeCount >= maxNodes) {
          truncated.nodes = true;
          return false;
        }
        if (links.size >= maxAssertions) {
          truncated.assertions = true;
          return false;
        }
        links.set(assertion.id, assertion);
        return true;
      },
    });
    return { seeds, nodes: reached, assertions: [...links.values()], truncated };
  }

  return {
    node: (id) => nodes.get(id) ?? null,
    assertion: (id) => assertions.get(id) ?? null,
    assertions: (predicate) => predicate === undefined ? [...assertions.values()] : (byPredicate.get(predicate) || []).slice(),
    relationships,
    navigation,
    traverse,
    selectContext,
  };
}
