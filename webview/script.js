const vscode = acquireVsCodeApi();

/**
 * @typedef {{ key: string, value: string }} HashEntry
 * @typedef {{ kind: "linear", structureType: string, name: string, items: string[] }} LinearStructure
 * @typedef {{ kind: "hash-table", structureType: "hash-table", name: string, entries: HashEntry[] }} HashStructure
 * @typedef {{ kind: "map", structureType: "map", name: string, entries: HashEntry[] }} MapStructure
 * @typedef {{ kind: "tree", structureType: "binary-tree" | "binary-search-tree", name: string, levels: string[][] }} TreeStructure
 * @typedef {{ kind: "graph", structureType: "graph" | "weighted-graph", name: string, nodeCount: number, edges: Array<{ from: string, to: string, weight?: string }> }} GraphStructure
 * @typedef {{ kind: "disjoint-set", structureType: "disjoint-set", name: string, groups: string[][] }} DisjointSetStructure
 * @typedef {LinearStructure | HashStructure | MapStructure | TreeStructure | GraphStructure | DisjointSetStructure} StructureSnapshot
 * @typedef {{
 *   structures: StructureSnapshot[],
 *   sourceLanguage?: string,
 *   confidence?: "high" | "medium" | "low",
 *   notes?: string[],
 *   mode?: "dsl" | "code",
 *   generatedAt?: string
 * }} VisualizationPayload
 */

const outputGrid = document.getElementById("outputGrid");
const emptyState = document.getElementById("emptyState");
const refreshBtn = document.getElementById("refreshBtn");
const filterBtn = document.getElementById("filterBtn");
const filterCount = document.getElementById("filterCount");
const subtitleText = document.getElementById("subtitleText");
const filterDropdown = document.getElementById("filterDropdown");
const filterOptions = document.getElementById("filterOptions");
const selectAllFiltersBtn = document.getElementById("selectAllFilters");
const clearAllFiltersBtn = document.getElementById("clearAllFilters");

let currentStructures = [];
/** @type {Set<string>} */
let selectedStructureKeys = new Set();
/** @type {Set<string>} */
let collapsedStructureKeys = new Set();
let isFilterOpen = false;

refreshBtn.addEventListener("click", () => {
  vscode.postMessage({ type: "requestRefresh" });
});

filterBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  isFilterOpen = !isFilterOpen;
  syncFilterDropdownVisibility();
});

selectAllFiltersBtn.addEventListener("click", () => {
  selectedStructureKeys = new Set(currentStructures.map((item, index) => getStructureKey(item, index)));
  updateFilterCount();
  renderFilterOptions(currentStructures);
  renderGrid();
});

clearAllFiltersBtn.addEventListener("click", () => {
  selectedStructureKeys.clear();
  updateFilterCount();
  renderFilterOptions(currentStructures);
  renderGrid();
});

document.addEventListener("click", (event) => {
  if (!isFilterOpen) {
    return;
  }

  if (filterDropdown.contains(event.target) || filterBtn.contains(event.target)) {
    return;
  }

  isFilterOpen = false;
  syncFilterDropdownVisibility();
});

window.addEventListener("message", (event) => {
  const message = event.data;
  if (message?.type === "initData") {
    renderPayload(message.payload);
  }
});

vscode.postMessage({ type: "ready" });

/**
 * @param {VisualizationPayload} payload
 */
function renderPayload(payload) {
  const structures = Array.isArray(payload?.structures) ? payload.structures : [];
  currentStructures = structures;
  updateStructureCountText(currentStructures.length);

  // Collapse all structures by default on each fresh payload.
  collapsedStructureKeys = new Set(currentStructures.map((item, index) => getStructureKey(item, index)));

  syncSelectionState(currentStructures);
  renderFilterOptions(currentStructures);
  updateFilterCount();
  renderGrid();
}

function renderGrid() {
  const visibleStructures = currentStructures.filter((structure, index) => {
    const key = getStructureKey(structure, index);
    return selectedStructureKeys.has(key);
  });

  outputGrid.innerHTML = "";
  if (visibleStructures.length === 0) {
    emptyState.style.display = "block";
    return;
  }

  emptyState.style.display = "none";
  visibleStructures.forEach((structure, index) => {
    const originalIndex = currentStructures.indexOf(structure);
    const key = getStructureKey(structure, originalIndex === -1 ? index : originalIndex);
    outputGrid.appendChild(renderStructureCard(structure, key));
  });
}

/**
 * @param {StructureSnapshot} structure
 * @param {string} structureKey
 */
