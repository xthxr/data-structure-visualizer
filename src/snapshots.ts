import type * as vscode from "vscode";
import { DslParseError, ParsedDsl, parseDsl } from "./parser";

export type ConfidenceLevel = "high" | "medium" | "low";

export type LinearStructureType =
  | "array"
  | "stack"
  | "queue"
  | "deque"
  | "linked-list"
  | "doubly-linked-list"
  | "circular-linked-list";

export type TreeStructureType = "binary-tree" | "binary-search-tree";
export type GraphStructureType = "graph" | "weighted-graph";

export type SnapshotKind = "linear" | "hash-table" | "map" | "tree" | "graph" | "disjoint-set";

export interface LinearSnapshot {
  kind: "linear";
  structureType: LinearStructureType;
  name: string;
  items: string[];
  itemSourceLines?: Array<number | undefined>;
}

export interface HashTableSnapshot {
  kind: "hash-table";
  structureType: "hash-table";
  name: string;
  entries: Array<{ key: string; value: string; sourceLine?: number }>;
}

export interface MapSnapshot {
  kind: "map";
  structureType: "map";
  name: string;
  entries: Array<{ key: string; value: string; sourceLine?: number }>;
}

export interface TreeSnapshot {
  kind: "tree";
  structureType: TreeStructureType;
  name: string;
  nodes: Array<{ path: string; value: string; sourceLine?: number }>;
}

export interface GraphSnapshot {
  kind: "graph";
  structureType: GraphStructureType;
  name: string;
  nodeCount: number;
  edges: Array<{ from: string; to: string; weight?: string; sourceLine?: number }>;
}

export interface DisjointSetSnapshot {
  kind: "disjoint-set";
  structureType: "disjoint-set";
  name: string;
  groups: string[][];
}

export type StructureSnapshot =
  | LinearSnapshot
  | HashTableSnapshot
  | MapSnapshot
  | TreeSnapshot
  | GraphSnapshot
  | DisjointSetSnapshot;

export interface VisualizationPayload {
  mode: "dsl" | "code";
  sourceLanguage: string;
  confidence: ConfidenceLevel;
  notes: string[];
  structures: StructureSnapshot[];
  generatedAt: string;
}

interface CodeExtractionResult {
  structures: StructureSnapshot[];
  confidence: ConfidenceLevel;
  notes: string[];
}

interface MutableLinearState {
  type: LinearStructureType;
  name: string;
  items: string[];
}

interface MutableHashState {
  name: string;
  entries: Map<string, string>;
}

interface MutableMapState {
  name: string;
  entries: Map<string, string>;
}

interface MutableTreeState {
  name: string;
  structureType: TreeStructureType;
  values: string[];
  levelValues: Map<number, string[]>;
  pathValues: Map<string, string>;
}

interface MutableGraphState {
  name: string;
  structureType: GraphStructureType;
  nodeCount: number;
  edges: Array<{ from: string; to: string; weight?: string }>;
  edgeKeys: Set<string>;
}

interface UnionPair {
  left: string;
  right: string;
}

interface MutableTreeNode {
  value: string;
  left: MutableTreeNode | null;
  right: MutableTreeNode | null;
}

const CODE_LANGUAGE_IDS = new Set(["python", "java", "cpp", "c"]);
const MAX_SOURCE_LENGTH = 1_000_000;
const MAX_ARRAY_INDEX = 10_000;
const MAX_EXPANDED_LINES = 20_000;
const LINKED_LIST_FAMILY = new Set<LinearStructureType>([
  "linked-list",
  "doubly-linked-list",
  "circular-linked-list",
]);

export function buildPayloadFromDocument(document: vscode.TextDocument): VisualizationPayload {
  return buildPayload(document.getText(), document.languageId);
}

export function buildPayload(source: string, languageId: string): VisualizationPayload {
  if (source.length > MAX_SOURCE_LENGTH) {
    return { mode: "code", sourceLanguage: languageId, confidence: "low", notes: ["File is too large to analyze (limit: 1,000,000 characters)."], structures: [], generatedAt: new Date().toISOString() };
  }
  const hasDslMarker = /^\s*@ds\s+/m.test(source);

  if (CODE_LANGUAGE_IDS.has(languageId)) {
    let codeResult: CodeExtractionResult;
    try {
      codeResult = extractFromCode(source, languageId);
    } catch (error) {
      return { mode: "code", sourceLanguage: languageId, confidence: "low", notes: [error instanceof Error ? error.message : "Unable to analyze this file."], structures: [], generatedAt: new Date().toISOString() };
    }
    if (codeResult.structures.length > 0) {
      return {
        mode: "code",
        sourceLanguage: languageId,
        confidence: codeResult.confidence,
        notes: codeResult.notes,
        structures: codeResult.structures,
        generatedAt: new Date().toISOString(),
      };
    }

    if (!hasDslMarker) {
      return {
        mode: "code",
        sourceLanguage: languageId,
        confidence: codeResult.confidence,
        notes: codeResult.notes,
        structures: [],
        generatedAt: new Date().toISOString(),
      };
    }
  }

  try {
    const parsed = parseDsl(source);
    return {
      mode: "dsl",
      sourceLanguage: languageId,
      confidence: "high",
      notes: ["Parsed from @ds DSL sections."],
      structures: buildDslSnapshots(parsed),
      generatedAt: new Date().toISOString(),
    };
  } catch (error) {
    const message =
      error instanceof DslParseError
        ? error.message
        : error instanceof Error ? error.message : "No supported structures were detected from code or DSL.";

    return {
      mode: "code",
      sourceLanguage: languageId,
      confidence: "low",
      notes: [message, "Best effort mode: add more explicit DS operations for better results."],
      structures: [],
      generatedAt: new Date().toISOString(),
    };
  }
}

function buildDslSnapshots(parsed: ParsedDsl): StructureSnapshot[] {
  const snapshots: StructureSnapshot[] = [];

  for (const block of parsed.blocks) {
    if (block.type === "stack") {
      const items: string[] = [];
      for (const op of block.operations) {
        if (op.cmd === "push") {
          items.push(String(op.value));
        } else if (op.cmd === "pop" && items.length > 0) {
          items.pop();
        }
      }

      snapshots.push({
        kind: "linear",
        structureType: "stack",
        name: "stack",
        items,
      });
      continue;
    }

    if (block.type === "queue") {
      const items: string[] = [];
      for (const op of block.operations) {
        if (op.cmd === "enqueue") {
          items.push(String(op.value));
        } else if (op.cmd === "dequeue" && items.length > 0) {
          items.shift();
        }
      }

      snapshots.push({
        kind: "linear",
        structureType: "queue",
        name: "queue",
        items,
      });
      continue;
    }

    const items: string[] = [];
    for (const op of block.operations) {
      if (op.cmd === "set") {
        if (op.index > MAX_ARRAY_INDEX) {
          throw new Error(`Array index exceeds the supported limit of ${MAX_ARRAY_INDEX}.`);
        }
        while (items.length <= op.index) {
          items.push("-");
        }
        items[op.index] = String(op.value);
      }
    }

    snapshots.push({
      kind: "linear",
      structureType: "array",
      name: "array",
      items,
    });
  }

  return snapshots;
}

