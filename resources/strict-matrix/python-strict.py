from collections import deque


class BST:
	def insert(self, value):
		return value

# Array
arr = [1, 2, 3]
arr[1] = 20

# Stack
stack = []
stack.append(10)
stack.append(30)
stack.pop()

# Queue
queue = []
queue.append(1)
queue.append(2)
queue.pop(0)

# Deque
deque_ds = deque([4, 5])
deque_ds.appendleft(3)
deque_ds.pop()

# Linked List (name-based inference)
linked_list = []
linked_list.append(100)
linked_list.append(200)

# Doubly Linked List (name-based inference)
doubly_list = []
doubly_list.append(7)
doubly_list.append(8)

# Circular Linked List (name-based inference)
circular_list = []
circular_list.append(9)
circular_list.append(10)

# Map
map_data = {"x": 1, "y": 2}
map_data["z"] = 3

# Hash Table (set-style)
hash_set = {"k1", "k2", "k3"}

# Binary Search Tree
bst = BST()
bst.insert(8)
bst.insert(4)
bst.insert(10)
bst.insert(2)
bst.insert(6)
bst.insert(9)

# Weighted Graph
wgraph = [[] for _ in range(4)]
wgraph[0].append((1, 5))
wgraph[0].append((2, 3))
wgraph[1].append((3, 2))
wgraph[2].append((3, 7))
wgraph[1].append((0, 9))

# Weighted Graph (dense + long weights)
wgraph_dense = [[] for _ in range(7)]
wgraph_dense[0].append((1, 12000))
wgraph_dense[1].append((0, 7))
wgraph_dense[0].append((2, 5300))
wgraph_dense[2].append((4, 41000))
wgraph_dense[2].append((5, 65))
wgraph_dense[5].append((2, 72))
wgraph_dense[3].append((1, 2500000))
wgraph_dense[3].append((6, 87))
wgraph_dense[6].append((0, 991))
wgraph_dense[4].append((6, 44))
wgraph_dense[6].append((4, 48))

# Graph (Adjacency List)
graph = [[] for _ in range(6)]
graph[0].append(1)
graph[0].append(2)
graph[1].append(0)
graph[1].append(3)
graph[2].append(0)
graph[2].append(4)
graph[3].append(1)
graph[3].append(5)
graph[4].append(2)
graph[5].append(3)

# Graph (dense)
graph_dense = [[] for _ in range(8)]
graph_dense[0].append(1)
graph_dense[0].append(2)
graph_dense[0].append(4)
graph_dense[1].append(0)
graph_dense[1].append(3)
graph_dense[1].append(5)
graph_dense[2].append(0)
graph_dense[2].append(3)
graph_dense[2].append(6)
graph_dense[3].append(1)
graph_dense[3].append(2)
graph_dense[3].append(7)
graph_dense[4].append(0)
graph_dense[4].append(5)
graph_dense[5].append(1)
graph_dense[5].append(4)
graph_dense[5].append(6)
graph_dense[6].append(2)
graph_dense[6].append(5)
graph_dense[6].append(7)
graph_dense[7].append(3)
graph_dense[7].append(6)

# Disjoint Set (Union-Find style)
uf = object()
uf.unite(1, 2)
uf.unite(2, 3)
