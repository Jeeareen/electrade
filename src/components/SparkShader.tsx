"use client";

import { useEffect, useRef } from "react";

interface PcbNode {
  id: number;
  col: number;
  row: number;
  x: number;
  y: number;
  netId: number;
  isVia: boolean;
  isPin: boolean;
}

interface PcbEdge {
  id: number;
  a: number;
  b: number;
  length: number;
  netId: number;
}

interface IcPackage {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface CircuitBoard {
  width: number;
  height: number;
  nodes: PcbNode[];
  edges: PcbEdge[];
  adj: Array<Array<{ to: number; edgeId: number; length: number }>>;
  netEdges: Map<number, number[]>;
  netNodes: Map<number, number[]>;
  chips: IcPackage[];
  showcaseEdgeId: number;
}

interface ContactHit {
  edge: PcbEdge;
  cx: number;
  cy: number;
  distA: number;
  distB: number;
}

interface ActivePropagation {
  netId: number;
  hitEdgeId: number;
  cx: number;
  cy: number;
  distA: number;
  distB: number;
  nodeDistances: Map<number, number>;
  maxWireDist: number;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

function buildCircuitBoard(width: number, height: number): CircuitBoard {
  const rand = mulberry32(42197);
  const cellSize = 34;
  const cols = Math.max(6, Math.floor(width / cellSize));
  const rows = Math.max(4, Math.floor(height / cellSize));
  const offsetX = (width - (cols - 1) * cellSize) * 0.5;
  const offsetY = (height - (rows - 1) * cellSize) * 0.5;

  const totalCells = cols * rows;
  const cellState = new Int32Array(totalCells).fill(-1); // -1 free, -2 chip interior, >=0 nodeId
  const usedDiagonals = new Set<string>();
  const nodes: PcbNode[] = [];
  const edges: PcbEdge[] = [];
  const adj: Array<Array<{ to: number; edgeId: number; length: number }>> = [];
  const chips: IcPackage[] = [];
  const pinSeeds: number[] = [];

  const idx = (c: number, r: number) => r * cols + c;
  const inBounds = (c: number, r: number) =>
    c >= 0 && c < cols && r >= 0 && r < rows;

  const createNode = (
    c: number,
    r: number,
    netId: number,
    isPin = false
  ): number => {
    const id = nodes.length;
    nodes.push({
      id,
      col: c,
      row: r,
      x: offsetX + c * cellSize,
      y: offsetY + r * cellSize,
      netId,
      isVia: false,
      isPin,
    });
    adj.push([]);
    cellState[idx(c, r)] = id;
    return id;
  };

  const addEdge = (aId: number, bId: number, netId: number) => {
    const a = nodes[aId];
    const b = nodes[bId];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const edgeId = edges.length;
    edges.push({ id: edgeId, a: aId, b: bId, length, netId });
    adj[aId].push({ to: bId, edgeId, length });
    adj[bId].push({ to: aId, edgeId, length });
  };

  // Place 2-3 IC chip packages mainly in the center-right hero area
  const chipSpecs = [
    {
      c0: Math.floor(cols * 0.58),
      r0: Math.max(1, Math.floor(rows * 0.24)),
      wCells: 3,
      hCells: 2,
    },
    {
      c0: Math.floor(cols * 0.8),
      r0: Math.max(1, Math.floor(rows * 0.56)),
      wCells: 2,
      hCells: 2,
    },
    {
      c0: Math.floor(cols * 0.38),
      r0: Math.max(1, Math.floor(rows * 0.62)),
      wCells: 2,
      hCells: 1,
    },
  ];

  let nextNetId = 0;

  for (const spec of chipSpecs) {
    const c1 = spec.c0 + spec.wCells;
    const r1 = spec.r0 + spec.hCells;
    if (c1 >= cols - 1 || r1 >= rows - 1 || spec.c0 < 1) continue;

    let blocked = false;
    for (let r = spec.r0 - 1; r <= r1 + 1 && !blocked; r += 1) {
      for (let c = spec.c0 - 1; c <= c1 + 1; c += 1) {
        if (inBounds(c, r) && cellState[idx(c, r)] !== -1) {
          blocked = true;
          break;
        }
      }
    }
    if (blocked) continue;

    for (let r = spec.r0; r <= r1; r += 1) {
      for (let c = spec.c0; c <= c1; c += 1) {
        const onPerimeter =
          c === spec.c0 || c === c1 || r === spec.r0 || r === r1;
        const isCorner =
          (c === spec.c0 || c === spec.c0 + spec.wCells) &&
          (r === spec.r0 || r === spec.r0 + spec.hCells);
        if (onPerimeter && !isCorner) {
          const pinId = createNode(c, r, nextNetId++, true);
          pinSeeds.push(pinId);
        } else {
          cellState[idx(c, r)] = -2;
        }
      }
    }

    chips.push({
      x: offsetX + (spec.c0 + 0.18) * cellSize,
      y: offsetY + (spec.r0 + 0.18) * cellSize,
      w: (spec.wCells - 0.36) * cellSize,
      h: (spec.hCells - 0.36) * cellSize,
    });
  }

  const canStep = (
    c: number,
    r: number,
    dc: number,
    dr: number
  ): boolean => {
    const nc = c + dc;
    const nr = r + dr;
    if (!inBounds(nc, nr)) return false;
    if (cellState[idx(nc, nr)] !== -1) return false;

    if (dc !== 0 && dr !== 0) {
      const boxC = Math.min(c, nc);
      const boxR = Math.min(r, nr);
      if (usedDiagonals.has(`${boxC},${boxR}`)) return false;
    }
    return true;
  };

  const growNetFrom = (seedNodeId: number, maxSegments: number) => {
    const netId = nodes[seedNodeId].netId;
    const frontier: number[] = [seedNodeId];
    let segments = 0;

    while (frontier.length > 0 && segments < maxSegments) {
      const pickRecent = rand() < 0.78;
      const fIndex = pickRecent
        ? frontier.length - 1
        : Math.floor(rand() * frontier.length);
      const currId = frontier[fIndex];
      const curr = nodes[currId];

      // Gather valid neighbor moves
      const candidates: Array<{ dc: number; dr: number; score: number }> = [];
      for (const [dc, dr] of DIRECTIONS) {
        if (!canStep(curr.col, curr.row, dc, dr)) continue;
        // Prefer continuing straight or 45-degree turns over tight zigzags
        let score = 1 + rand() * 0.6;
        if (adj[currId].length === 1) {
          const prev = nodes[adj[currId][0].to];
          const prevDc = curr.col - prev.col;
          const prevDr = curr.row - prev.row;
          const dot = dc * prevDc + dr * prevDr;
          if (dot > 0) score += 1.4;
          else if (dot < 0) score -= 0.7;
        }
        candidates.push({ dc, dr, score });
      }

      if (candidates.length === 0) {
        frontier.splice(fIndex, 1);
        continue;
      }

      candidates.sort((a, b) => b.score - a.score);
      const chosen = candidates[0];
      const nc = curr.col + chosen.dc;
      const nr = curr.row + chosen.dr;

      if (chosen.dc !== 0 && chosen.dr !== 0) {
        const boxC = Math.min(curr.col, nc);
        const boxR = Math.min(curr.row, nr);
        usedDiagonals.add(`${boxC},${boxR}`);
      }

      const nextId = createNode(nc, nr, netId, false);
      addEdge(currId, nextId, netId);
      segments += 1;

      frontier.push(nextId);
      // Occasionally allow branching from currId by keeping it in frontier
      if (adj[currId].length >= 3 || rand() < 0.68) {
        const currPos = frontier.indexOf(currId);
        if (currPos !== -1) frontier.splice(currPos, 1);
      }
    }
  };

  // First grow nets from IC pins so chips connect to the board traces
  for (const pinId of pinSeeds) {
    const budget = 8 + Math.floor(rand() * 24);
    growNetFrom(pinId, budget);
  }

  // Fill remaining board cells with independent multi-size circuit nets
  const freeCoords: Array<[number, number]> = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (cellState[idx(c, r)] === -1) {
        freeCoords.push([c, r]);
      }
    }
  }
  for (let i = freeCoords.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [freeCoords[i], freeCoords[j]] = [freeCoords[j], freeCoords[i]];
  }