function renderStructureCard(structure, structureKey) {
  const card = document.createElement("details");
  card.className = "structureCard";
  card.open = !collapsedStructureKeys.has(structureKey);

  card.addEventListener("toggle", () => {
    if (card.open) {
      collapsedStructureKeys.delete(structureKey);
    } else {
      collapsedStructureKeys.add(structureKey);
    }
  });

  const summary = document.createElement("summary");
  summary.className = "structureSummary";

  const header = document.createElement("div");
  header.className = "structureHeader";

  const friendlyType = toFriendlyStructureName(structure.structureType);
  const displayName = getDisplayName(structure.name, structure.structureType, friendlyType);
  const heading = document.createElement("span");
  heading.className = "structureHeading";
  heading.textContent = displayName ? `${friendlyType} (${displayName})` : friendlyType;
  header.appendChild(heading);

  const chevron = document.createElement("span");
  chevron.className = "collapseChevron";
  chevron.textContent = "▾";

  summary.appendChild(header);
  summary.appendChild(chevron);
  card.appendChild(summary);

  const body = document.createElement("div");
  body.className = "structureBody";

  if (structure.kind === "linear") {
    body.appendChild(renderLinearStructure(structure));
    card.appendChild(body);
    return card;
  }

  if (structure.kind === "hash-table") {
    body.appendChild(renderMapLikeStructure(structure));
    card.appendChild(body);
    return card;
  }

  if (structure.kind === "map") {
    body.appendChild(renderMapLikeStructure(structure));
    card.appendChild(body);
    return card;
  }

  if (structure.kind === "tree") {
    body.appendChild(renderTreeStructure(structure));
    card.appendChild(body);
    return card;
  }

  if (structure.kind === "graph") {
    body.appendChild(renderGraphStructure(structure));
    card.appendChild(body);
    return card;
  }

  body.appendChild(renderDisjointSetStructure(structure));
  card.appendChild(body);
  return card;
}

/**
 * @param {LinearStructure} structure
 */
function renderLinearStructure(structure) {
  const track = document.createElement("div");
  track.className = "linearTrack";

  const isArray = structure.structureType === "array";
  const isLinkedList =
    structure.structureType === "linked-list" ||
    structure.structureType === "doubly-linked-list" ||
    structure.structureType === "circular-linked-list";

  if (isArray) {
    track.classList.add("arrayTrack");
  }

  if (structure.structureType === "stack") {
    track.classList.add("stackTrack");
  }

  if (structure.structureType === "queue" || structure.structureType === "deque") {
    track.classList.add("queueTrack");
  }

  if (structure.items.length === 0) {
    track.appendChild(createHint("Empty"));
    return track;
  }

  if (structure.structureType === "stack") {
    const topToBottom = [...structure.items].reverse();
    topToBottom.forEach((value, index) => {
      const box = createNodeBox(value);
      box.classList.add("stackNode");
      if (index === 0) {
        box.classList.add("stackTopNode");
      }
      track.appendChild(box);
    });
    return track;
  }

  const direction =
    structure.structureType === "queue" || structure.structureType === "deque" || isLinkedList
      ? "→"
      : "";

  structure.items.forEach((value, index) => {
    const node = createNodeBox(value);

    if (structure.structureType === "queue" || structure.structureType === "deque") {
      if (index === 0) {
        node.classList.add("queueFrontNode");
      }

      if (index === structure.items.length - 1) {
        node.classList.add("queueRearNode");
      }
    }

    track.appendChild(node);

    const shouldConnect = !isArray && index < structure.items.length - 1;
    if (shouldConnect) {
      const arrow = document.createElement("span");
      arrow.className = "arrow";
      arrow.textContent = direction;
      track.appendChild(arrow);
    }
  });

  if (structure.structureType === "circular-linked-list" && structure.items.length > 1) {
    const loopBack = document.createElement("span");
    loopBack.className = "arrow";
    loopBack.textContent = "↺";
    track.appendChild(loopBack);
  }

  return track;
}

/**
 * @param {HashStructure | MapStructure} structure
 */
function renderMapLikeStructure(structure) {
  const list = document.createElement("div");
  list.className = "mapList";

  if (structure.entries.length === 0) {
    list.appendChild(createHint("Empty"));
  } else {
    structure.entries.forEach((entry) => {
      const row = document.createElement("div");
      row.className = "mapRow";

      const key = document.createElement("span");
      key.className = "mapKey";
      key.textContent = entry.key;

      const sep = document.createElement("span");
      sep.className = "mapSep";
      sep.textContent = "→";

      const value = document.createElement("span");
      value.className = "mapValue";
      value.textContent = entry.value;

      row.appendChild(key);
      row.appendChild(sep);
      row.appendChild(value);
      list.appendChild(row);
    });
  }

  return list;
}

/**
 * @param {TreeStructure} structure
 */
