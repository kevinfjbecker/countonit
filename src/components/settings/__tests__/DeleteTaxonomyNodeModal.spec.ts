import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import DeleteTaxonomyNodeModal from '../DeleteTaxonomyNodeModal.vue'
import type { TaxonomyNode, EventType } from '@/types/domain'

describe('DeleteTaxonomyNodeModal.vue', () => {
  const sampleNode: TaxonomyNode = {
    id: 'node-health',
    name: 'Health',
    parentId: null,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01'
  }

  const sampleChildNode: TaxonomyNode = {
    id: 'node-exercise',
    name: 'Exercise',
    parentId: 'node-health',
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01'
  }

  const sampleEventType: EventType = {
    id: 'et-pushups',
    name: 'Push-ups',
    icon: 'Dumbbell',
    colorBadge: 'emerald',
    basePoints: 10,
    defaultUnit: 'reps',
    defaultIncrement: 10,
    taxonomyNodeId: 'node-health',
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01'
  }

  it('renders standard deletion prompt when no child nodes or linked event types exist', () => {
    const wrapper = mount(DeleteTaxonomyNodeModal, {
      props: {
        modelValue: true,
        node: sampleChildNode,
        allNodes: [sampleNode, sampleChildNode],
        allEventTypes: []
      }
    })

    expect(wrapper.find('[data-testid="delete-taxonomy-modal"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Delete Taxonomy Node?')
    expect(wrapper.text()).toContain('Are you sure you want to delete "Exercise"?')
    expect(wrapper.find('[data-testid="cascade-warning"]').exists()).toBe(false)
  })

  it('renders cascade warning when child nodes exist', () => {
    const wrapper = mount(DeleteTaxonomyNodeModal, {
      props: {
        modelValue: true,
        node: sampleNode,
        allNodes: [sampleNode, sampleChildNode],
        allEventTypes: []
      }
    })

    const warning = wrapper.find('[data-testid="cascade-warning"]')
    expect(warning.exists()).toBe(true)
    expect(warning.text()).toContain('1 child node')
    expect(warning.text()).toContain('reparented')
  })

  it('renders cascade warning when linked event types exist', () => {
    const wrapper = mount(DeleteTaxonomyNodeModal, {
      props: {
        modelValue: true,
        node: sampleNode,
        allNodes: [sampleNode],
        allEventTypes: [sampleEventType]
      }
    })

    const warning = wrapper.find('[data-testid="cascade-warning"]')
    expect(warning.exists()).toBe(true)
    expect(warning.text()).toContain('1 linked event type')
    expect(warning.text()).toContain('unassigned')
  })

  it('emits confirm when Delete is clicked', async () => {
    const wrapper = mount(DeleteTaxonomyNodeModal, {
      props: {
        modelValue: true,
        node: sampleNode,
        allNodes: [sampleNode],
        allEventTypes: []
      }
    })

    const confirmBtn = wrapper.find('[data-testid="confirm-delete-taxonomy-btn"]')
    await confirmBtn.trigger('click')

    expect(wrapper.emitted('confirm')).toHaveLength(1)
    expect(wrapper.emitted('confirm')![0][0]).toBe('node-health')
    expect(wrapper.emitted('update:modelValue')![0][0]).toBe(false)
  })
})