  for (const [c, r] of freeCoords) {
    if (cellState[idx(c, r)] !== -1) continue;

    // Check if at least one neighbor is free so we don't place isolated dots
    let hasFreeNeighbor = false;
    for (const [dc, dr] of DIRECTIONS) {
      if (canStep(c, r, dc, dr)) {
        hasFreeNeighbor = true;
        break;
      }
    }
    if (!hasFreeNeighbor) continue;

    const netId = nextNetId++;
    const seedId = createNode(c, r, netId, false);
    const roll = rand();
    const budget =
      roll < 0.25
        ? 18 + Math.floor(rand() * 24)
        : roll < 0.65
          ? 7 + Math.floor(rand() * 10)
          : 2 + Math.floor(rand() * 5);
    growNetFrom(seedId, budget);
  }

  const netEdges = new Map<number, number[]>();
  const netNodes = new Map<number, number[]>();

  for (const node of nodes) {
    const degree = adj[node.id].length;
    if (!node.isPin && (degree === 1 || degree >= 3)) {
      node.isVia = true;
    }
    const list = netNodes.get(node.netId);
    if (list) list.push(node.id);
    else netNodes.set(node.netId, [node.id]);
  }

  for (const edge of edges) {
    const list = netEdges.get(edge.netId);
    if (list) list.push(edge.id);
    else netEdges.set(edge.netId, [edge.id]);
  }

