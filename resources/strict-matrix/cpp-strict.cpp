#include <deque>
#include <list>
#include <map>
#include <queue>
#include <stack>
#include <string>
#include <unordered_set>
#include <unordered_map>

template <typename T>
class DoublyLinkedList {
 public:
  void add(T value) {}
  void removeFirst() {}
};

template <typename T>
class CircularLinkedList {
 public:
  void add(T value) {}
  void removeFirst() {}
};

class UnionFind {
 public:
  void unite(int left, int right) {}
};

template <typename T>
class BST {
 public:
  void insert(T value) {}
};

int main() {
  // Array
  int arr[] = {1, 2, 3};
  arr[1] = 20;

  // Stack
  std::stack<int> stack;
  stack.push(10);
  stack.push(30);
  stack.pop();

  // Queue
  std::queue<int> queue;
  queue.push(1);
  queue.push(2);
  queue.pop();

  // Deque
  std::deque<int> dequeDs;
  dequeDs.push_back(4);
  dequeDs.push_front(3);
  dequeDs.pop_back();

  // Linked List
  std::list<int> linkedList;
  linkedList.push_back(100);
  linkedList.push_back(200);

  // Doubly Linked List (custom type)
  DoublyLinkedList<int> doublyList;
  doublyList.add(7);
  doublyList.add(8);

  // Circular Linked List (custom type)
  CircularLinkedList<int> circularList;
  circularList.add(9);
  circularList.add(10);

  // Map
  std::map<std::string, int> mapData;
  mapData.insert({"x", 1});
  mapData.insert({"y", 2});

  // Hash Table (set-style)
  std::unordered_set<std::string> hashSet;
  hashSet.insert("k1");
  hashSet.insert("k2");

  // Binary Search Tree
  BST<int> bst;
  bst.insert(8);
  bst.insert(4);
  bst.insert(10);
  bst.insert(2);
  bst.insert(6);
  bst.insert(9);

  // Weighted Graph
  std::vector<std::vector<std::pair<int, int>>> wgraph(4);
  wgraph[0].push_back({1, 5});
  wgraph[0].push_back({2, 3});
  wgraph[1].push_back({3, 2});
  wgraph[2].push_back({3, 7});
  wgraph[1].push_back({0, 9});

  std::vector<std::vector<std::pair<int, int>>> wgraphDense(7);
  wgraphDense[0].push_back({1, 12000});
  wgraphDense[1].push_back({0, 7});
  wgraphDense[0].push_back({2, 5300});
  wgraphDense[2].push_back({4, 41000});
  wgraphDense[2].push_back({5, 65});
  wgraphDense[5].push_back({2, 72});
  wgraphDense[3].push_back({1, 2500000});
  wgraphDense[3].push_back({6, 87});
  wgraphDense[6].push_back({0, 991});
  wgraphDense[4].push_back({6, 44});
  wgraphDense[6].push_back({4, 48});

  // Graph (Adjacency List)
  std::vector<std::vector<int>> graph(6);
  graph[0].push_back(1);
  graph[0].push_back(2);
  graph[1].push_back(0);
  graph[1].push_back(3);
  graph[2].push_back(0);
  graph[2].push_back(4);
  graph[3].push_back(1);
  graph[3].push_back(5);
  graph[4].push_back(2);
  graph[5].push_back(3);

  std::vector<std::vector<int>> graphDense(8);
  graphDense[0].push_back(1);
  graphDense[0].push_back(2);
  graphDense[0].push_back(4);
  graphDense[1].push_back(0);
  graphDense[1].push_back(3);
  graphDense[1].push_back(5);
  graphDense[2].push_back(0);
  graphDense[2].push_back(3);
  graphDense[2].push_back(6);
  graphDense[3].push_back(1);
  graphDense[3].push_back(2);
  graphDense[3].push_back(7);
  graphDense[4].push_back(0);
  graphDense[4].push_back(5);
  graphDense[5].push_back(1);
  graphDense[5].push_back(4);
  graphDense[5].push_back(6);
  graphDense[6].push_back(2);
  graphDense[6].push_back(5);
  graphDense[6].push_back(7);
  graphDense[7].push_back(3);
  graphDense[7].push_back(6);

  // Disjoint Set (Union-Find style)
  UnionFind uf;
  uf.unite(1, 2);
  uf.unite(2, 3);

  return 0;
}
