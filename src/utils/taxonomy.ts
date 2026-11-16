import type { TaxonomyNode } from '@/types/domain'

export interface TaxonomyTreeNode extends TaxonomyNode {
  children: TaxonomyTreeNode[]
  depth: number
}

export const DEFAULT_TAXONOMY_PATH_SEPARATOR = ' / '

export interface TaxonomyOption {
  id: string
  label: string
}

/**
 * Checks whether setting newParentId as the parent of nodeId would introduce a cycle.
 */
export function wouldCreateTaxonomyCycle(
  nodes: TaxonomyNode[],
  nodeId: string,
  newParentId?: string | null
): boolean {
  if (!newParentId) return false
  if (newParentId === nodeId) return true

  let checkId: string | null | undefined = newParentId
  const visited = new Set<string>()

  while (checkId && !visited.has(checkId)) {
    if (checkId === nodeId) {
      return true
    }
    visited.add(checkId)
    const ancestor = nodes.find(n => n.id === checkId)
    checkId = ancestor?.parentId
  }

  return false
}

/**
 * Builds a hierarchical tree structure of TaxonomyTreeNode objects from a flat list of TaxonomyNodes.
 * Handles missing parents gracefully and prevents infinite loops caused by unexpected cycles.
 */
export function buildTaxonomyTree(
  nodes: TaxonomyNode[],
  parentId: string | null = null,
  visited = new Set<string>(),
  depth = 0
): TaxonomyTreeNode[] {
  const result: TaxonomyTreeNode[] = []

  const matchingNodes = nodes.filter(node => (node.parentId ?? null) === parentId)

  for (const node of matchingNodes) {
    if (visited.has(node.id)) {
      continue
    }
    const nextVisited = new Set(visited)
    nextVisited.add(node.id)

    const children = buildTaxonomyTree(nodes, node.id, nextVisited, depth + 1)

    result.push({
      ...node,
      children,
      depth
    })
  }

  return result
}

/**
 * Returns the human-readable path string for a taxonomy node, e.g. "Health > Exercise > Calisthenics"
 */
export function getTaxonomyPathString(
  nodes: TaxonomyNode[],
  nodeId?: string | null,
  separator = ' > '
): string {
  if (!nodeId) return ''

  const segments: string[] = []
  let currentId: string | null | undefined = nodeId
  const visited = new Set<string>()

  while (currentId && !visited.has(currentId)) {
    visited.add(currentId)
    const node = nodes.find(n => n.id === currentId)
    if (!node) break
    segments.unshift(node.name)
    currentId = node.parentId
  }

  return segments.join(separator)
}

/**
 * Returns a list of all descendant IDs for a given taxonomy node ID.
 */
export function getDescendantNodeIds(
  nodes: TaxonomyNode[],
  nodeId: string,
  visited = new Set<string>()
): string[] {
  const directChildren = nodes.filter(n => n.parentId === nodeId)
  const descendants: string[] = []

  for (const child of directChildren) {
    if (visited.has(child.id)) continue
    descendants.push(child.id)
    visited.add(child.id)
    const subDescendants = getDescendantNodeIds(nodes, child.id, visited)
    descendants.push(...subDescendants)
  }

  return descendants
}

/**
 * Generates an ordered list of taxonomy dropdown options with full hierarchical paths.
 * Tree-walk order (root then descendants) gives an intuitive hierarchy in dropdowns.
 */
export function getTaxonomyPathOptions(
  nodes: TaxonomyNode[],
  separator = DEFAULT_TAXONOMY_PATH_SEPARATOR
): TaxonomyOption[] {
  const tree = buildTaxonomyTree(nodes)
  const options: TaxonomyOption[] = []

  function walk(treeNodes: TaxonomyTreeNode[]) {
    for (const treeNode of treeNodes) {
      options.push({
        id: treeNode.id,
        label: getTaxonomyPathString(nodes, treeNode.id, separator)
      })
      if (treeNode.children.length > 0) {
        walk(treeNode.children)
      }
    }
  }

  walk(tree)
  return options
}
