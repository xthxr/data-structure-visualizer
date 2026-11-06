const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { buildPayload } = require("../out/snapshots");

test("array writes do not also create maps", () => {
  const result = buildPayload("arr = [1, 2, 3]\narr[1] = 20", "python");
  assert.equal(result.structures.length, 1);
  assert.deepEqual(result.structures[0].items, ["1", "20", "3"]);
});

test("map and tree operations do not also create linear structures", () => {
  const result = buildPayload('data = {"a": 1}\ndata[0] = 2\nbst = BST()\nbst.insert(4)', "python");
  assert.deepEqual(result.structures.map((item) => item.kind).sort(), ["map", "tree"]);
});

test("tree snapshots preserve sparse parent and child positions", () => {
  const result = buildPayload("root = TreeNode(8)\nroot.right = TreeNode(10)\nroot.right.left = TreeNode(9)", "python");
  assert.deepEqual(result.structures[0].nodes.map(({ path, value }) => ({ path, value })), [{ path: "", value: "8" }, { path: "R", value: "10" }, { path: "RL", value: "9" }]);
  const bst = buildPayload("bst = BST()\nbst.insert(8)\nbst.insert(10)\nbst.insert(9)", "python");
  assert.deepEqual(bst.structures[0].nodes.map((node) => node.path), ["", "R", "RL"]);
});

test("quoted comment markers remain part of values", () => {
  const result = buildPayload('items = []\nitems.append("https://example/#fragment") # comment', "python");
  assert.deepEqual(result.structures[0].items, ["https://example/#fragment"]);
});

test("DSL parses operations and reports invalid input", () => {
  const result = buildPayload("@ds stack\npush 1\npush 2\npop\n@ds queue\nenqueue 3\nenqueue 4\ndequeue", "plaintext");
  assert.equal(result.mode, "dsl");
  assert.deepEqual(result.structures.map((s) => s.items), [["1"], ["4"]]);
  assert.match(buildPayload("@ds stack\npush nope", "plaintext").notes[0], /Line 2/);
});

test("large indexes, loops and files fail safely with an explanation", () => {
  assert.match(buildPayload("@ds array\nset 1000000000 1", "plaintext").notes[0], /limit/);
  assert.match(buildPayload("a = []\na[1000000000] = 1", "python").notes[0], /limit/);
  assert.match(buildPayload("for (int i = 0; i < 1000000000; i++) {\n a.push_back(i);\n}", "cpp").notes[0], /limit/);
  assert.match(buildPayload("x".repeat(1000001), "python").notes[0], /too large/);
});

test("DSADemo-style custom classes produce only the intended final structures", () => {
  const source = `
    static class TreeNode { int data; TreeNode left, right; TreeNode(int data) { this.data = data; } }
    static class Stack { int[] arr = new int[10]; int top = -1; }
    static class LinkedList { static class Node { int data; Node next; Node(int data) { this.data = data; } } }
    int[] arr1 = {12, 45, 23, 67, 89};
    int[] arr2 = {34, 56, 78, 11, 90, 22, 43, 65};
    int[] arr3 = {91, 14, 37, 52, 68, 29, 83};
    TreeNode root = new TreeNode(50);
    root.left = new TreeNode(30);
    root.right = new TreeNode(70);
    root.left.left = new TreeNode(20);
    root.left.right = new TreeNode(40);
    root.right.left = new TreeNode(60);
    root.right.right = new TreeNode(80);
    Stack stack = new Stack();
    stack.push(10);
    stack.push(20);
    stack.push(30);
    stack.push(40);
    stack.push(50);
    stack.pop();
    LinkedList list = new LinkedList();
    list.insert(100);
    list.insert(200);
    list.insert(300);
    list.insert(400);
    list.insert(500);
  `;
  const result = buildPayload(source, "java");
  assert.deepEqual(result.structures.map((item) => [item.structureType, item.name]), [
    ["array", "arr1"], ["array", "arr2"], ["array", "arr3"], ["stack", "stack"], ["linked-list", "list"], ["binary-tree", "root"],
  ]);
  const byName = new Map(result.structures.map((item) => [item.name, item]));
  assert.deepEqual(byName.get("stack").items, ["10", "20", "30", "40"]);
  assert.deepEqual(byName.get("list").items, ["100", "200", "300", "400", "500"]);
  assert.deepEqual(byName.get("root").nodes.map(({ path, value }) => ({ path, value })), [
    { path: "", value: "50" }, { path: "L", value: "30" }, { path: "R", value: "70" },
    { path: "LL", value: "20" }, { path: "LR", value: "40" }, { path: "RL", value: "60" }, { path: "RR", value: "80" },
  ]);
});

test("visible elements retain their originating source lines", () => {
  const source = [
    "int[] values = {4, 7};",
    "TreeNode root = new TreeNode(8);",
    "root.left = new TreeNode(3);",
    "Stack stack = new Stack();",
    "stack.push(10);",
    "stack.push(20);",
    "Map<String, Integer> scores = new HashMap<>();",
    'scores.put("a", 1);',
  ].join("\n");
  const result = buildPayload(source, "java");
  const byName = new Map(result.structures.map((item) => [item.name, item]));
  assert.deepEqual(byName.get("values").itemSourceLines, [1, 1]);
  assert.deepEqual(byName.get("stack").itemSourceLines, [5, 6]);
  assert.deepEqual(byName.get("root").nodes.map((node) => node.sourceLine), [2, 3]);
  assert.equal(byName.get("scores").entries[0].sourceLine, 8);
});

for (const [filename, language] of [["python-strict.py", "python"], ["java-strict.java", "java"], ["cpp-strict.cpp", "cpp"]]) {
  test(`${language} fixture detects representative structures`, () => {
    const source = fs.readFileSync(path.join(__dirname, "../resources/strict-matrix", filename), "utf8");
    const result = buildPayload(source, language);
    const types = new Set(result.structures.map((s) => s.structureType));
    for (const type of ["array", "stack", "queue", "map", "binary-search-tree", "graph", "weighted-graph", "disjoint-set"]) {
      assert.ok(types.has(type), `${filename}: missing ${type}`);
    }
  });
}