function renderTreeStructure(structure) {
  const wrap = document.createElement("div");
  wrap.className = "treeWrap";

  if (!Array.isArray(structure.levels) || structure.levels.length === 0) {
    wrap.appendChild(createHint("Empty"));
    return wrap;
  }

  const levels = structure.levels.filter((level) => Array.isArray(level) && level.length > 0);
  if (levels.length === 0) {
    wrap.appendChild(createHint("Empty"));
    return wrap;
  }

  const nodeSize = 34;
  const minStep = 52;
  const verticalGap = 52;
  const topPadding = 8;
  const sidePadding = 18;
  const maxDepth = levels.length - 1;
  const maxSlots = Math.max(1, 2 ** maxDepth);
  const sceneWidth = sidePadding * 2 + maxSlots * minStep;
  const sceneHeight = topPadding * 2 + levels.length * nodeSize + Math.max(0, levels.length - 1) * verticalGap;

  const scene = document.createElement("div");
  scene.className = "treeScene";
  scene.style.width = `${sceneWidth}px`;
  scene.style.height = `${sceneHeight}px`;

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "treeSvg");
  svg.setAttribute("viewBox", `0 0 ${sceneWidth} ${sceneHeight}`);
  svg.setAttribute("preserveAspectRatio", "none");

  /** @type {Array<Array<{ x: number, y: number, value: string }>>} */
  const positioned = [];

  levels.forEach((level, depth) => {
    const row = [];
    const slotCount = Math.max(1, 2 ** depth);
    const slotWidth = (sceneWidth - sidePadding * 2) / slotCount;
    const slotIndices = getLevelSlotIndices(level.length, slotCount);
    const y = topPadding + depth * (nodeSize + verticalGap) + nodeSize / 2;

    level.forEach((value, index) => {
      const slot = slotIndices[index];
      const x = sidePadding + slotWidth * (slot + 0.5);
      row.push({ x, y, value });
    });

    positioned.push(row);
  });

  for (let depth = 0; depth < positioned.length - 1; depth++) {
    const current = positioned[depth];
    const next = positioned[depth + 1];

    current.forEach((parent, parentIndex) => {
      const leftChild = next[parentIndex * 2];
      const rightChild = next[parentIndex * 2 + 1];

      if (leftChild) {
        svg.appendChild(createTreeEdge(parent.x, parent.y + nodeSize / 2 - 3, leftChild.x, leftChild.y - nodeSize / 2 + 3));
      }

      if (rightChild) {
        svg.appendChild(createTreeEdge(parent.x, parent.y + nodeSize / 2 - 3, rightChild.x, rightChild.y - nodeSize / 2 + 3));
      }
    });
  }

  scene.appendChild(svg);

  positioned.forEach((row, depth) => {
    const isLeafLevel = depth === positioned.length - 1;
    row.forEach((node) => {
      const chip = document.createElement("div");
      chip.className = "treeNode";
      chip.style.left = `${node.x}px`;
      chip.style.top = `${node.y}px`;
      chip.textContent = node.value;

      if (depth === 0) {
        chip.classList.add("treeRootNode");
      }
      if (isLeafLevel) {
        chip.classList.add("treeLeafNode");
      }

      scene.appendChild(chip);
    });
  });

  wrap.appendChild(scene);
  return wrap;
}

function createTreeEdge(x1, y1, x2, y2) {
  const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
  line.setAttribute("class", "treeEdge");
  line.setAttribute("x1", String(x1));
  line.setAttribute("y1", String(y1));
  line.setAttribute("x2", String(x2));
  line.setAttribute("y2", String(y2));
  return line;
}

function getLevelSlotIndices(itemCount, slotCount) {
  if (itemCount <= 0) {
    return [];
  }

  // Keep sparse levels compact (e.g., [10, 11]) rather than stretching to full width.
  // This avoids placing sibling leaves at opposite extremes.
  const clamped = Math.min(itemCount, slotCount);
  return Array.from({ length: clamped }, (_, index) => index);
}

/**
 * @param {GraphStructure} structure
 */
