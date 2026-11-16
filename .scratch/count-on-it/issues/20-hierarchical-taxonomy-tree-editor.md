# 20: Hierarchical Taxonomy Tree Editor

**What to build:** Visual Taxonomy Tree manager in Settings to create, rename, delete, and nest Taxonomy Nodes into multi-level paths (e.g. `Health > Exercise > Calisthenics`), and assign Event Types to taxonomy branches.

**Blocked by:** 17: Event Type Creator & Editor

**Status:** completed

- [x] Taxonomy manager screen in Settings rendering nodes in a nested tree view
- [x] Ability to create a root node or a child node under an existing parent (`parentId`)
- [x] Rename and delete taxonomy nodes (with confirmation if child nodes or linked event types exist)
- [x] Event Type editor dropdown dynamically reflects full hierarchical paths (e.g., "Health / Exercise / Calisthenics")
- [x] Unit tests for taxonomy tree building, cycles prevention, and deletion cascades