function extractFromCode(source: string, languageId: string): CodeExtractionResult {
  const sourceLines = source.split(/\r?\n/);
  const lines = expandSimpleForLoops(sourceLines);
  const linear = new Map<string, MutableLinearState>();
  const hash = new Map<string, MutableHashState>();
  const maps = new Map<string, MutableMapState>();
  const trees = new Map<string, MutableTreeState>();
  const graphs = new Map<string, MutableGraphState>();
  const unionPairs: UnionPair[] = [];
  const notes: string[] = [];

  for (const rawLine of lines) {
    const line = cleanLine(rawLine);
    if (!line) {
      continue;
    }

    detectArrayDeclarations(line, linear);
    detectContainerDeclarations(line, linear, hash, maps, trees);
    detectMapSetLiterals(line, hash, maps);
    detectTreeNodeDeclarations(line, trees);
    detectManualBinaryTreeAssignments(line, trees);
    detectGraphDeclarations(line, graphs);

    applyArraySetOperation(line, linear, maps);
    applyLinearMethodOperation(line, linear, hash, maps, trees);
    applyMapOperations(line, hash, maps, linear, trees);
    applyTreeOperations(line, trees);
    applyGraphOperations(line, graphs);

    const unionPair = detectUnion(line);
    if (unionPair) {
      unionPairs.push(unionPair);
    }
  }

  const structures: StructureSnapshot[] = [];

  for (const item of linear.values()) {
    if (item.items.length === 0) {
      continue;
    }

    structures.push({
      kind: "linear",
      structureType: item.type,
      name: item.name,
      items: item.items,
    });
  }

  for (const table of hash.values()) {
    if (table.entries.size === 0) {
      continue;
    }

    structures.push({
      kind: "hash-table",
      structureType: "hash-table",
      name: table.name,
      entries: Array.from(table.entries.entries()).map(([key, value]) => ({ key, value })),
    });
  }

  for (const mapState of maps.values()) {
    if (mapState.entries.size === 0) {
      continue;
    }

    structures.push({
      kind: "map",
      structureType: "map",
      name: mapState.name,
      entries: Array.from(mapState.entries.entries()).map(([key, value]) => ({ key, value })),
    });
  }

  for (const treeState of trees.values()) {
    if (treeState.values.length > 2_000) {
      throw new Error("Tree has too many insertions to analyze (limit: 2,000).");
    }
    const nodes =
      treeState.structureType === "binary-search-tree"
        ? buildBstNodes(treeState.values)
        : Array.from(treeState.pathValues, ([path, value]) => ({ path, value }));

    if (nodes.length === 0) {
      continue;
    }

    structures.push({
      kind: "tree",
      structureType: treeState.structureType,
      name: treeState.name,
      nodes,
    });
  }

  for (const graphState of graphs.values()) {
    if (graphState.edges.length === 0) {
      continue;
    }

    const edges = [...graphState.edges].sort(compareGraphEdges);
    structures.push({
      kind: "graph",
      structureType: graphState.structureType,
      name: graphState.name,
      nodeCount: graphState.nodeCount,
      edges,
    });
  }

  if (unionPairs.length > 0) {
    structures.push({
      kind: "disjoint-set",
      structureType: "disjoint-set",
      name: "disjoint-set",
      groups: buildDisjointSetGroups(unionPairs),
    });
  }

  if (structures.length === 0) {
    notes.push(`No supported ${languageId} data structures were inferred from code patterns.`);
  } else {
    notes.push(`Parsed ${structures.length} structure snapshot(s) using ${languageId} pattern adapters.`);
    notes.push("Best effort parser: complex control flow may produce partial results.");
  }

  addSourceLinks(structures, sourceLines);

  return {
    structures,
    confidence: structures.length > 0 ? "medium" : "low",
    notes,
  };
}

function addSourceLinks(structures: StructureSnapshot[], sourceLines: string[]): void {
  const findLast = (matches: (line: string) => boolean): number | undefined => {
    for (let index = sourceLines.length - 1; index >= 0; index--) {
      if (matches(cleanLine(sourceLines[index]))) {
        return index + 1;
      }
    }
    return undefined;
  };

  for (const structure of structures) {
    if (structure.kind === "linear") {
      structure.itemSourceLines = structure.items.map((value, itemIndex) =>
        findLast((line) => {
          const name = escapeRegex(structure.name);
          const sourceValue = escapeRegex(value);
          const isMethodCall = new RegExp(`^${name}\\.\\w+\\([^)]*${sourceValue}`).test(line);
          const isArrayWrite = new RegExp(`^${name}\\s*\\[\\s*${itemIndex}\\s*\\]\\s*=\\s*${sourceValue}`).test(line);
          const isLiteralDeclaration = new RegExp(`(?:\\b${name}\\s*=\\s*\\[|\\[\\s*\\]\\s*${name}\\s*=\\s*\\{)`).test(line);
          return isMethodCall || isArrayWrite || isLiteralDeclaration;
        })
      );
      continue;
    }

    if (structure.kind === "hash-table" || structure.kind === "map") {
      structure.entries.forEach((entry) => {
        entry.sourceLine = findLast((line) =>
          line.includes(structure.name) && line.includes(entry.key) && line.includes(entry.value)
        );
      });
      continue;
    }

    if (structure.kind === "tree") {
      structure.nodes.forEach((node) => {
        const pathExpression = node.path
          .split("")
          .map((direction) => direction === "L" ? "left" : "right")
          .join(".");
        const target = pathExpression ? `${structure.name}.${pathExpression}` : structure.name;
        node.sourceLine = findLast((line) =>
          line.includes(target) && line.includes("TreeNode") && line.includes(node.value)
        );
      });
      continue;
    }

    if (structure.kind === "graph") {
      structure.edges.forEach((edge) => {
        edge.sourceLine = findLast((line) =>
          line.includes(structure.name) && line.includes(edge.from) && line.includes(edge.to) &&
          (edge.weight === undefined || line.includes(edge.weight))
        );
      });
    }
  }
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function cleanLine(line: string): string {
  let quote = "";
  let escaped = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) quote = "";
    } else if (char === '"' || char === "'") quote = char;
    else if (char === "#" || (char === "/" && line[i + 1] === "/")) return line.slice(0, i).trim();
  }
  return line.trim();
}