function renderGraphStructure(structure) {
  const wrap = document.createElement("div");
  wrap.className = "graphWrap";

  if (!Array.isArray(structure.edges) || structure.edges.length === 0) {
    wrap.appendChild(createHint("Empty"));
    return wrap;
  }

  const nodeLabels = collectGraphNodes(structure);
  if (nodeLabels.length === 0) {
    wrap.appendChild(createHint("Empty"));
    return wrap;
  }

  const edges = buildRenderableGraphEdges(structure);
  const sceneSize = getGraphSceneSize(nodeLabels.length, edges.length);
  const scene = document.createElement("div");
  scene.className = "graphScene";
  scene.style.width = `${sceneSize.width}px`;
  scene.style.height = `${sceneSize.height}px`;

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "graphSvg");
  svg.setAttribute("viewBox", `0 0 ${sceneSize.width} ${sceneSize.height}`);
  svg.setAttribute("preserveAspectRatio", "none");
  scene.appendChild(svg);

  /** @type {Map<string, number>} */
  const nodeSizes = new Map(
    nodeLabels.map((label) => [label, getGraphNodeSize(label)])
  );

  const positions = computeGraphLayout(
    nodeLabels,
    edges,
    sceneSize.width,
    sceneSize.height,
    nodeSizes
  );

  const nodePoints = nodeLabels
    .map((label) => {
      const point = positions.get(label);
      if (!point) {
        return null;
      }

      return {
        x: point.x,
        y: point.y,
        radius: (nodeSizes.get(label) ?? 40) / 2,
      };
    })
    .filter((point) => Boolean(point));

  const placedWeightLabels = [];

  edges.forEach((edge, index) => {
    const from = positions.get(edge.from);
    const to = positions.get(edge.to);
    if (!from || !to) {
      return;
    }

    const fromRadius = (nodeSizes.get(edge.from) ?? 40) / 2;
    const toRadius = (nodeSizes.get(edge.to) ?? 40) / 2;
    const edgeGeometry = getGraphEdgeGeometry(from, to, fromRadius, toRadius, edge.curveOffset);

    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("class", edge.isReciprocal ? "graphLine graphLineReciprocal" : "graphLine");
    path.setAttribute("d", edgeGeometry.pathData);
    svg.appendChild(path);

    if (edge.weight) {
      const fullWeight = String(edge.weight);
      const compactWeight = abbreviateWeightText(fullWeight);
      const labelPosition = getWeightLabelPosition(
        edgeGeometry,
        index,
        placedWeightLabels,
        nodePoints,
        sceneSize
      );

      const background = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      const backgroundWidth = Math.max(16, compactWeight.length * 7 + 6);
      background.setAttribute("class", "graphWeightBackplate");
      background.setAttribute("x", String(labelPosition.x - backgroundWidth / 2));
      background.setAttribute("y", String(labelPosition.y - 7));
      background.setAttribute("width", String(backgroundWidth));
      background.setAttribute("height", "14");
      background.setAttribute("rx", "4");
      background.setAttribute("ry", "4");
      svg.appendChild(background);

      const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
      label.setAttribute("class", "graphWeightLabel");
      label.setAttribute("x", String(labelPosition.x));
      label.setAttribute("y", String(labelPosition.y));
      label.textContent = compactWeight;
      addSvgTitle(label, fullWeight);
      svg.appendChild(label);
    }
  });

  nodeLabels.forEach((label) => {
    const position = positions.get(label);
    if (!position) {
      return;
    }

    const node = document.createElement("div");
    node.className = "graphNode";
    node.style.setProperty("--graph-node-size", `${nodeSizes.get(label) ?? 40}px`);
    node.style.left = `${position.x}px`;
    node.style.top = `${position.y}px`;
    node.textContent = label;
    scene.appendChild(node);
  });

  const caption = document.createElement("p");
  caption.className = "graphCaption";
  caption.textContent =
    structure.structureType === "weighted-graph" ? "Weighted graph" : "Graph";

  wrap.appendChild(scene);
  wrap.appendChild(caption);

  return wrap;
}

function collectGraphNodes(structure) {
  const labels = new Set();

  structure.edges.forEach((edge) => {
    labels.add(String(edge.from));
    labels.add(String(edge.to));
  });

  const numeric = Array.from(labels).every((label) => Number.isFinite(Number(label)));
  if (numeric && Number.isFinite(structure.nodeCount) && structure.nodeCount > 0) {
    for (let index = 0; index < structure.nodeCount; index++) {
      labels.add(String(index));
    }
  }

  return Array.from(labels).sort(compareGraphLabel);
}

function buildRenderableGraphEdges(structure) {
  const uniqueDirected = [];
  const seenDirected = new Set();

  structure.edges.forEach((edge) => {
    const from = String(edge.from);
    const to = String(edge.to);
    const weight = edge.weight ? String(edge.weight) : undefined;
    const key = `${from}->${to}${weight ? `:${weight}` : ""}`;

    if (seenDirected.has(key)) {
      return;
    }

    seenDirected.add(key);
    uniqueDirected.push({ from, to, weight });
  });

  const pairGroups = new Map();

  uniqueDirected.forEach((edge) => {
    const left = compareGraphLabel(edge.from, edge.to) <= 0 ? edge.from : edge.to;
    const right = left === edge.from ? edge.to : edge.from;
    const pairKey = `${left}|${right}`;

    const existing = pairGroups.get(pairKey) ?? {
      left,
      right,
      forward: [],
      backward: [],
    };

    if (edge.from === left && edge.to === right) {
      existing.forward.push(edge);
    } else {
      existing.backward.push(edge);
    }

    pairGroups.set(pairKey, existing);
  });

  const groups = Array.from(pairGroups.values()).sort((left, right) => {
    const byLeft = compareGraphLabel(left.left, right.left);
    if (byLeft !== 0) {
      return byLeft;
    }

    return compareGraphLabel(left.right, right.right);
  });

  const rendered = [];

  groups.forEach((group) => {
    const forward = [...group.forward].sort(compareDirectedGraphEdge);
    const backward = [...group.backward].sort(compareDirectedGraphEdge);

    if (group.left === group.right) {
      const loopOffsets = buildCurveOffsets(forward.length + backward.length, 1);
      [...forward, ...backward].forEach((edge, index) => {
        rendered.push({
          from: edge.from,
          to: edge.to,
          weight: edge.weight,
          curveOffset: loopOffsets[index] + 26,
          isReciprocal: true,
        });
      });
      return;
    }

    if (
      forward.length === 1 &&
      backward.length === 1 &&
      (forward[0].weight ?? "") === (backward[0].weight ?? "")
    ) {
      rendered.push({
        from: group.left,
        to: group.right,
        weight: forward[0].weight,
        curveOffset: 0,
        isReciprocal: false,
      });
      return;
    }

    if (forward.length > 0 && backward.length > 0) {
      const forwardOffsets = buildCurveOffsets(forward.length, 1);
      const backwardOffsets = buildCurveOffsets(backward.length, -1);

      forward.forEach((edge, index) => {
        rendered.push({
          from: edge.from,
          to: edge.to,
          weight: edge.weight,
          curveOffset: forwardOffsets[index],
          isReciprocal: true,
        });
      });

      backward.forEach((edge, index) => {
        rendered.push({
          from: edge.from,
          to: edge.to,
          weight: edge.weight,
          curveOffset: backwardOffsets[index],
          isReciprocal: true,
        });
      });
      return;
    }

    const singleDirection = forward.length > 0 ? forward : backward;
    const offsets = buildCurveOffsets(singleDirection.length, 0);

    singleDirection.forEach((edge, index) => {
      rendered.push({
        from: edge.from,
        to: edge.to,
        weight: edge.weight,
        curveOffset: offsets[index],
        isReciprocal: false,
      });
    });
  });

  return rendered;
}

