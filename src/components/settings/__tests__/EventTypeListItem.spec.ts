import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import EventTypeListItem from '../EventTypeListItem.vue'
import type { EventType } from '@/types/domain'

describe('EventTypeListItem', () => {
  const sampleEventType: EventType = {
    id: 'et-1',
    name: 'Glass of Water',
    icon: 'Droplet',
    colorBadge: 'sky',
    basePoints: 5,
    defaultUnit: 'glass',
    defaultIncrement: 1,
    targetFrequency: 8,
    taxonomyNodeId: 'tax-1',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z'
  }

  it('renders event type information correctly', () => {
    const wrapper = mount(EventTypeListItem, {
      props: {
        eventType: sampleEventType,
        taxonomyPath: 'Health > Hydration'
      }
    })

    expect(wrapper.text()).toContain('Glass of Water')
    expect(wrapper.text()).toContain('+5 pts')
    expect(wrapper.text()).toContain('glass')
    expect(wrapper.text()).toContain('8x / day')
    expect(wrapper.text()).toContain('Health > Hydration')
  })

  it('handles negative points and missing target frequency', () => {
    const negativeEvent: EventType = {
      ...sampleEventType,
      name: 'Cup of Coffee',
      basePoints: -2,
      targetFrequency: null
    }

    const wrapper = mount(EventTypeListItem, {
      props: {
        eventType: negativeEvent
      }
    })

    expect(wrapper.text()).toContain('Cup of Coffee')
    expect(wrapper.text()).toContain('-2 pts')
    expect(wrapper.find('[data-testid="target-frequency-badge"]').exists()).toBe(false)
  })

  it('emits edit event with eventType when edit button is clicked', async () => {
    const wrapper = mount(EventTypeListItem, {
      props: {
        eventType: sampleEventType
      }
    })

    const editBtn = wrapper.find('[data-testid="edit-event-type-btn"]')
    expect(editBtn.exists()).toBe(true)
    await editBtn.trigger('click')

    expect(wrapper.emitted('edit')).toBeTruthy()
    expect(wrapper.emitted('edit')![0]).toEqual([sampleEventType])
  })

  it('renders reorder controls when reorderable prop is true and emits move-up and move-down', async () => {
    const wrapper = mount(EventTypeListItem, {
      props: {
        eventType: sampleEventType,
        reorderable: true,
        canMoveUp: true,
        canMoveDown: true
      }
    })

    const moveUpBtn = wrapper.find('[data-testid="move-up-event-type-btn"]')
    const moveDownBtn = wrapper.find('[data-testid="move-down-event-type-btn"]')

    expect(moveUpBtn.exists()).toBe(true)
    expect(moveDownBtn.exists()).toBe(true)

    await moveUpBtn.trigger('click')
    expect(wrapper.emitted('move-up')).toBeTruthy()
    expect(wrapper.emitted('move-up')![0]).toEqual(['et-1'])

    await moveDownBtn.trigger('click')
    expect(wrapper.emitted('move-down')).toBeTruthy()
    expect(wrapper.emitted('move-down')![0]).toEqual(['et-1'])
  })

  it('disables move up when canMoveUp is false, and disables move down when canMoveDown is false', () => {
    const wrapper = mount(EventTypeListItem, {
      props: {
        eventType: sampleEventType,
        reorderable: true,
        canMoveUp: false,
        canMoveDown: false
      }
    })

    const moveUpBtn = wrapper.find<HTMLButtonElement>('[data-testid="move-up-event-type-btn"]')
    const moveDownBtn = wrapper.find<HTMLButtonElement>('[data-testid="move-down-event-type-btn"]')

    expect(moveUpBtn.element.disabled).toBe(true)
    expect(moveDownBtn.element.disabled).toBe(true)
  })

  it('renders unarchive button when isArchived is true and emits unarchive', async () => {
    const archivedEventType = { ...sampleEventType, archived: true }
    const wrapper = mount(EventTypeListItem, {
      props: {
        eventType: archivedEventType,
        isArchived: true
      }
    })

    const unarchiveBtn = wrapper.find('[data-testid="unarchive-event-type-btn"]')
    expect(unarchiveBtn.exists()).toBe(true)
    expect(unarchiveBtn.text()).toContain('Restore')

    // In archived view, edit button shouldn't be prominent or unarchive should emit 'unarchive'
    await unarchiveBtn.trigger('click')
    expect(wrapper.emitted('unarchive')).toBeTruthy()
    expect(wrapper.emitted('unarchive')![0]).toEqual(['et-1'])
  })
})
