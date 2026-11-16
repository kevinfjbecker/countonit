import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import TaxonomyTreeItem from '../TaxonomyTreeItem.vue'
import type { TaxonomyTreeNode } from '@/utils/taxonomy'
import type { EventType } from '@/types/domain'

describe('TaxonomyTreeItem.vue', () => {
  const sampleTreeNode: TaxonomyTreeNode = {
    id: 'node-root-1',
    name: 'Health',
    parentId: null,
    color: 'emerald',
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    depth: 0,
    children: [
      {
        id: 'node-child-1',
        name: 'Exercise',
        parentId: 'node-root-1',
        color: null,
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
        depth: 1,
        children: []
      }
    ]
  }

  const sampleEventTypes: EventType[] = [
    {
      id: 'et-pushups',
      name: 'Push-ups',
      icon: 'Dumbbell',
      colorBadge: 'emerald',
      basePoints: 10,
      defaultUnit: 'reps',
      defaultIncrement: 10,
      taxonomyNodeId: 'node-root-1',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01'
    }
  ]

  it('renders node name, badge, and linked event types badge', () => {
    const wrapper = mount(TaxonomyTreeItem, {
      props: {
        node: sampleTreeNode,
        eventTypes: sampleEventTypes
      }
    })

    expect(wrapper.text()).toContain('Health')
    expect(wrapper.text()).toContain('1 event')
  })

  it('emits add-child when plus button is clicked', async () => {
    const wrapper = mount(TaxonomyTreeItem, {
      props: {
        node: sampleTreeNode,
        eventTypes: []
      }
    })

    const addChildBtn = wrapper.find('[data-testid="add-child-node-btn-node-root-1"]')
    await addChildBtn.trigger('click')

    expect(wrapper.emitted('add-child')).toHaveLength(1)
    expect(wrapper.emitted('add-child')![0][0]).toEqual(sampleTreeNode)
  })

  it('emits edit when edit button is clicked', async () => {
    const wrapper = mount(TaxonomyTreeItem, {
      props: {
        node: sampleTreeNode,
        eventTypes: []
      }
    })

    const editBtn = wrapper.find('[data-testid="edit-node-btn-node-root-1"]')
    await editBtn.trigger('click')

    expect(wrapper.emitted('edit')).toHaveLength(1)
    expect(wrapper.emitted('edit')![0][0]).toEqual(sampleTreeNode)
  })

  it('emits delete when delete button is clicked', async () => {
    const wrapper = mount(TaxonomyTreeItem, {
      props: {
        node: sampleTreeNode,
        eventTypes: []
      }
    })

    const deleteBtn = wrapper.find('[data-testid="delete-node-btn-node-root-1"]')
    await deleteBtn.trigger('click')

    expect(wrapper.emitted('delete')).toHaveLength(1)
    expect(wrapper.emitted('delete')![0][0]).toEqual(sampleTreeNode)
  })

  it('renders nested children recursively with depth indentation', () => {
    const wrapper = mount(TaxonomyTreeItem, {
      props: {
        node: sampleTreeNode,
        eventTypes: []
      }
    })

    expect(wrapper.text()).toContain('Exercise')
    expect(wrapper.find('[data-testid="taxonomy-tree-item-node-child-1"]').exists()).toBe(true)
  })
})