interface ParsedSimpleForLoop {
  variable: string;
  start: number;
  end: number;
  inclusive: boolean;
}

function expandSimpleForLoops(lines: string[]): string[] {
  const expanded: string[] = [];

  for (let index = 0; index < lines.length; index++) {
    const loopHeader = parseSimpleForLoop(lines[index]);
    if (!loopHeader) {
      expanded.push(lines[index]);
      continue;
    }

    const blockEndIndex = findClosingBraceIndex(lines, index);
    if (blockEndIndex === -1 || blockEndIndex <= index) {
      expanded.push(lines[index]);
      continue;
    }

    const bodyLines = lines.slice(index + 1, blockEndIndex);
    const iterations = Math.max(0, loopHeader.end - loopHeader.start + (loopHeader.inclusive ? 1 : 0));
    if (!Number.isSafeInteger(loopHeader.start) || !Number.isSafeInteger(loopHeader.end) || iterations * bodyLines.length > MAX_EXPANDED_LINES || iterations > MAX_EXPANDED_LINES || expanded.length + iterations * bodyLines.length > MAX_EXPANDED_LINES) {
      throw new Error(`Loop expansion exceeds the supported limit of ${MAX_EXPANDED_LINES} lines.`);
    }
    const shouldContinue = (value: number): boolean =>
      loopHeader.inclusive ? value <= loopHeader.end : value < loopHeader.end;

    for (let value = loopHeader.start; shouldContinue(value); value++) {
      for (const bodyLine of bodyLines) {
        expanded.push(replaceLoopVariable(bodyLine, loopHeader.variable, String(value)));
      }
    }

    index = blockEndIndex;
  }

  return expanded;
}

function parseSimpleForLoop(line: string): ParsedSimpleForLoop | null {
  const match = line.match(
    /^\s*for\s*\(\s*(?:(?:int|long|short|size_t|std::size_t)\s+)?(\w+)\s*=\s*(-?\d+)\s*;\s*\1\s*(<|<=)\s*(-?\d+)\s*;\s*(?:\+\+\s*\1|\1\s*\+\+)\s*\)\s*\{\s*$/
  );
  if (!match) {
    return null;
  }

  return {
    variable: match[1],
    start: Number(match[2]),
    inclusive: match[3] === "<=",
    end: Number(match[4]),
  };
}

function findClosingBraceIndex(lines: string[], startIndex: number): number {
  let depth = 0;

  for (let index = startIndex; index < lines.length; index++) {
    const line = lines[index];
    depth += (line.match(/\{/g) ?? []).length;
    depth -= (line.match(/\}/g) ?? []).length;

    if (depth === 0) {
      return index;
    }
  }

  return -1;
}

function replaceLoopVariable(line: string, variable: string, value: string): string {
  const escapedName = variable.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const variableRegex = new RegExp(`\\b${escapedName}\\b`, "g");
  return line.replace(variableRegex, value);
}

function detectArrayDeclarations(line: string, linear: Map<string, MutableLinearState>): void {
  const pythonDequeMatch = line.match(/^(\w+)\s*=\s*(?:\w+\.)?deque\((.*)\)\s*;?$/);
  if (pythonDequeMatch) {
    const name = pythonDequeMatch[1];
    const rawBody = pythonDequeMatch[2].trim();
    let values: string[] = [];

    if (rawBody.startsWith("[") && rawBody.endsWith("]")) {
      values = splitCsv(rawBody.slice(1, -1));
    } else if (rawBody.length > 0) {
      values = splitCsv(rawBody);
    }

    linear.set(name, {
      name,
      type: inferLinearType(name, "deque"),
      items: values,
    });
    return;
  }

  const pythonListMatch = line.match(/^(\w+)\s*=\s*\[(.*)\]\s*;?$/);
  if (pythonListMatch) {
    if (/^\s*\[\s*\]\s+for\s+/.test(pythonListMatch[2])) return;
    const name = pythonListMatch[1];
    const values = splitCsv(pythonListMatch[2]);
    linear.set(name, {
      name,
      type: inferLinearType(name, "array"),
      items: values,
    });
    return;
  }

  const typedArrayMatch = line.match(/^(?:[\w:<>]+\s+)?(\w+)\s*\[\]\s*=\s*\{(.*)\}\s*;?$/);
  if (typedArrayMatch) {
    const name = typedArrayMatch[1];
    const values = splitCsv(typedArrayMatch[2]);
    linear.set(name, {
      name,
      type: "array",
      items: values,
    });
    return;
  }
  const javaArrayMatch = line.match(/^[\w<>]+\s*\[\s*\]\s+(\w+)\s*=\s*\{(.*)\}\s*;?$/);
  if (javaArrayMatch) {
    linear.set(javaArrayMatch[1], { name: javaArrayMatch[1], type: "array", items: splitCsv(javaArrayMatch[2]) });
    return;
  }

  // Remember allocated Java/C arrays even when their elements are not statically known.
  // This prevents writes such as `arr[++top] = value` from being misread as map entries.
  const allocatedArrayMatch = line.match(/^[\w<>]+\s*\[\s*\]\s+(\w+)\s*=\s*new\s+[\w<>]+\s*\[[^\]]+\]\s*;?$/);
  if (allocatedArrayMatch) {
    ensureLinear(allocatedArrayMatch[1], "array", linear);
  }
}