function getGraphSceneSize(nodeCount, edgeCount) {
  const normalizedNodes = Math.max(3, nodeCount);
  const normalizedEdges = Math.max(edgeCount, Math.max(0, normalizedNodes - 1));
  const width = Math.min(760, Math.max(320, 210 + normalizedNodes * 50 + normalizedEdges * 9));
  const height = Math.min(580, Math.max(260, 170 + normalizedNodes * 40 + normalizedEdges * 7));
  return { width, height };
}

function getGraphNodeSize(label) {
  const textLength = String(label).length;
  return clampNumber(36 + textLength * 4, 38, 60);
}

function computeGraphLayout(nodeLabels, edges, sceneWidth, sceneHeight, nodeSizes) {
  /** @type {Map<string, {x: number, y: number}>} */
  const positions = new Map();

  if (nodeLabels.length === 1) {
    positions.set(nodeLabels[0], {
      x: sceneWidth / 2,
      y: sceneHeight / 2 - 4,
    });
    return positions;
  }

  const maxRadius = Math.max(...nodeLabels.map((label) => (nodeSizes.get(label) ?? 40) / 2), 20);
  const margin = 18 + maxRadius;
  const minX = margin;
  const maxX = sceneWidth - margin;
  const minY = margin;
  const maxY = sceneHeight - margin;

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const initialRadius = Math.max(56, Math.min(maxX - minX, maxY - minY) / 2 - 14);

  nodeLabels.forEach((label, index) => {
    const angle = -Math.PI / 2 + (index / nodeLabels.length) * Math.PI * 2;
    positions.set(label, {
      x: centerX + Math.cos(angle) * initialRadius,
      y: centerY + Math.sin(angle) * initialRadius,
    });
  });

  const area = Math.max((maxX - minX) * (maxY - minY), 1);
  const idealLength = Math.sqrt(area / Math.max(1, nodeLabels.length));
  const iterations = Math.min(280, Math.max(150, nodeLabels.length * 18));
  const pairAttraction = new Set();
  let temperature = Math.max(10, Math.min(sceneWidth, sceneHeight) * 0.17);

  for (let round = 0; round < iterations; round++) {
    /** @type {Map<string, {x: number, y: number}>} */
    const displacements = new Map(nodeLabels.map((label) => [label, { x: 0, y: 0 }]));

    for (let leftIndex = 0; leftIndex < nodeLabels.length; leftIndex++) {
      const leftLabel = nodeLabels[leftIndex];
      const leftPos = positions.get(leftLabel);
      if (!leftPos) {
        continue;
      }

      for (let rightIndex = leftIndex + 1; rightIndex < nodeLabels.length; rightIndex++) {
        const rightLabel = nodeLabels[rightIndex];
        const rightPos = positions.get(rightLabel);
        if (!rightPos) {
          continue;
        }

        let dx = leftPos.x - rightPos.x;
        let dy = leftPos.y - rightPos.y;
        let distance = Math.hypot(dx, dy);

        if (distance < 0.001) {
          dx = 0.01;
          dy = 0.01;
          distance = 0.02;
        }

        const normalizedX = dx / distance;
        const normalizedY = dy / distance;
        const leftRadius = (nodeSizes.get(leftLabel) ?? 40) / 2;
        const rightRadius = (nodeSizes.get(rightLabel) ?? 40) / 2;
        const minDistance = leftRadius + rightRadius + 22;

        let repulsiveForce = (idealLength * idealLength) / distance;
        if (distance < minDistance) {
          repulsiveForce += (minDistance - distance) * 1.35;
        }

        const leftDisp = displacements.get(leftLabel);
        const rightDisp = displacements.get(rightLabel);

        if (leftDisp && rightDisp) {
          leftDisp.x += normalizedX * repulsiveForce;
          leftDisp.y += normalizedY * repulsiveForce;
          rightDisp.x -= normalizedX * repulsiveForce;
          rightDisp.y -= normalizedY * repulsiveForce;
        }
      }
    }

    pairAttraction.clear();
    edges.forEach((edge) => {
      const left = compareGraphLabel(edge.from, edge.to) <= 0 ? edge.from : edge.to;
      const right = left === edge.from ? edge.to : edge.from;
      const pairKey = `${left}|${right}`;

      if (pairAttraction.has(pairKey)) {
        return;
      }

      pairAttraction.add(pairKey);

      const fromPos = positions.get(edge.from);
      const toPos = positions.get(edge.to);
      if (!fromPos || !toPos) {
        return;
      }

      let dx = fromPos.x - toPos.x;
      let dy = fromPos.y - toPos.y;
      let distance = Math.hypot(dx, dy);

      if (distance < 0.001) {
        dx = 0.01;
        dy = 0.01;
        distance = 0.02;
      }

      const normalizedX = dx / distance;
      const normalizedY = dy / distance;
      const attractiveForce = ((distance * distance) / Math.max(idealLength, 1)) * 0.022;

      const fromDisp = displacements.get(edge.from);
      const toDisp = displacements.get(edge.to);

      if (fromDisp && toDisp) {
        fromDisp.x -= normalizedX * attractiveForce;
        fromDisp.y -= normalizedY * attractiveForce;
        toDisp.x += normalizedX * attractiveForce;
        toDisp.y += normalizedY * attractiveForce;
      }
    });

    nodeLabels.forEach((label) => {
      const position = positions.get(label);
      const displacement = displacements.get(label);
      if (!position || !displacement) {
        return;
      }

      const toCenterX = centerX - position.x;
      const toCenterY = centerY - position.y;

      displacement.x += toCenterX * 0.012;
      displacement.y += toCenterY * 0.012;

      const displacementLength = Math.hypot(displacement.x, displacement.y) || 1;
      const move = Math.min(displacementLength, temperature);

      position.x = clampNumber(
        position.x + (displacement.x / displacementLength) * move,
        minX,
        maxX
      );
      position.y = clampNumber(
        position.y + (displacement.y / displacementLength) * move,
        minY,
        maxY
      );
    });

    temperature = Math.max(0.5, temperature * 0.965);
  }

  for (let round = 0; round < 24; round++) {
    let moved = false;

    for (let leftIndex = 0; leftIndex < nodeLabels.length; leftIndex++) {
      const leftLabel = nodeLabels[leftIndex];
      const leftPos = positions.get(leftLabel);
      if (!leftPos) {
        continue;
      }

      for (let rightIndex = leftIndex + 1; rightIndex < nodeLabels.length; rightIndex++) {
        const rightLabel = nodeLabels[rightIndex];
        const rightPos = positions.get(rightLabel);
        if (!rightPos) {
          continue;
        }

        const leftRadius = (nodeSizes.get(leftLabel) ?? 40) / 2;
        const rightRadius = (nodeSizes.get(rightLabel) ?? 40) / 2;
        const minDistance = leftRadius + rightRadius + 12;

        let dx = rightPos.x - leftPos.x;
        let dy = rightPos.y - leftPos.y;
        let distance = Math.hypot(dx, dy);

        if (distance < 0.001) {
          dx = 0.01;
          dy = 0.01;
          distance = 0.02;
        }

        if (distance >= minDistance) {
          continue;
        }

        const overlap = (minDistance - distance) / 2;
        const normalX = dx / distance;
        const normalY = dy / distance;

        leftPos.x = clampNumber(leftPos.x - normalX * overlap, minX, maxX);
        leftPos.y = clampNumber(leftPos.y - normalY * overlap, minY, maxY);
        rightPos.x = clampNumber(rightPos.x + normalX * overlap, minX, maxX);
        rightPos.y = clampNumber(rightPos.y + normalY * overlap, minY, maxY);
        moved = true;
      }
    }

    if (!moved) {
      break;
    }
  }

  return positions;
}

