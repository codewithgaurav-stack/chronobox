import { useMemo } from "react";

function flattenTreeNodes(root) {
  if (!root) return [];
  const result = [];
  const stack = [root];
  while (stack.length > 0) {
    const curr = stack.pop();
    if (!curr) continue;
    result.push(curr);
    if (Array.isArray(curr.children)) {
      for (let i = curr.children.length - 1; i >= 0; i--) {
        stack.push(curr.children[i]);
      }
    }
  }
  return result;
}

function TreeNodeBranch({
  node,
  selectedNodeId,
  currentNodeId,
  activePathIds,
  onSelectNode,
  onRewindNode,
  isRunning,
}) {
  if (!node) return null;

  const id = String(node._id || node.id);
  const isSelected = selectedNodeId != null && id === String(selectedNodeId);
  const isCurrent = currentNodeId != null && id === String(currentNodeId);
  const isBlocked = Boolean(node.astResult && node.astResult.safe === false);

  return (
    <div className="tree-branch">
      <div
        className={`tree-node tree-node-card phase-${node.phase} ${
          isSelected ? "selected" : ""
        } ${isCurrent ? "current" : ""} ${
          activePathIds.has(id) ? "active-branch" : ""
        } ${isBlocked ? "blocked" : ""}`}
        onClick={() => onSelectNode?.(node)}
      >
        <div className="node-top">
          <span className="node-phase">{node.phase}</span>
          <span className="node-depth">d{node.depth ?? 0}</span>
        </div>

        <div className="node-thought">
          {node.thought || node.code?.slice(0, 50) || "Snapshot"}
        </div>

        <div className="node-actions">
          {isCurrent && <span className="active-tag">HEAD</span>}
          <button
            type="button"
            className="btn-mini"
            disabled={isRunning || isCurrent}
            onClick={(e) => {
              e.stopPropagation();
              onRewindNode?.(id);
            }}
          >
            Rewind Here
          </button>
        </div>
      </div>

      {Array.isArray(node.children) && node.children.length > 0 && (
        <div className="tree-children">
          {node.children.map((child, idx) => (
            <TreeNodeBranch
              key={String(child?._id || child?.id || `${id}-${idx}`)}
              node={child}
              selectedNodeId={selectedNodeId}
              currentNodeId={currentNodeId}
              activePathIds={activePathIds}
              onSelectNode={onSelectNode}
              onRewindNode={onRewindNode}
              isRunning={isRunning}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ExecutionTree({
  treeRoot,
  nodes: nodesProp,
  selectedNodeId,
  currentNodeId,
  onSelectNode,
  onRewindNode,
  isRunning,
}) {
  const { activePathIds } = useMemo(() => {
    const nodes =
      Array.isArray(nodesProp) && nodesProp.length > 0
        ? nodesProp
        : flattenTreeNodes(treeRoot);

    const nodeMap = new Map(nodes.map((n) => [String(n._id || n.id), n]));
    const pathSet = new Set();
    let cursorId = currentNodeId ? String(currentNodeId) : null;

    while (cursorId && nodeMap.has(cursorId) && !pathSet.has(cursorId)) {
      pathSet.add(cursorId);
      const curr = nodeMap.get(cursorId);
      cursorId = curr?.parentId ? String(curr.parentId) : null;
    }

    return { nodeMap, activePathIds: pathSet };
  }, [treeRoot, nodesProp, currentNodeId]);

  return (
    <div className="panel tree-panel">
      <div className="panel-header">
        <h3>Time-Travel State Tree</h3>
        <span className="muted">Click node to inspect • Rewind to branch</span>
      </div>

      <div className="tree-canvas">
        {!treeRoot ? (
          <p className="muted">State tree will appear once a session starts.</p>
        ) : (
          <TreeNodeBranch
            node={treeRoot}
            selectedNodeId={selectedNodeId}
            currentNodeId={currentNodeId}
            activePathIds={activePathIds}
            onSelectNode={onSelectNode}
            onRewindNode={onRewindNode}
            isRunning={isRunning}
          />
        )}
      </div>
    </div>
  );
}