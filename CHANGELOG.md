# Changelog

All notable changes to this project will be documented in this file.

## [1.0.3] - 2026-11-07

### Added
- Source-line links between visualized structures and the original code.
- Selection-based highlighting and navigation from visual items back to source.
- Automated parser and fixture tests.

### Improved
- Added safe analysis limits for large files, indexes, loops, trees, and graphs.
- Improved graph and tree rendering behavior for dense or oversized snapshots.

## [0.0.2] - 2026-03-31

### Changed
- Marketplace listing icon updated to `resources/icon.png`.
- Extension manifest metadata refreshed (description and keywords) to match current code support.
- Package version bumped to `0.0.2`.

## [0.0.1] - 2026-03-29

### Added
- VS Code side-panel DS visualizer webview.
- Pattern-based extraction for Python, Java, and C++ with DSL fallback.
- Rendering support for linear structures, hash table, map, binary tree, binary search tree, graph, weighted graph, and disjoint set.
- Compact card UI with default-collapsed behavior and structure filtering.

### Improved
- Graph rendering updated with deterministic force-directed layout.
- Reciprocal weighted edges render as separate curved edges when weights differ.
- Long edge weights are abbreviated visually with full value preserved in tooltip metadata.