function detectContainerDeclarations(
  line: string,
  linear: Map<string, MutableLinearState>,
  hash: Map<string, MutableHashState>,
  maps: Map<string, MutableMapState>,
  trees: Map<string, MutableTreeState>
): void {
  const containerPatterns: Array<{
    regex: RegExp;
    type: LinearStructureType | "hash-table" | "map" | "tree";
  }> = [
    { regex: /\b(?:std::)?vector\s*<[^>]+>\s*(\w+)/, type: "array" },
    { regex: /\b(?:stack|Stack)\s*<[^>]+>\s*(\w+)/, type: "stack" },
    { regex: /\b(?:queue|Queue)\s*<[^>]+>\s*(\w+)/, type: "queue" },
    { regex: /\b(?:deque|Deque|ArrayDeque)\s*<[^>]+>\s*(\w+)/, type: "deque" },
    { regex: /\b(?:LinkedList|std::list|list)\s*<[^>]+>\s*(\w+)/, type: "linked-list" },
    { regex: /\b(?:DoublyLinkedList|DoublyList|DLL|doubly_linked_list)\s*<[^>]+>\s*(\w+)/, type: "doubly-linked-list" },
    { regex: /\b(?:CircularLinkedList|CircularList|CLL|circular_linked_list)\s*<[^>]+>\s*(\w+)/, type: "circular-linked-list" },
    { regex: /\b(?:unordered_map|map|HashMap)\s*<[^>]+>\s*(\w+)/, type: "map" },
    { regex: /\b(?:unordered_set|set|HashSet)\s*<[^>]+>\s*(\w+)/, type: "hash-table" },
    {
      regex:
        /\b(?:TreeMap|MapTree|BST|BinarySearchTree|TreeSet)(?:\s*<[^>]+>)?\s*(\w+)/,
      type: "tree",
    },
  ];

  for (const candidate of containerPatterns) {
    const match = line.match(candidate.regex);
    if (!match) {
      continue;
    }

    const name = match[1];
    if (candidate.type === "hash-table") {
      ensureHash(name, hash);
    } else if (candidate.type === "map") {
      ensureMap(name, maps);
    } else if (candidate.type === "tree") {
      ensureTree(name, trees, "binary-search-tree");
    } else {
      ensureLinear(name, candidate.type, linear);
    }
  }

  // Java educational examples often implement these structures as local, non-generic classes.
  // Treat only explicit `Type instance = new Type(...)` declarations as containers; this avoids
  // guessing from arbitrary method names later in the file.
  const javaCustomContainer = line.match(
    /^\s*(Stack|LinkedList|DoublyLinkedList|CircularLinkedList)\s+(\w+)\s*=\s*new\s+\1\s*\([^;]*\)\s*;?$/
  );
  if (javaCustomContainer) {
    const [, className, name] = javaCustomContainer;
    const type: LinearStructureType =
      className === "Stack"
        ? "stack"
        : className === "DoublyLinkedList"
          ? "doubly-linked-list"
          : className === "CircularLinkedList"
            ? "circular-linked-list"
            : "linked-list";
    ensureLinear(name, type, linear);
  }

  const pythonTreeDecl = line.match(/^(\w+)\s*=\s*(?:BST|BinarySearchTree|TreeNode)\s*\(/);
  if (pythonTreeDecl) {
    const name = pythonTreeDecl[1];
    ensureTree(name, trees, isBstName(name) ? "binary-search-tree" : "binary-tree");
  }

  const cppTreeDecl = line.match(/^\s*(?:\w+::)?(?:BST|BinarySearchTree|Tree)\s*<[^>]+>\s*(\w+)\s*;?$/);
  if (cppTreeDecl) {
    const name = cppTreeDecl[1];
    ensureTree(name, trees, isBstName(name) ? "binary-search-tree" : "binary-tree");
  }
}

function detectTreeNodeDeclarations(line: string, trees: Map<string, MutableTreeState>): void {
  const createdRoot = line.match(
    /^(?:\w+::)?(?:TreeNode|BinaryTreeNode)\s*\*\s*(\w+)\s*=\s*new\s+(?:\w+::)?(?:TreeNode|BinaryTreeNode)\((.+?)\)\s*;?$/
  );
  if (createdRoot) {
    const name = createdRoot[1];
    const value = normalizeToken(createdRoot[2]);
    const treeState = ensureTree(name, trees, isBstName(name) ? "binary-search-tree" : "binary-tree");
    if (treeState.structureType === "binary-tree") {
      addTreeLevelValue(treeState, 0, value);
    }
    return;
  }

  const createdRootTyped = line.match(
    /^(?:[\w<>]+\s+)+(\w+)\s*=\s*new\s+(?:\w+::)?(?:TreeNode|BinaryTreeNode)\((.+?)\)\s*;?$/
  );
  if (createdRootTyped) {
    const name = createdRootTyped[1];
    const value = normalizeToken(createdRootTyped[2]);
    const treeState = ensureTree(name, trees, isBstName(name) ? "binary-search-tree" : "binary-tree");
    if (treeState.structureType === "binary-tree") {
      addTreeLevelValue(treeState, 0, value);
    }
    return;
  }

  const createdRootPython = line.match(/^\s*(\w+)\s*=\s*(?:TreeNode|BinaryTreeNode)\((.+?)\)\s*;?$/);
  if (createdRootPython) {
    const name = createdRootPython[1];
    const value = normalizeToken(createdRootPython[2]);
    const treeState = ensureTree(name, trees, isBstName(name) ? "binary-search-tree" : "binary-tree");
    if (treeState.structureType === "binary-tree") {
      addTreeLevelValue(treeState, 0, value);
    }
    return;
  }

  const nullRoot = line.match(
    /^(?:\w+::)?(?:TreeNode|BinaryTreeNode)\s*\*\s*(\w+)\s*=\s*(?:NULL|nullptr|0)\s*;?$/
  );
  if (nullRoot) {
    const name = nullRoot[1];
    if (isTreeName(name)) {
      ensureTree(name, trees, isBstName(name) ? "binary-search-tree" : "binary-tree");
    }
    return;
  }

  const nullRootTyped = line.match(
    /^(?:[\w<>]+\s+)+(\w+)\s*=\s*(?:null|NULL|nullptr|0)\s*;?$/
  );
  if (!nullRootTyped) {
    return;
  }

  const name = nullRootTyped[1];
  if (isTreeName(name)) {
    ensureTree(name, trees, isBstName(name) ? "binary-search-tree" : "binary-tree");
  }
}

function detectManualBinaryTreeAssignments(line: string, trees: Map<string, MutableTreeState>): void {
  const match = line.match(
    /^(\w+)((?:(?:->|\.)\s*(?:left|right))+?)\s*=\s*(?:new\s+)?(?:\w+::)?(?:TreeNode|BinaryTreeNode)\((.+?)\)\s*;?$/
  );
  if (!match) {
    return;
  }

  const rootName = match[1];
  const path = match[2];
  const value = normalizeToken(match[3]);

  const depth = (path.match(/(?:->|\.)\s*(?:left|right)/g) ?? []).length;
  const treeState = ensureTree(rootName, trees, "binary-tree");
  if (treeState.structureType === "binary-tree") {
    addTreeLevelValue(treeState, depth, value);
    const nodePath = Array.from(path.matchAll(/(?:->|\.)\s*(left|right)/g), (part) => part[1] === "left" ? "L" : "R").join("");
    treeState.pathValues.set(nodePath, value);
  }
}

function detectGraphDeclarations(line: string, graphs: Map<string, MutableGraphState>): void {
  const pythonDecl = line.match(
    /^(\w+)\s*=\s*\[\s*\[\s*\]\s*for\s+\w+\s+in\s+range\(\s*([^)]+)\s*\)\s*\]\s*;?$/
  );
  if (pythonDecl) {
    ensureGraph(pythonDecl[1], graphs, "graph", parseGraphNodeCount(pythonDecl[2]));
    return;
  }

  const weightedDecl = line.match(
    /^\s*(?:std::)?vector\s*<\s*(?:std::)?vector\s*<\s*(?:std::)?pair\s*<\s*int\s*,\s*int\s*>\s*>\s*>\s*(\w+)\s*\(\s*(\d+)\s*\)\s*;?$/
  );
  if (weightedDecl) {
    ensureGraph(weightedDecl[1], graphs, "weighted-graph", Number(weightedDecl[2]));
    return;
  }

  const graphDecl = line.match(
    /^\s*(?:std::)?vector\s*<\s*(?:std::)?vector\s*<\s*int\s*>\s*>\s*(\w+)\s*\(\s*(\d+)\s*\)\s*;?$/
  );
  if (graphDecl) {
    ensureGraph(graphDecl[1], graphs, "graph", Number(graphDecl[2]));
    return;
  }

  const javaGraphDecl = line.match(
    /^(?:List|ArrayList|LinkedList)\s*<\s*List\s*<\s*Integer\s*>\s*>\s*(\w+)\s*=.*$/
  );
  if (javaGraphDecl) {
    ensureGraph(javaGraphDecl[1], graphs, "graph");
    return;
  }

  const javaWeightedDecl = line.match(
    /^(?:List|ArrayList|LinkedList)\s*<\s*List\s*<\s*(?:int\s*\[\s*\]|Pair\s*<.+?>)\s*>\s*>\s*(\w+)\s*=.*$/
  );
  if (javaWeightedDecl) {
    ensureGraph(javaWeightedDecl[1], graphs, "weighted-graph");
  }
}

