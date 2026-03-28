import java.util.*;

class JavaStrictFixture {
  static final class DoublyLinkedList<T> {
    void add(T value) {}
  }

  static final class CircularLinkedList<T> {
    void add(T value) {}
  }

  static final class UnionFind {
    void unite(int a, int b) {}
  }

  static final class BST<T extends Comparable<T>> {
    void insert(T value) {}
  }

  public static void main(String[] args) {
    int[] arr = {1, 2, 3};
    arr[2] = 30;

    Stack<Integer> stack = new Stack<>();
    stack.push(10);
    stack.push(20);
    stack.pop();

    Queue<Integer> queue = new LinkedList<>();
    queue.offer(1);
    queue.offer(2);
    queue.poll();

    Deque<Integer> dequeDs = new ArrayDeque<>();
    dequeDs.push(5);
    dequeDs.push(6);
    dequeDs.pop();

    LinkedList<Integer> linkedList = new LinkedList<>();
    linkedList.add(100);
    linkedList.add(200);

    DoublyLinkedList<Integer> doublyList = new DoublyLinkedList<>();
    doublyList.add(7);
    doublyList.add(8);

    CircularLinkedList<Integer> circularList = new CircularLinkedList<>();
    circularList.add(9);
    circularList.add(10);

    HashMap<String, Integer> mapData = new HashMap<>();
    mapData.put("x", 1);
    mapData.put("y", 2);

    HashSet<String> hashSet = new HashSet<>();
    hashSet.add("k1");
    hashSet.add("k2");

    BST<Integer> bst = new BST<>();
    bst.insert(8);
    bst.insert(4);
    bst.insert(10);
    bst.insert(2);
    bst.insert(6);
    bst.insert(9);

    List<List<int[]>> wgraph = new ArrayList<>();
    wgraph.get(0).add(new int[] {1, 5});
    wgraph.get(0).add(new int[] {2, 3});
    wgraph.get(1).add(new int[] {3, 2});
    wgraph.get(2).add(new int[] {3, 7});
    wgraph.get(1).add(new int[] {0, 9});

    List<List<int[]>> wgraphDense = new ArrayList<>();
    wgraphDense.get(0).add(new int[] {1, 12000});
    wgraphDense.get(1).add(new int[] {0, 7});
    wgraphDense.get(0).add(new int[] {2, 5300});
    wgraphDense.get(2).add(new int[] {4, 41000});
    wgraphDense.get(2).add(new int[] {5, 65});
    wgraphDense.get(5).add(new int[] {2, 72});
    wgraphDense.get(3).add(new int[] {1, 2500000});
    wgraphDense.get(3).add(new int[] {6, 87});
    wgraphDense.get(6).add(new int[] {0, 991});
    wgraphDense.get(4).add(new int[] {6, 44});
    wgraphDense.get(6).add(new int[] {4, 48});

    List<List<Integer>> graph = new ArrayList<>();
    graph.get(0).add(1);
    graph.get(0).add(2);
    graph.get(1).add(0);
    graph.get(1).add(3);
    graph.get(2).add(0);
    graph.get(2).add(4);
    graph.get(3).add(1);
    graph.get(3).add(5);
    graph.get(4).add(2);
    graph.get(5).add(3);

    List<List<Integer>> graphDense = new ArrayList<>();
    graphDense.get(0).add(1);
    graphDense.get(0).add(2);
    graphDense.get(0).add(4);
    graphDense.get(1).add(0);
    graphDense.get(1).add(3);
    graphDense.get(1).add(5);
    graphDense.get(2).add(0);
    graphDense.get(2).add(3);
    graphDense.get(2).add(6);
    graphDense.get(3).add(1);
    graphDense.get(3).add(2);
    graphDense.get(3).add(7);
    graphDense.get(4).add(0);
    graphDense.get(4).add(5);
    graphDense.get(5).add(1);
    graphDense.get(5).add(4);
    graphDense.get(5).add(6);
    graphDense.get(6).add(2);
    graphDense.get(6).add(5);
    graphDense.get(6).add(7);
    graphDense.get(7).add(3);
    graphDense.get(7).add(6);

    UnionFind uf = new UnionFind();
    uf.unite(1, 2);
    uf.unite(2, 3);
  }
}
