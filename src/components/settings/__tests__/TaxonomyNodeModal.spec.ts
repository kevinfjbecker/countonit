import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import TaxonomyNodeModal from '../TaxonomyNodeModal.vue'
import type { TaxonomyNode } from '@/types/domain'

describe('TaxonomyNodeModal.vue', () => {
  const sampleNodes: TaxonomyNode[] = [
    {
      id: 'tax-root-1',
      name: 'Health',
      parentId: null,
      color: 'emerald',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01'
    },
    {
      id: 'tax-child-1',
      name: 'Exercise',
      parentId: 'tax-root-1',
      color: null,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01'
    },
    {
      id: 'tax-root-2',
      name: 'Work',
      parentId: null,
      color: 'sky',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01'
    }
  ]

  it('renders correctly in create mode with empty fields', () => {
    const wrapper = mount(TaxonomyNodeModal, {
      props: {
        modelValue: true,
        mode: 'create',
        parentContextNode: null,
        taxonomyNodes: sampleNodes
      }
    })

    expect(wrapper.find('[data-testid="taxonomy-node-modal"]').exists()).toBe(true)
    expect(wrapper.find('#taxonomy-modal-title').text()).toContain('New Taxonomy Node')
    const nameInput = wrapper.find<HTMLInputElement>('[data-testid="taxonomy-node-name-input"]')
    expect(nameInput.element.value).toBe('')
  })

  it('pre-selects parent node if parentContextNode is provided when adding a child', () => {
    const wrapper = mount(TaxonomyNodeModal, {
      props: {
        modelValue: true,
        mode: 'create',
        parentContextNode: sampleNodes[0], // Health
        taxonomyNodes: sampleNodes
      }
    })

    expect(wrapper.find('#taxonomy-modal-title').text()).toContain('Add Child to "Health"')
    const select = wrapper.find<HTMLSelectElement>('[data-testid="taxonomy-node-parent-select"]')
    expect(select.element.value).toBe('tax-root-1')
  })

  it('pre-populates fields in edit mode and excludes self and descendants from parent options', () => {
    const wrapper = mount(TaxonomyNodeModal, {
      props: {
        modelValue: true,
        mode: 'edit',
        nodeToEdit: sampleNodes[0], // Health
        taxonomyNodes: sampleNodes
      }
    })

    expect(wrapper.find('#taxonomy-modal-title').text()).toContain('Edit Taxonomy Node')
    const nameInput = wrapper.find<HTMLInputElement>('[data-testid="taxonomy-node-name-input"]')
    expect(nameInput.element.value).toBe('Health')

    const parentSelect = wrapper.find('[data-testid="taxonomy-node-parent-select"]')
    const optionValues = parentSelect.findAll('option').map(o => o.element.value)
    // Should NOT contain 'tax-root-1' (self) or 'tax-child-1' (descendant)
    expect(optionValues).not.toContain('tax-root-1')
    expect(optionValues).not.toContain('tax-child-1')
    // Should contain Work
    expect(optionValues).toContain('tax-root-2')
  })

  it('validates name requirement before emitting save', async () => {
    const wrapper = mount(TaxonomyNodeModal, {
      props: {
        modelValue: true,
        mode: 'create',
        parentContextNode: null,
        taxonomyNodes: sampleNodes
      }
    })

    const form = wrapper.find('form')
    await form.trigger('submit.prevent')

    expect(wrapper.emitted('save')).toBeUndefined()
    expect(wrapper.find('[data-testid="taxonomy-node-error"]').text()).toContain('Name is required')

    await wrapper.find('[data-testid="taxonomy-node-name-input"]').setValue('Mindfulness')
    await form.trigger('submit.prevent')

    expect(wrapper.emitted('save')).toHaveLength(1)
    expect(wrapper.emitted('save')![0][0]).toEqual({
      name: 'Mindfulness',
      parentId: null,
      color: null
    })
  })
})