function detectMapSetLiterals(
  line: string,
  hash: Map<string, MutableHashState>,
  maps: Map<string, MutableMapState>
): void {
  const pythonMapMatch = line.match(/^(\w+)\s*=\s*\{(.*)\}\s*;?$/);
  if (!pythonMapMatch) {
    return;
  }

  const name = pythonMapMatch[1];
  const literalBody = pythonMapMatch[2].trim();
  if (!literalBody) {
    return;
  }

  const table = ensureMap(name, maps);
  const entries = splitCsv(literalBody);

  for (const entry of entries) {
    const pair = entry.split(":");
    if (pair.length === 2) {
      table.entries.set(normalizeToken(pair[0]), normalizeToken(pair[1]));
    } else {
      const key = normalizeToken(entry);
      ensureHash(name, hash).entries.set(key, "present");
    }
  }
}

function applyArraySetOperation(line: string, linear: Map<string, MutableLinearState>, maps: Map<string, MutableMapState>): void {
  const arraySetMatch = line.match(/^(\w+)\s*\[\s*(\d+)\s*\]\s*=\s*(.+?)\s*;?$/);
  if (!arraySetMatch) {
    return;
  }

  const name = arraySetMatch[1];
  if (maps.has(name) || !linear.has(name)) return;
  const index = Number(arraySetMatch[2]);
  if (!Number.isSafeInteger(index) || index > MAX_ARRAY_INDEX) {
    throw new Error(`Array index exceeds the supported limit of ${MAX_ARRAY_INDEX}.`);
  }
  const value = normalizeToken(arraySetMatch[3]);

  const state = ensureLinear(name, inferLinearType(name, "array"), linear);
  while (state.items.length <= index) {
    state.items.push("-");
  }
  state.items[index] = value;
}

function applyLinearMethodOperation(line: string, linear: Map<string, MutableLinearState>, hash: Map<string, MutableHashState>, maps: Map<string, MutableMapState>, trees: Map<string, MutableTreeState>): void {
  const methodMatch = line.match(/^(\w+)\.(\w+)\((.*?)\)\s*;?$/);
  if (!methodMatch) {
    return;
  }

  const name = methodMatch[1];
  const method = methodMatch[2];
  if (hash.has(name) || maps.has(name) || trees.has(name)) return;
  if (!["push", "append", "add", "insert", "push_back", "offer", "enqueue", "appendleft", "push_front", "pop", "pop_back", "removeLast", "dequeue", "poll", "remove", "popleft", "pop_front", "removeFirst"].includes(method)) return;
  if (!linear.has(name)) return;
  const args = splitCsv(methodMatch[3]);

  const hint = inferTypeFromMethod(name, method);
  const state = ensureLinear(name, hint, linear);

  if (["push", "append", "add", "push_back", "offer", "enqueue"].includes(method) || (method === "insert" && LINKED_LIST_FAMILY.has(state.type))) {
    if (args.length > 0) {
      state.items.push(normalizeToken(args[0]));
    }
    return;
  }

  if (["appendleft", "push_front"].includes(method)) {
    if (args.length > 0) {
      state.items.unshift(normalizeToken(args[0]));
    }
    return;
  }

  if (["pop", "pop_back", "removeLast"].includes(method)) {
    // For queue-like structures and pop(0)-style calls, remove from front.
    if (state.type === "queue" || (method === "pop" && args[0] === "0")) {
      if (state.items.length > 0) {
        state.items.shift();
      }
      return;
    }

    if (state.items.length > 0) {
      state.items.pop();
    }
    return;
  }

  if (["dequeue", "poll", "remove", "popleft", "pop_front", "removeFirst"].includes(method)) {
    if (state.items.length > 0) {
      state.items.shift();
    }
  }
}

