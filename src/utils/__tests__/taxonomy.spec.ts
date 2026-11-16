import { describe, it, expect } from 'vitest'
import {
  buildTaxonomyTree,
  getTaxonomyPathString,
  getTaxonomyPathOptions,
  getDescendantNodeIds
} from '../taxonomy'
import type { TaxonomyNode } from '@/types/domain'

describe('taxonomy utils', () => {
  const sampleNodes: TaxonomyNode[] = [
    {
      id: 'node-root-health',
      name: 'Health',
      parentId: null,
      color: 'emerald',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01'
    },
    {
      id: 'node-child-exercise',
      name: 'Exercise',
      parentId: 'node-root-health',
      color: null,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01'
    },
    {
      id: 'node-grandchild-calisthenics',
      name: 'Calisthenics',
      parentId: 'node-child-exercise',
      color: null,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01'
    },
    {
      id: 'node-child-nutrition',
      name: 'Nutrition',
      parentId: 'node-root-health',
      color: null,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01'
    },
    {
      id: 'node-root-work',
      name: 'Work',
      parentId: null,
      color: 'sky',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01'
    }
  ]

  it('builds a hierarchical tree structure with children from flat nodes', () => {
    const tree = buildTaxonomyTree(sampleNodes)

    expect(tree).toHaveLength(2) // Health and Work roots
    const health = tree.find(t => t.id === 'node-root-health')
    expect(health).toBeDefined()
    expect(health?.children).toHaveLength(2) // Exercise and Nutrition

    const exercise = health?.children.find(c => c.id === 'node-child-exercise')
    expect(exercise?.children).toHaveLength(1)
    expect(exercise?.children[0].id).toBe('node-grandchild-calisthenics')
  })

  it('formats full hierarchical path with separator', () => {
    expect(getTaxonomyPathString(sampleNodes, 'node-grandchild-calisthenics')).toBe(
      'Health > Exercise > Calisthenics'
    )
    expect(
      getTaxonomyPathString(sampleNodes, 'node-grandchild-calisthenics', ' / ')
    ).toBe('Health / Exercise / Calisthenics')
  })

  it('returns empty string for missing or null node ID', () => {
    expect(getTaxonomyPathString(sampleNodes, null)).toBe('')
    expect(getTaxonomyPathString(sampleNodes, undefined)).toBe('')
    expect(getTaxonomyPathString(sampleNodes, 'non-existent')).toBe('')
  })

  it('provides sorted dropdown options formatted with hierarchical paths', () => {
    const options = getTaxonomyPathOptions(sampleNodes, ' / ')
    expect(options).toEqual([
      { id: 'node-root-health', label: 'Health' },
      { id: 'node-child-exercise', label: 'Health / Exercise' },
      { id: 'node-grandchild-calisthenics', label: 'Health / Exercise / Calisthenics' },
      { id: 'node-child-nutrition', label: 'Health / Nutrition' },
      { id: 'node-root-work', label: 'Work' }
    ])
  })

  it('finds all descendant node IDs for a given node', () => {
    const descendants = getDescendantNodeIds(sampleNodes, 'node-root-health')
    expect(descendants).toContain('node-child-exercise')
    expect(descendants).toContain('node-grandchild-calisthenics')
    expect(descendants).toContain('node-child-nutrition')
    expect(descendants).not.toContain('node-root-work')
    expect(descendants).not.toContain('node-root-health')
  })
})