function getGraphEdgeGeometry(from, to, fromRadius, toRadius, curveOffset) {
  const offset = Number.isFinite(curveOffset) ? curveOffset : 0;
  const direction = getUnitVector(to.x - from.x, to.y - from.y);
  const normal = { x: -direction.y, y: direction.x };

  const control =
    Math.abs(offset) > 0
      ? {
          x: (from.x + to.x) / 2 + normal.x * offset,
          y: (from.y + to.y) / 2 + normal.y * offset,
        }
      : null;

  const startVector = control
    ? getUnitVector(control.x - from.x, control.y - from.y)
    : direction;
  const endVector = control
    ? getUnitVector(to.x - control.x, to.y - control.y)
    : direction;

  const start = {
    x: from.x + startVector.x * (fromRadius + 2),
    y: from.y + startVector.y * (fromRadius + 2),
  };

  const end = {
    x: to.x - endVector.x * (toRadius + 2),
    y: to.y - endVector.y * (toRadius + 2),
  };

  let pathData = `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
  let anchor = {
    x: (start.x + end.x) / 2,
    y: (start.y + end.y) / 2,
  };
  let tangent = {
    x: end.x - start.x,
    y: end.y - start.y,
  };

  if (control) {
    pathData = `M ${start.x} ${start.y} Q ${control.x} ${control.y} ${end.x} ${end.y}`;
    anchor = getQuadraticPoint(start, control, end, 0.5);
    tangent = getQuadraticTangent(start, control, end, 0.5);
  }

  const tangentUnit = getUnitVector(tangent.x, tangent.y);

  return {
    pathData,
    anchor,
    normal: {
      x: -tangentUnit.y,
      y: tangentUnit.x,
    },
  };
}

function getWeightLabelPosition(edgeGeometry, edgeIndex, placedWeightLabels, nodePoints, sceneSize) {
  const candidateOffsets = [16, -16, 24, -24, 32, -32, 40, -40].map(
    (value, index) => value + (edgeIndex % 2 === 0 ? 0 : index < 2 ? 4 : 0)
  );

  const minX = 14;
  const maxX = sceneSize.width - 14;
  const minY = 12;
  const maxY = sceneSize.height - 12;

  let fallback = {
    x: clampNumber(edgeGeometry.anchor.x, minX, maxX),
    y: clampNumber(edgeGeometry.anchor.y, minY, maxY),
    score: Number.NEGATIVE_INFINITY,
  };

  for (const offset of candidateOffsets) {
    const candidateX = clampNumber(edgeGeometry.anchor.x + edgeGeometry.normal.x * offset, minX, maxX);
    const candidateY = clampNumber(edgeGeometry.anchor.y + edgeGeometry.normal.y * offset, minY, maxY);

    if (isWeightLabelClear(candidateX, candidateY, placedWeightLabels, nodePoints)) {
      placedWeightLabels.push({ x: candidateX, y: candidateY });
      return { x: candidateX, y: candidateY };
    }

    const score = scoreWeightLabelCandidate(candidateX, candidateY, placedWeightLabels, nodePoints);
    if (score > fallback.score) {
      fallback = {
        x: candidateX,
        y: candidateY,
        score,
      };
    }
  }

  placedWeightLabels.push({ x: fallback.x, y: fallback.y });
  return { x: fallback.x, y: fallback.y };
}

function isWeightLabelClear(labelX, labelY, placedWeightLabels, nodePoints) {
  const nodePadding = 12;
  const labelPadding = 18;

  for (const nodePoint of nodePoints) {
    if (distanceSq(labelX, labelY, nodePoint.x, nodePoint.y) < (nodePoint.radius + nodePadding) ** 2) {
      return false;
    }
  }

  for (const label of placedWeightLabels) {
    if (distanceSq(labelX, labelY, label.x, label.y) < labelPadding ** 2) {
      return false;
    }
  }

  return true;
}

function scoreWeightLabelCandidate(labelX, labelY, placedWeightLabels, nodePoints) {
  let nearestNodeDistance = Number.POSITIVE_INFINITY;
  let nearestLabelDistance = Number.POSITIVE_INFINITY;

  nodePoints.forEach((nodePoint) => {
    const value = distanceSq(labelX, labelY, nodePoint.x, nodePoint.y) - nodePoint.radius ** 2;
    nearestNodeDistance = Math.min(nearestNodeDistance, value);
  });

  placedWeightLabels.forEach((label) => {
    const value = distanceSq(labelX, labelY, label.x, label.y);
    nearestLabelDistance = Math.min(nearestLabelDistance, value);
  });

  return nearestNodeDistance * 0.7 + nearestLabelDistance * 0.3;
}

function abbreviateWeightText(weightText) {
  const token = String(weightText);
  if (token.length <= 4) {
    return token;
  }

  const numeric = Number(token);
  if (Number.isFinite(numeric)) {
    const absolute = Math.abs(numeric);
    if (absolute >= 1_000_000_000) {
      return `${trimDecimal(numeric / 1_000_000_000)}b`;
    }
    if (absolute >= 1_000_000) {
      return `${trimDecimal(numeric / 1_000_000)}m`;
    }
    if (absolute >= 1_000) {
      return `${trimDecimal(numeric / 1_000)}k`;
    }
  }

  return `${token.slice(0, 3)}~`;
}

function trimDecimal(value) {
  return Number(value.toFixed(1)).toString();
}

function addSvgTitle(node, titleText) {
  const title = document.createElementNS("http://www.w3.org/2000/svg", "title");
  title.textContent = titleText;
  node.appendChild(title);
}

function buildCurveOffsets(edgeCount, directionSign) {
  if (edgeCount <= 0) {
    return [];
  }

  if (directionSign === 0) {
    if (edgeCount === 1) {
      return [0];
    }

    const offsets = [];
    for (let index = 0; index < edgeCount; index++) {
      if (index === 0) {
        offsets.push(0);
        continue;
      }

      const step = 12 + Math.floor((index - 1) / 2) * 10;
      offsets.push(index % 2 === 1 ? step : -step);
    }
    return offsets;
  }

  return Array.from({ length: edgeCount }, (_, index) => directionSign * (18 + index * 12));
}

function compareDirectedGraphEdge(left, right) {
  const leftWeight = left.weight ?? "";
  const rightWeight = right.weight ?? "";
  return leftWeight.localeCompare(rightWeight);
}

function getUnitVector(dx, dy) {
  const length = Math.hypot(dx, dy);
  if (!Number.isFinite(length) || length < 0.0001) {
    return { x: 1, y: 0 };
  }

  return {
    x: dx / length,
    y: dy / length,
  };
}

function getQuadraticPoint(start, control, end, t) {
  const oneMinusT = 1 - t;
  return {
    x:
      oneMinusT * oneMinusT * start.x +
      2 * oneMinusT * t * control.x +
      t * t * end.x,
    y:
      oneMinusT * oneMinusT * start.y +
      2 * oneMinusT * t * control.y +
      t * t * end.y,
  };
}

function getQuadraticTangent(start, control, end, t) {
  return {
    x: 2 * (1 - t) * (control.x - start.x) + 2 * t * (end.x - control.x),
    y: 2 * (1 - t) * (control.y - start.y) + 2 * t * (end.y - control.y),
  };
}

function distanceSq(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return dx * dx + dy * dy;
}

function clampNumber(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function compareGraphLabel(left, right) {
  const leftNumber = Number(left);
  const rightNumber = Number(right);

  if (Number.isFinite(leftNumber) && Number.isFinite(rightNumber)) {
    return leftNumber - rightNumber;
  }

  return String(left).localeCompare(String(right));
}

/**
 * @param {DisjointSetStructure} structure
 */
function renderDisjointSetStructure(structure) {
  const container = document.createElement("div");
  container.className = "setGrid";

  if (structure.groups.length === 0) {
    container.appendChild(createHint("No groups"));
    return container;
  }

  structure.groups.forEach((group, index) => {
    const chip = document.createElement("span");
    chip.className = "setChip";
    chip.textContent = `Group ${index + 1}: { ${group.join(", ")} }`;
    container.appendChild(chip);
  });

  return container;
}

function createCell(text, type) {
  const cell = document.createElement(type);
  cell.textContent = text;
  return cell;
}

function createNodeBox(value) {
  const box = document.createElement("span");
  box.className = "nodeBox";
  box.textContent = value;
  return box;
}

function createHint(text) {
  const hint = document.createElement("p");
  hint.className = "hint";
  hint.textContent = text;
  return hint;
}

function toFriendlyStructureName(structureType) {
  const names = {
    array: "Array",
    stack: "Stack",
    queue: "Queue",
    deque: "Deque",
    "linked-list": "Linked List",
    "doubly-linked-list": "Doubly Linked List",
    "circular-linked-list": "Circular Linked List",
    "hash-table": "Hash Table",
    map: "Map",
    "binary-tree": "Binary Tree",
    "binary-search-tree": "Binary Search Tree",
    graph: "Graph",
    "weighted-graph": "Weighted Graph",
    "disjoint-set": "Disjoint Set",
  };

  return names[structureType] ?? "Data Structure";
}

function getDisplayName(rawName, structureType, friendlyType) {
  if (!rawName) {
    return "";
  }

  const normalizedRaw = String(rawName).trim().toLowerCase().replace(/[_\s]+/g, "-");
  const normalizedType = String(structureType).trim().toLowerCase().replace(/[_\s]+/g, "-");
  const normalizedFriendly = String(friendlyType).trim().toLowerCase().replace(/[_\s]+/g, "-");

  if (normalizedRaw === normalizedType || normalizedRaw === normalizedFriendly) {
    return "";
  }

  return rawName;
}

function getStructureKey(structure, index) {
  return `${structure.structureType}::${structure.name || "unnamed"}::${index}`;
}

function getStructureOptionLabel(structure) {
  const type = toFriendlyStructureName(structure.structureType);
  const displayName = getDisplayName(structure.name, structure.structureType, type);
  return displayName ? `${type} (${displayName})` : type;
}

function syncSelectionState(structures) {
  const validKeys = new Set(structures.map((structure, index) => getStructureKey(structure, index)));

  if (selectedStructureKeys.size === 0) {
    selectedStructureKeys = new Set(validKeys);
  } else {
    selectedStructureKeys = new Set(
      Array.from(selectedStructureKeys).filter((key) => validKeys.has(key))
    );

    if (selectedStructureKeys.size === 0 && structures.length > 0) {
      selectedStructureKeys = new Set(validKeys);
    }
  }

  collapsedStructureKeys = new Set(
    Array.from(collapsedStructureKeys).filter((key) => validKeys.has(key))
  );
}

function renderFilterOptions(structures) {
  filterOptions.innerHTML = "";

  structures.forEach((structure, index) => {
    const key = getStructureKey(structure, index);

    const row = document.createElement("label");
    row.className = "filterOption";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = selectedStructureKeys.has(key);
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) {
        selectedStructureKeys.add(key);
      } else {
        selectedStructureKeys.delete(key);
      }

      updateFilterCount();
      renderGrid();
    });

    const text = document.createElement("span");
    text.textContent = getStructureOptionLabel(structure);

    row.appendChild(checkbox);
    row.appendChild(text);
    filterOptions.appendChild(row);
  });
}

function updateFilterCount() {
  const total = currentStructures.length;
  const selected = selectedStructureKeys.size;

  if (total === 0 || selected === total) {
    filterCount.textContent = "All";
    return;
  }

  filterCount.textContent = `${selected}/${total}`;
}

function syncFilterDropdownVisibility() {
  filterDropdown.hidden = !isFilterOpen;
  filterBtn.setAttribute("aria-expanded", isFilterOpen ? "true" : "false");
}

function updateStructureCountText(count) {
  if (!subtitleText) {
    return;
  }

  subtitleText.textContent = `${count} Data Structures found`;
}