function applyMapOperations(
  line: string,
  hash: Map<string, MutableHashState>,
  maps: Map<string, MutableMapState>,
  linear: Map<string, MutableLinearState>,
  trees: Map<string, MutableTreeState>
): void {
  const bracketSet = line.match(/^(\w+)\s*\[\s*([^\]]+)\s*\]\s*=\s*(.+?)\s*;?$/);
  if (bracketSet) {
    if (linear.has(bracketSet[1])) return;
    const table = ensureMap(bracketSet[1], maps);
    table.entries.set(normalizeToken(bracketSet[2]), normalizeToken(bracketSet[3]));
    return;
  }

  const cppInsertPair = line.match(/^(\w+)\.insert\(\s*\{\s*([^,]+),\s*([^}]+)\s*\}\s*\)\s*;?$/);
  if (cppInsertPair) {
    const table = ensureMap(cppInsertPair[1], maps);
    table.entries.set(normalizeToken(cppInsertPair[2]), normalizeToken(cppInsertPair[3]));
    return;
  }

  const putMatch = line.match(/^(\w+)\.(?:put|insert|set)\((.+?)\)\s*;?$/);
  if (putMatch) {
    const name = putMatch[1];
    if (trees.has(name) || linear.has(name)) return;
    const args = splitCsv(putMatch[2]);
    if (args.length >= 2) {
      const table = ensureMap(name, maps);
      table.entries.set(normalizeToken(args[0]), normalizeToken(args[1]));
    } else if (args.length === 1) {
      if (hash.has(name) || /set/i.test(name)) {
        ensureHash(name, hash).entries.set(normalizeToken(args[0]), "present");
      } else {
        ensureMap(name, maps).entries.set(normalizeToken(args[0]), "present");
      }
    }
    return;
  }

  const addMatch = line.match(/^(\w+)\.(?:add)\((.+?)\)\s*;?$/);
  if (addMatch && (hash.has(addMatch[1]) || /set/i.test(addMatch[1]))) {
    const table = ensureHash(addMatch[1], hash);
    const args = splitCsv(addMatch[2]);
    if (args.length > 0) {
      table.entries.set(normalizeToken(args[0]), "present");
    }
  }
}

function applyTreeOperations(line: string, trees: Map<string, MutableTreeState>): void {
  const methodMatch = line.match(/^(\w+)(?:\.|->|::)(?:insert|add|addNode|putNode|append)\((.+?)\)\s*;?$/);
  if (methodMatch) {
    const name = methodMatch[1];
    const args = splitCsv(methodMatch[2]);
    if (args.length === 1 && (isTreeName(name) || trees.has(name))) {
      ensureTree(name, trees, "binary-search-tree").values.push(normalizeToken(args[0]));
    }
    return;
  }

  const assignedInsertCall = line.match(
    /^(\w+)\s*=\s*(?:\w+::)?(?:insertBST|insertNode|bstInsert)\(\s*\1\s*,\s*([^)]+)\)\s*;?$/
  );
  if (assignedInsertCall) {
    const rootName = assignedInsertCall[1];
    const value = normalizeToken(assignedInsertCall[2]);
    ensureTree(rootName, trees, "binary-search-tree").values.push(value);
    return;
  }

  const directInsertCall = line.match(
    /^(?:\w+::)?(?:insertBST|insertNode|bstInsert)\(\s*(\w+)\s*,\s*([^)]+)\)\s*;?$/
  );
  if (!directInsertCall) {
    return;
  }

  const rootName = directInsertCall[1];
  const value = normalizeToken(directInsertCall[2]);
  ensureTree(rootName, trees, "binary-search-tree").values.push(value);
}

function applyGraphOperations(line: string, graphs: Map<string, MutableGraphState>): void {
  const weightedHelperEdge = line.match(
    /^(?:\w+::)?(?:addWeightedEdge|add_weighted_edge|addEdge)\(\s*(\w+)\s*,\s*([^,]+)\s*,\s*([^,]+)\s*,\s*([^)]+)\)\s*;?$/
  );
  if (weightedHelperEdge) {
    const name = weightedHelperEdge[1];
    const from = normalizeToken(weightedHelperEdge[2]);
    const to = normalizeToken(weightedHelperEdge[3]);
    const weight = normalizeToken(weightedHelperEdge[4]);
    const state = ensureGraph(name, graphs, "weighted-graph");
    addGraphEdge(state, from, to, weight);
    return;
  }

  const helperEdge = line.match(
    /^(?:\w+::)?(?:addEdge|add_edge)\(\s*(\w+)\s*,\s*([^,]+)\s*,\s*([^)]+)\)\s*;?$/
  );
  if (helperEdge) {
    const name = helperEdge[1];
    const from = normalizeToken(helperEdge[2]);
    const to = normalizeToken(helperEdge[3]);
    const state = ensureGraph(name, graphs, "graph");
    addGraphEdge(state, from, to);
    return;
  }

  const weightedLiteral = line.match(
    /^(\w+)\s*\[\s*(\d+)\s*\]\s*\.push_back\(\s*\{\s*([^,}]+)\s*,\s*([^}]+)\s*\}\s*\)\s*;?$/
  );
  if (weightedLiteral) {
    const name = weightedLiteral[1];
    const from = normalizeToken(weightedLiteral[2]);
    const to = normalizeToken(weightedLiteral[3]);
    const weight = normalizeToken(weightedLiteral[4]);

    const state = ensureGraph(name, graphs, "weighted-graph");
    addGraphEdge(state, from, to, weight);
    return;
  }

  const weightedPair = line.match(
    /^(\w+)\s*\[\s*(\d+)\s*\]\s*\.push_back\(\s*(?:std::)?make_pair\(\s*([^,]+)\s*,\s*([^)]+)\)\s*\)\s*;?$/
  );
  if (weightedPair) {
    const name = weightedPair[1];
    const from = normalizeToken(weightedPair[2]);
    const to = normalizeToken(weightedPair[3]);
    const weight = normalizeToken(weightedPair[4]);

    const state = ensureGraph(name, graphs, "weighted-graph");
    addGraphEdge(state, from, to, weight);
    return;
  }

  const pythonWeightedEdge = line.match(
    /^(\w+)\s*\[\s*([^\]]+)\s*\]\s*\.append\(\s*\(\s*([^,()]+)\s*,\s*([^)]+)\s*\)\s*\)\s*;?$/
  );
  if (pythonWeightedEdge) {
    const name = pythonWeightedEdge[1];
    const from = normalizeToken(pythonWeightedEdge[2]);
    const to = normalizeToken(pythonWeightedEdge[3]);
    const weight = normalizeToken(pythonWeightedEdge[4]);
    const state = ensureGraph(name, graphs, "weighted-graph");
    addGraphEdge(state, from, to, weight);
    return;
  }

  const javaWeightedArrayEdge = line.match(
    /^(\w+)\.get\(\s*([^)]+)\s*\)\.add\(\s*new\s+int\s*\[\s*\]\s*\{\s*([^,}]+)\s*,\s*([^}]+)\s*\}\s*\)\s*;?$/
  );
  if (javaWeightedArrayEdge) {
    const name = javaWeightedArrayEdge[1];
    const from = normalizeToken(javaWeightedArrayEdge[2]);
    const to = normalizeToken(javaWeightedArrayEdge[3]);
    const weight = normalizeToken(javaWeightedArrayEdge[4]);
    const state = ensureGraph(name, graphs, "weighted-graph");
    addGraphEdge(state, from, to, weight);
    return;
  }

  const javaWeightedPairEdge = line.match(
    /^(\w+)\.get\(\s*([^)]+)\s*\)\.add\(\s*new\s+Pair(?:<[^>]*>)?\(\s*([^,]+)\s*,\s*([^)]+)\)\s*\)\s*;?$/
  );
  if (javaWeightedPairEdge) {
    const name = javaWeightedPairEdge[1];
    const from = normalizeToken(javaWeightedPairEdge[2]);
    const to = normalizeToken(javaWeightedPairEdge[3]);
    const weight = normalizeToken(javaWeightedPairEdge[4]);
    const state = ensureGraph(name, graphs, "weighted-graph");
    addGraphEdge(state, from, to, weight);
    return;
  }

  const javaSimpleEdge = line.match(
    /^(\w+)\.get\(\s*([^)]+)\s*\)\.add\(\s*([^)]+)\s*\)\s*;?$/
  );
  if (javaSimpleEdge) {
    const name = javaSimpleEdge[1];
    const from = normalizeToken(javaSimpleEdge[2]);
    const to = normalizeToken(javaSimpleEdge[3]);

    if (!to.includes("new") && !to.includes("{")) {
      const state = ensureGraph(name, graphs, "graph");
      addGraphEdge(state, from, to);
      return;
    }
  }

  const simpleEdge = line.match(
    /^(\w+)\s*\[\s*([^\]]+)\s*\]\s*\.(?:push_back|append)\(\s*([^)]+)\s*\)\s*;?$/
  );
  if (!simpleEdge) {
    return;
  }

  const candidateTo = normalizeToken(simpleEdge[3]);
  if (candidateTo.includes("{") || candidateTo.includes(",")) {
    return;
  }

  const name = simpleEdge[1];
  const from = normalizeToken(simpleEdge[2]);
  const to = candidateTo;

  const state = ensureGraph(name, graphs, "graph");
  addGraphEdge(state, from, to);
}