  // Pick a prominent right-side showcase edge for idle state
  let showcaseEdgeId = edges.length > 0 ? 0 : -1;
  let bestScore = -1;
  for (const edge of edges) {
    const netSize = netEdges.get(edge.netId)?.length ?? 0;
    const midX = (nodes[edge.a].x + nodes[edge.b].x) * 0.5;
    if (midX > width * 0.52 && netSize > bestScore) {
      bestScore = netSize;
      showcaseEdgeId = edge.id;
    }
  }

  return {
    width,
    height,
    nodes,
    edges,
    adj,
    netEdges,
    netNodes,
    chips,
    showcaseEdgeId,
  };
}

function findNearestTrace(
  board: CircuitBoard,
  x: number,
  y: number,
  maxDistance: number
): ContactHit | null {
  let bestEdge: PcbEdge | null = null;
  let bestDistSq = maxDistance * maxDistance;
  let bestCx = 0;
  let bestCy = 0;
  let bestDistA = 0;
  let bestDistB = 0;

  for (const edge of board.edges) {
    const a = board.nodes[edge.a];
    const b = board.nodes[edge.b];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 0.001) continue;

    const t = Math.max(
      0,
      Math.min(1, ((x - a.x) * abx + (y - a.y) * aby) / lenSq)
    );
    const cx = a.x + abx * t;
    const cy = a.y + aby * t;
    const dx = x - cx;
    const dy = y - cy;
    const distSq = dx * dx + dy * dy;

    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestEdge = edge;
      bestCx = cx;
      bestCy = cy;
      const len = edge.length;
      bestDistA = t * len;
      bestDistB = (1 - t) * len;
    }
  }

  if (!bestEdge) return null;
  return {
    edge: bestEdge,
    cx: bestCx,
    cy: bestCy,
    distA: bestDistA,
    distB: bestDistB,
  };
}

function propagateConnectedNet(
  board: CircuitBoard,
  hit: ContactHit
): ActivePropagation {
  const netId = hit.edge.netId;
  const dist = new Map<number, number>();
  const visited = new Set<number>();
  const queue: Array<{ nodeId: number; d: number }> = [
    { nodeId: hit.edge.a, d: hit.distA },
    { nodeId: hit.edge.b, d: hit.distB },
  ];

  dist.set(hit.edge.a, hit.distA);
  dist.set(hit.edge.b, hit.distB);

  while (queue.length > 0) {
    let minIdx = 0;
    for (let i = 1; i < queue.length; i += 1) {
      if (queue[i].d < queue[minIdx].d) minIdx = i;
    }
    const current = queue[minIdx];
    queue.splice(minIdx, 1);

    if (visited.has(current.nodeId)) continue;
    visited.add(current.nodeId);

    for (const neighbor of board.adj[current.nodeId]) {
      const nextDist = current.d + neighbor.length;
      const prev = dist.get(neighbor.to);
      if (prev === undefined || nextDist < prev) {
        dist.set(neighbor.to, nextDist);
        queue.push({ nodeId: neighbor.to, d: nextDist });
      }
    }
  }

  let maxWireDist = Math.max(hit.distA, hit.distB);
  for (const d of dist.values()) {
    if (d > maxWireDist) maxWireDist = d;
  }

  return {
    netId,
    hitEdgeId: hit.edge.id,
    cx: hit.cx,
    cy: hit.cy,
    distA: hit.distA,
    distB: hit.distB,
    nodeDistances: dist,
    maxWireDist,
  };
}

