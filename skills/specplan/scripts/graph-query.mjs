/** Shared by Node and the viewer. Only semantic assertions participate in traversal. */
export function createSpecplanQuery(graph) {
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  const assertions = new Map(graph.assertions.map((assertion) => [assertion.id, assertion]));
  const byPredicate = new Map();
  const parents = new Map();
  const children = new Map();
  const incoming = new Map();
  const outgoing = new Map();
  function append(index, key, value) {
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(value);
  }
  for (const node of graph.nodes) {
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

  function traverse(id, { direction = 'outgoing', predicate, maxDepth = Infinity } = {}) {
    if (!['incoming', 'outgoing', 'both'].includes(direction)) throw new Error('Invalid traversal direction');
    if (maxDepth !== Infinity && (!Number.isInteger(maxDepth) || maxDepth < 0)) throw new Error('Invalid traversal depth');
    if (!nodes.has(id)) return null;

    const queue = [{ id, depth: 0 }];
    const visited = new Set([id]);
    const links = new Map();
    function visit(list, endpoint, depth) {
      for (const assertion of list || []) {
        if (predicate !== undefined && assertion.predicate !== predicate) continue;
        links.set(assertion.id, assertion);
        const peer = assertion[endpoint];
        if (visited.has(peer)) continue;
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
    return { nodes: queue.map((entry) => nodes.get(entry.id)), assertions: [...links.values()] };
  }

  return {
    node: (id) => nodes.get(id) ?? null,
    assertion: (id) => assertions.get(id) ?? null,
    assertions: (predicate) => predicate === undefined ? [...assertions.values()] : (byPredicate.get(predicate) || []).slice(),
    relationships,
    navigation,
    traverse,
  };
}