function detectUnion(line: string): UnionPair | null {
  const match = line.match(
    /(?:\w+(?:\.|->|::))?(?:union|unite|join|merge)\(([^,]+),\s*([^)]+)\)/i
  );
  if (!match) {
    return null;
  }

  return {
    left: normalizeToken(match[1]),
    right: normalizeToken(match[2]),
  };
}

function ensureLinear(
  name: string,
  type: LinearStructureType,
  linear: Map<string, MutableLinearState>
): MutableLinearState {
  const existing = linear.get(name);
  if (existing) {
    if (existing.type === "array" && type !== "array") {
      return existing;
    }
    existing.type = mergeLinearType(existing.type, type, name);
    return existing;
  }

  const created: MutableLinearState = {
    name,
    type,
    items: [],
  };
  linear.set(name, created);
  return created;
}

function ensureHash(name: string, hash: Map<string, MutableHashState>): MutableHashState {
  const existing = hash.get(name);
  if (existing) {
    return existing;
  }

  const created: MutableHashState = {
    name,
    entries: new Map<string, string>(),
  };
  hash.set(name, created);
  return created;
}

function ensureMap(name: string, maps: Map<string, MutableMapState>): MutableMapState {
  const existing = maps.get(name);
  if (existing) {
    return existing;
  }

  const created: MutableMapState = {
    name,
    entries: new Map<string, string>(),
  };
  maps.set(name, created);
  return created;
}

function ensureTree(
  name: string,
  trees: Map<string, MutableTreeState>,
  typeHint?: TreeStructureType
): MutableTreeState {
  const existing = trees.get(name);
  if (existing) {
    if (typeHint === "binary-search-tree") {
      existing.structureType = "binary-search-tree";
    }
    return existing;
  }

  const defaultType = typeHint ?? (isBstName(name) ? "binary-search-tree" : "binary-tree");

  const created: MutableTreeState = {
    name,
    structureType: defaultType,
    values: [],
    levelValues: new Map<number, string[]>(),
    pathValues: new Map<string, string>(),
  };
  trees.set(name, created);
  return created;
}

function ensureGraph(
  name: string,
  graphs: Map<string, MutableGraphState>,
  structureType: GraphStructureType,
  nodeCount?: number
): MutableGraphState {
  const existing = graphs.get(name);
  if (existing) {
    if (structureType === "weighted-graph") {
      existing.structureType = "weighted-graph";
    }
    if (typeof nodeCount === "number" && Number.isFinite(nodeCount)) {
      existing.nodeCount = Math.max(existing.nodeCount, nodeCount);
    }
    return existing;
  }

  const created: MutableGraphState = {
    name,
    structureType,
    nodeCount: typeof nodeCount === "number" && Number.isFinite(nodeCount) ? nodeCount : 0,
    edges: [],
    edgeKeys: new Set<string>(),
  };
  graphs.set(name, created);
  return created;
}

function addGraphEdge(state: MutableGraphState, from: string, to: string, weight?: string): void {
  const key = `${from}->${to}${weight ? `:${weight}` : ""}`;
  if (state.edgeKeys.has(key)) {
    return;
  }

  state.edgeKeys.add(key);
  state.edges.push({ from, to, weight });

  const fromNumber = Number(from);
  const toNumber = Number(to);
  if (Number.isFinite(fromNumber)) {
    state.nodeCount = Math.max(state.nodeCount, fromNumber + 1);
  }
  if (Number.isFinite(toNumber)) {
    state.nodeCount = Math.max(state.nodeCount, toNumber + 1);
  }
}

function parseGraphNodeCount(raw: string): number | undefined {
  const token = normalizeToken(raw);
  const value = Number(token);
  if (!Number.isFinite(value)) {
    return undefined;
  }

  if (value < 0) {
    return 0;
  }

  return Math.floor(value);
}

function inferTypeFromMethod(name: string, method: string): LinearStructureType {
  if (["enqueue", "dequeue", "poll", "offer"].includes(method)) {
    return "queue";
  }

  if (["appendleft", "push_front", "popleft", "pop_front"].includes(method)) {
    return "deque";
  }

  if (["push", "pop"].includes(method)) {
    return inferLinearType(name, "stack");
  }

  if (["push_back", "pop_back"].includes(method)) {
    return inferLinearType(name, "array");
  }

  if (["append", "add"].includes(method)) {
    return inferLinearType(name, "linked-list");
  }

  return inferLinearType(name, "array");
}