function renderStaticBoard(
  board: CircuitBoard,
  dpr: number
): HTMLCanvasElement {
  const offscreen = document.createElement("canvas");
  offscreen.width = Math.max(1, Math.round(board.width * dpr));
  offscreen.height = Math.max(1, Math.round(board.height * dpr));
  const ctx = offscreen.getContext("2d");
  if (!ctx) return offscreen;

  ctx.scale(dpr, dpr);

  // Electrade teal solder-mask backdrop
  const bgGrad = ctx.createRadialGradient(
    board.width * 0.28,
    board.height * 0.45,
    board.width * 0.05,
    board.width * 0.55,
    board.height * 0.5,
    board.width * 0.85
  );
  bgGrad.addColorStop(0, "#079f91");
  bgGrad.addColorStop(1, "#056a60");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, board.width, board.height);

  // Base copper traces
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(18, 224, 203, 0.22)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const edge of board.edges) {
    const a = board.nodes[edge.a];
    const b = board.nodes[edge.b];
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();

  // IC chip packages
  for (const chip of board.chips) {
    ctx.fillStyle = "rgba(3, 62, 56, 0.72)";
    ctx.strokeStyle = "rgba(25, 232, 211, 0.32)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(chip.x, chip.y, chip.w, chip.h, 6);
    ctx.fill();
    ctx.stroke();

    // Orientation notch on chip corner
    ctx.fillStyle = "rgba(201, 255, 117, 0.32)";
    ctx.beginPath();
    ctx.arc(chip.x + 10, chip.y + 10, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Solder via pads & IC pin pads
  for (const node of board.nodes) {
    if (node.isPin) {
      ctx.fillStyle = "rgba(18, 224, 203, 0.38)";
      ctx.fillRect(node.x - 3.5, node.y - 3.5, 7, 7);
    } else if (node.isVia) {
      ctx.fillStyle = "rgba(18, 224, 203, 0.36)";
      ctx.beginPath();
      ctx.arc(node.x, node.y, 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#056e64";
      ctx.beginPath();
      ctx.arc(node.x, node.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return offscreen;
}

function drawPulseAlongSegment(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  dStart: number,
  drawnLen: number,
  timeSec: number,
  alpha: number
) {
  if (drawnLen < 2) return;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const fullLen = Math.hypot(dx, dy);
  if (fullLen < 0.01) return;

  const ux = dx / fullLen;
  const uy = dy / fullLen;

  const spacing = 64;
  const speed = 160;
  const phase = timeSec * speed;

  const kStart = Math.floor((dStart - phase) / spacing) - 1;
  const kEnd = Math.ceil((dStart + drawnLen - phase) / spacing) + 1;

  for (let k = kStart; k <= kEnd; k += 1) {
    const pulseDist = k * spacing + phase;
    const localPos = pulseDist - dStart;
    if (localPos < -10 || localPos > drawnLen + 10) continue;

    const segStart = Math.max(0, localPos - 10);
    const segEnd = Math.min(drawnLen, localPos + 10);
    if (segEnd <= segStart) continue;

    ctx.strokeStyle = `rgba(232, 255, 251, ${0.88 * alpha})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x1 + ux * segStart, y1 + uy * segStart);
    ctx.lineTo(x1 + ux * segEnd, y1 + uy * segEnd);
    ctx.stroke();
  }
}

function drawEnergizedNet(
  ctx: CanvasRenderingContext2D,
  board: CircuitBoard,
  prop: ActivePropagation,
  currentFront: number,
  timeSec: number,
  fadeAlpha: number,
  showContactDot: boolean
) {
  if (fadeAlpha <= 0.01) return;
  const netEdgeIds = board.netEdges.get(prop.netId) ?? [];
  const netNodeIds = board.netNodes.get(prop.netId) ?? [];

  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const drawPartialSegment = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    dStart: number,
    segLen: number
  ) => {
    if (dStart >= currentFront || segLen < 0.01) return;
    const progress = Math.max(
      0,
      Math.min(1, (currentFront - dStart) / segLen)
    );
    const ex = x1 + (x2 - x1) * progress;
    const ey = y1 + (y2 - y1) * progress;

    // Soft lime trace glow
    ctx.strokeStyle = `rgba(201, 255, 117, ${0.32 * fadeAlpha})`;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Crisp energized lime copper trace
    ctx.strokeStyle = `rgba(201, 255, 117, ${0.9 * fadeAlpha})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    drawPulseAlongSegment(
      ctx,
      x1,
      y1,
      x2,
      y2,
      dStart,
      segLen * progress,
      timeSec,
      fadeAlpha
    );
  };

  for (const edgeId of netEdgeIds) {
    const edge = board.edges[edgeId];
    const a = board.nodes[edge.a];
    const b = board.nodes[edge.b];

    if (edgeId === prop.hitEdgeId) {
      // Split hit edge outward in both directions from contact point
      drawPartialSegment(prop.cx, prop.cy, a.x, a.y, 0, prop.distA);
      drawPartialSegment(prop.cx, prop.cy, b.x, b.y, 0, prop.distB);
      continue;
    }

    const da = prop.nodeDistances.get(edge.a);
    const db = prop.nodeDistances.get(edge.b);
    if (da === undefined || db === undefined) continue;

    if (da <= db) {
      drawPartialSegment(a.x, a.y, b.x, b.y, da, edge.length);
    } else {
      drawPartialSegment(b.x, b.y, a.x, a.y, db, edge.length);
    }
  }

  // Illuminate reached via & pin pads on the connected net
  for (const nodeId of netNodeIds) {
    const d = prop.nodeDistances.get(nodeId);
    if (d === undefined || d > currentFront) continue;
    const node = board.nodes[nodeId];
    if (!node.isVia && !node.isPin) continue;

    if (node.isPin) {
      ctx.fillStyle = `rgba(201, 255, 117, ${0.85 * fadeAlpha})`;
      ctx.fillRect(node.x - 3.5, node.y - 3.5, 7, 7);
    } else {
      ctx.fillStyle = `rgba(201, 255, 117, ${0.92 * fadeAlpha})`;
      ctx.beginPath();
      ctx.arc(node.x, node.y, 4.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#067d72";
      ctx.beginPath();
      ctx.arc(node.x, node.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (showContactDot) {
    ctx.fillStyle = `rgba(232, 255, 251, ${0.9 * fadeAlpha})`;
    ctx.beginPath();
    ctx.arc(prop.cx, prop.cy, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(201, 255, 117, ${0.55 * fadeAlpha})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(prop.cx, prop.cy, 7, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export default function SparkShader() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 1;
    let height = 1;
    let dpr = 1;
    let board: CircuitBoard = buildCircuitBoard(600, 400);
    let staticBoardCanvas = renderStaticBoard(board, dpr);

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));

      const pxW = Math.max(1, Math.round(width * dpr));
      const pxH = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
      }

      board = buildCircuitBoard(width, height);
      staticBoardCanvas = renderStaticBoard(board, dpr);
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    // Delayed mouse tracking (halved delay: exp(-15 * dt))
    const target = { x: width * 0.72, y: height * 0.48 };
    const prevTarget = { x: target.x, y: target.y };
    const mouse = { x: target.x, y: target.y };
    let pointerActive = false;
    let pointerDown = false;
    let lastPointerTime = 0;
    let holdCharge = 0;
    let fadeAlpha = 0;
    let cursorGlowAlpha = 0;
    let lastProp: ActivePropagation | null = null;

    const updatePointer = (event: PointerEvent): boolean => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      const inside =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;
      if (inside) {
        target.x = event.clientX - rect.left;
        target.y = event.clientY - rect.top;
        pointerActive = true;
        lastPointerTime = performance.now();
      }
      return inside;
    };

    const handlePointerMove = (event: PointerEvent) => {
      const inside = updatePointer(event);
      if (!inside && pointerActive && !pointerDown) {
        pointerActive = false;
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (updatePointer(event)) {
        pointerDown = true;
      }
    };

    const handlePointerUp = () => {
      pointerDown = false;
    };

    const handlePointerLeave = () => {
      pointerActive = false;
      pointerDown = false;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    window.addEventListener("pointerup", handlePointerUp, { passive: true });
    window.addEventListener("pointercancel", handlePointerUp, { passive: true });
    document.addEventListener("mouseleave", handlePointerLeave);

    const drawFrame = (
      prop: ActivePropagation | null,
      currentFront: number,
      timeSec: number,
      alpha: number,
      showContactDot: boolean,
      glowAlpha: number,
      glowRadius: number
    ) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(staticBoardCanvas, 0, 0);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (glowAlpha > 0.01) {
        const cursorGlow = ctx.createRadialGradient(
          mouse.x,
          mouse.y,
          0,
          mouse.x,
          mouse.y,
          glowRadius
        );
        cursorGlow.addColorStop(0, `rgba(201, 255, 117, ${0.22 * glowAlpha})`);
        cursorGlow.addColorStop(0.45, `rgba(18, 224, 203, ${0.11 * glowAlpha})`);
        cursorGlow.addColorStop(1, "rgba(7, 159, 145, 0)");
        ctx.fillStyle = cursorGlow;
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, glowRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      if (prop && alpha > 0.01) {
        drawEnergizedNet(
          ctx,
          board,
          prop,
          currentFront,
          timeSec,
          alpha,
          showContactDot
        );
      }

      // Soft left-side readability guard behind hero headline & CTAs
      const guard = ctx.createLinearGradient(0, 0, width * 0.56, 0);
      guard.addColorStop(0, "rgba(5, 108, 99, 0.52)");
      guard.addColorStop(0.65, "rgba(6, 128, 117, 0.22)");
      guard.addColorStop(1, "rgba(7, 159, 145, 0)");
      ctx.fillStyle = guard;
      ctx.fillRect(0, 0, width * 0.56, height);
    };

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      let staticProp: ActivePropagation | null = null;
      if (board.showcaseEdgeId >= 0) {
        const edge = board.edges[board.showcaseEdgeId];
        const a = board.nodes[edge.a];
        const b = board.nodes[edge.b];
        staticProp = propagateConnectedNet(board, {
          edge,
          cx: (a.x + b.x) * 0.5,
          cy: (a.y + b.y) * 0.5,
          distA: edge.length * 0.5,
          distB: edge.length * 0.5,
        });
      }
      drawFrame(staticProp, 9999, 1.0, 0.65, false, 0, 120);
      return () => {
        resizeObserver.disconnect();
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerdown", handlePointerDown);
        window.removeEventListener("pointerup", handlePointerUp);
        window.removeEventListener("pointercancel", handlePointerUp);
        document.removeEventListener("mouseleave", handlePointerLeave);
      };
    }

    let rafId = 0;
    let prevTime = performance.now();
    const startTime = prevTime;

    const tick = (now: number) => {
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;
      const elapsedSec = (now - startTime) / 1000;

      const followEase = 1 - Math.exp(-15.0 * dt);
      mouse.x += (target.x - mouse.x) * followEase;
      mouse.y += (target.y - mouse.y) * followEase;

      const rawMove = Math.hypot(
        target.x - prevTarget.x,
        target.y - prevTarget.y
      );
      prevTarget.x = target.x;
      prevTarget.y = target.y;

      const idleMode = !pointerActive && now - lastPointerTime > 1600;
      let hit: ContactHit | null = null;

      if (pointerActive) {
        hit = findNearestTrace(board, mouse.x, mouse.y, 30);
      } else if (idleMode && board.showcaseEdgeId >= 0) {
        const edge = board.edges[board.showcaseEdgeId];
        const a = board.nodes[edge.a];
        const b = board.nodes[edge.b];
        hit = {
          edge,
          cx: (a.x + b.x) * 0.5,
          cy: (a.y + b.y) * 0.5,
          distA: edge.length * 0.5,
          distB: edge.length * 0.5,
        };
      }

      if (hit) {
        const nextProp = propagateConnectedNet(board, hit);
        if (lastProp && lastProp.netId !== nextProp.netId) {
          // Reset hold charge when moving onto a different disconnected net
          holdCharge = 0;
        }
        lastProp = nextProp;

        const holding =
          idleMode || (pointerActive && (pointerDown || rawMove < 3.0));
        if (holding) {
          const targetHold = idleMode ? 0.85 : pointerDown ? 1.35 : 1.0;
          const ramp = idleMode ? 0.55 : pointerDown ? 2.5 : 1.45;
          holdCharge = Math.min(targetHold, holdCharge + dt * ramp);
        } else {
          holdCharge *= Math.exp(-3.5 * dt);
        }

        const targetAlpha = idleMode ? 0.55 : 1.0;
        fadeAlpha += (targetAlpha - fadeAlpha) * (1 - Math.exp(-10 * dt));
      } else {
        holdCharge *= Math.exp(-3.5 * dt);
        fadeAlpha *= Math.exp(-7.5 * dt);
      }

      const targetGlowAlpha = pointerActive ? 1 : 0;
      cursorGlowAlpha +=
        (targetGlowAlpha - cursorGlowAlpha) * (1 - Math.exp(-8 * dt));

      const maxWire = lastProp ? Math.max(lastProp.maxWireDist, 140) : 140;
      const currentFront = 26 + holdCharge * maxWire;
      const glowRadius = 120 + holdCharge * 22;

      drawFrame(
        lastProp,
        currentFront,
        elapsedSec,
        fadeAlpha,
        Boolean(hit && pointerActive),
        cursorGlowAlpha,
        glowRadius
      );
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
      document.removeEventListener("mouseleave", handlePointerLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
