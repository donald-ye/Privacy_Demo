import type { NodeId } from '../core/tree';
import { isLeaf } from '../core/tree';

interface NodeLayout {
  x: number;
  y: number;
  lines: string[];
}

const W = 148;
const NODES: Record<NodeId, NodeLayout> = {
  root: { x: 80, y: 215, lines: ['What gets', 'released?'] },
  aggregate: { x: 272, y: 80, lines: ['Aggregate stats.', 'Trade accuracy for', 'a guarantee?'] },
  records: { x: 272, y: 235, lines: ['Individual records.', 'Need real values?'] },
  joint: { x: 272, y: 368, lines: ['Joint computation,', 'no raw sharing'] },
  trust: { x: 480, y: 42, lines: ['Trusted holder?'] },
  risk: { x: 480, y: 272, lines: ['Specific attributes', 'must stay hidden?'] },
  centralDp: { x: 712, y: 20, lines: ['Central DP'] },
  localDp: { x: 712, y: 70, lines: ['Local DP'] },
  suppression: { x: 712, y: 132, lines: ['Cell suppression', '+ law'] },
  synthetic: { x: 712, y: 198, lines: ['Synthetic data'] },
  kAnon: { x: 712, y: 254, lines: ['k-anonymity'] },
  funnel: { x: 712, y: 310, lines: ['Privacy Funnel'] },
  mpc: { x: 712, y: 368, lines: ['MPC'] },
};

const EDGES: [NodeId, NodeId, string][] = [
  ['root', 'aggregate', ''],
  ['root', 'records', ''],
  ['root', 'joint', ''],
  ['aggregate', 'trust', 'yes'],
  ['aggregate', 'suppression', 'no'],
  ['trust', 'centralDp', 'yes'],
  ['trust', 'localDp', 'no'],
  ['records', 'synthetic', 'no'],
  ['records', 'risk', 'yes'],
  ['risk', 'kAnon', 'no'],
  ['risk', 'funnel', 'yes'],
  ['joint', 'mpc', ''],
];

function height(n: NodeLayout) {
  return 16 + n.lines.length * 14;
}

export function DecisionTree({ path }: { path: NodeId[] }) {
  const onPath = new Set(path);
  const edgeOn = (a: NodeId, b: NodeId) => path.indexOf(b) === path.indexOf(a) + 1 && onPath.has(a);

  return (
    <svg className="tree" viewBox="0 0 800 400" role="img" aria-label={`Decision tree. Current path: ${path.join(', ')}`}>
      {EDGES.map(([a, b, label]) => {
        const A = NODES[a], B = NODES[b];
        const x1 = A.x + W / 2, x2 = B.x - W / 2, mid = (x1 + x2) / 2;
        const on = edgeOn(a, b);
        return (
          <g key={`${a}-${b}`} className={on ? 'edge on' : 'edge'}>
            <path d={`M${x1},${A.y} H${mid - 8} Q${mid},${A.y} ${mid},${A.y + Math.sign(B.y - A.y) * 8} V${B.y - Math.sign(B.y - A.y) * 8} Q${mid},${B.y} ${mid + 8},${B.y} H${x2}`} />
            {label && (
              <text x={mid + 6} y={(A.y + B.y) / 2 + (B.y >= A.y ? 4 : -2)} className="edge-label">
                {label}
              </text>
            )}
          </g>
        );
      })}
      {(Object.keys(NODES) as NodeId[]).map((id) => {
        const n = NODES[id];
        const h = height(n);
        const cls = ['node', isLeaf(id) ? 'leaf' : 'branch', onPath.has(id) ? 'on' : ''].join(' ');
        return (
          <g key={id} className={cls}>
            <rect x={n.x - W / 2} y={n.y - h / 2} width={W} height={h} rx={3} />
            {n.lines.map((line, i) => (
              <text key={i} x={n.x} y={n.y - ((n.lines.length - 1) * 14) / 2 + i * 14 + 4} textAnchor="middle">
                {line}
              </text>
            ))}
          </g>
        );
      })}
    </svg>
  );
}