function inferLinearType(name: string, fallback: LinearStructureType): LinearStructureType {
  const lowered = name.toLowerCase();

  if (lowered.includes("stack")) {
    return "stack";
  }

  if (lowered.includes("queue")) {
    return "queue";
  }

  if (lowered.includes("deque")) {
    return "deque";
  }

  if (lowered.includes("dll") || lowered.includes("doubly") || lowered.includes("dlist")) {
    return "doubly-linked-list";
  }

  if (lowered.includes("cll") || lowered.includes("circular") || lowered.includes("clist")) {
    return "circular-linked-list";
  }

  if (lowered.includes("list") || lowered.includes("linked")) {
    return "linked-list";
  }

  return fallback;
}

function mergeLinearType(
  current: LinearStructureType,
  next: LinearStructureType,
  name: string
): LinearStructureType {
  if (current === next) {
    return current;
  }

  if (LINKED_LIST_FAMILY.has(current) && LINKED_LIST_FAMILY.has(next)) {
    const refined = inferLinearType(name, next);
    if (refined === "doubly-linked-list" || refined === "circular-linked-list") {
      return refined;
    }
    return current;
  }

  if (current === "array") {
    return inferLinearType(name, next);
  }

  return current;
}

function splitCsv(value: string): string[] {
  if (!value.trim()) {
    return [];
  }

  return value
    .split(",")
    .map((item) => normalizeToken(item))
    .filter((item) => item.length > 0);
}

function normalizeToken(raw: string): string {
  return raw.trim().replace(/^["']|["']$/g, "").replace(/;$/, "");
}

function isTreeName(name: string): boolean {
  const lowered = name.toLowerCase();
  return lowered.includes("tree") || lowered.includes("bst") || lowered.includes("root");
}

function isBstName(name: string): boolean {
  const lowered = name.toLowerCase();
  return lowered.includes("bst");
}

function addTreeLevelValue(state: MutableTreeState, depth: number, value: string): void {
  const level = state.levelValues.get(depth) ?? [];
  level.push(value);
  state.levelValues.set(depth, level);
  if (depth === 0) state.pathValues.set("", value);
}

function buildLevelsFromDepthMap(levelValues: Map<number, string[]>): string[][] {
  if (levelValues.size === 0) {
    return [];
  }

  const keys = Array.from(levelValues.keys()).sort((a, b) => a - b);
  return keys.map((key) => levelValues.get(key) ?? []).filter((level) => level.length > 0);
}

function buildBstLevels(values: string[]): string[][] {
  let root: MutableTreeNode | null = null;

  for (const value of values) {
    root = insertIntoBst(root, value);
  }

  if (!root) {
    return [];
  }

  const levels: string[][] = [];
  const queue: Array<{ node: MutableTreeNode; depth: number }> = [{ node: root, depth: 0 }];

  while (queue.length > 0) {
    const next = queue.shift();
    if (!next) {
      continue;
    }

    if (!levels[next.depth]) {
      levels[next.depth] = [];
    }
    levels[next.depth].push(next.node.value);

    if (next.node.left) {
      queue.push({ node: next.node.left, depth: next.depth + 1 });
    }
    if (next.node.right) {
      queue.push({ node: next.node.right, depth: next.depth + 1 });
    }
  }

  return levels;
}

function buildBstNodes(values: string[]): Array<{ path: string; value: string }> {
  // Build iteratively so sorted inputs cannot overflow the JavaScript call stack.
  let root: MutableTreeNode | null = null;
  for (const value of values) {
    if (!root) {
      root = { value, left: null, right: null };
      continue;
    }
    let current = root;
    while (true) {
      const side = compareTreeValues(value, current.value) < 0 ? "left" : "right";
      const next: MutableTreeNode | null = current[side];
      if (!next) {
        current[side] = { value, left: null, right: null };
        break;
      }
      current = next;
    }
  }
  if (!root) return [];
  const nodes: Array<{ path: string; value: string }> = [];
  const pending: Array<{ node: MutableTreeNode; path: string }> = [{ node: root, path: "" }];
  for (let i = 0; i < pending.length; i++) {
    const { node, path } = pending[i];
    nodes.push({ path, value: node.value });
    if (node.left) pending.push({ node: node.left, path: path + "L" });
    if (node.right) pending.push({ node: node.right, path: path + "R" });
  }
  return nodes;
}

function insertIntoBst(root: MutableTreeNode | null, value: string): MutableTreeNode {
  if (!root) {
    return {
      value,
      left: null,
      right: null,
    };
  }

  if (compareTreeValues(value, root.value) < 0) {
    root.left = insertIntoBst(root.left, value);
  } else {
    root.right = insertIntoBst(root.right, value);
  }

  return root;
}

function compareTreeValues(left: string, right: string): number {
  const leftNumber = Number(left);
  const rightNumber = Number(right);

  if (Number.isFinite(leftNumber) && Number.isFinite(rightNumber)) {
    return leftNumber - rightNumber;
  }

  return left.localeCompare(right);
}

function compareGraphToken(left: string, right: string): number {
  const leftNumber = Number(left);
  const rightNumber = Number(right);

  if (Number.isFinite(leftNumber) && Number.isFinite(rightNumber)) {
    return leftNumber - rightNumber;
  }

  return left.localeCompare(right);
}

function compareGraphEdges(
  left: { from: string; to: string; weight?: string },
  right: { from: string; to: string; weight?: string }
): number {
  const byFrom = compareGraphToken(left.from, right.from);
  if (byFrom !== 0) {
    return byFrom;
  }

  const byTo = compareGraphToken(left.to, right.to);
  if (byTo !== 0) {
    return byTo;
  }

  return (left.weight ?? "").localeCompare(right.weight ?? "");
}

function buildDisjointSetGroups(unions: UnionPair[]): string[][] {
  const parent = new Map<string, string>();

  const ensure = (node: string): void => {
    if (!parent.has(node)) {
      parent.set(node, node);
    }
  };

  const find = (node: string): string => {
    const ownParent = parent.get(node);
    if (!ownParent || ownParent === node) {
      return node;
    }

    const root = find(ownParent);
    parent.set(node, root);
    return root;
  };

  const join = (left: string, right: string): void => {
    ensure(left);
    ensure(right);

    const rootLeft = find(left);
    const rootRight = find(right);

    if (rootLeft !== rootRight) {
      parent.set(rootRight, rootLeft);
    }
  };

  for (const unionPair of unions) {
    join(unionPair.left, unionPair.right);
  }

  const groups = new Map<string, string[]>();
  for (const node of parent.keys()) {
    const root = find(node);
    const list = groups.get(root) ?? [];
    list.push(node);
    groups.set(root, list);
  }

  return Array.from(groups.values()).map((group) => group.sort((a, b) => a.localeCompare(b)));
}
