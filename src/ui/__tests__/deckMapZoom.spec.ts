import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ShipDeckMap from '@/ui/components/ShipDeckMap.vue'
import type { LevelSummary } from '@/application'

// A minimal campaign: one open sector and one locked behind it.
const levels: LevelSummary[] = [
    {
        id: 'level_1',
        rank: null,
        code: 'A-7',
        sector: 'A-7',
        name: 'Внешний корпус',
        description: '',
        layer: 'outer',
        map: { x: 760, y: 116, width: 160, height: 56 },
        requires: [],
        routes: [],
        threat: 1,
        finale: false,
        prerequisites: [],
        story: false,
        locked: false,
        completed: false,
        stars: 0,
        objectives: [],
        startingMiners: 0,
        startingMilitary: 0,
        startingResources: 0,
        totalWaves: 4,
    },
    {
        id: 'level_2',
        rank: null,
        code: 'B-3',
        sector: 'B-3',
        name: 'Жилые отсеки',
        description: '',
        layer: 'living',
        map: { x: 640, y: 210, width: 160, height: 64 },
        requires: ['level_1'],
        routes: [
            {
                from: 'level_1',
                points: [
                    [780, 172],
                    [780, 210],
                ],
            },
        ],
        threat: 2,
        finale: false,
        prerequisites: ['A-7'],
        story: false,
        locked: true,
        completed: false,
        stars: 0,
        objectives: [],
        startingMiners: 0,
        startingMilitary: 0,
        startingResources: 0,
        totalWaves: 5,
    },
]

function mountMap() {
    return mount(ShipDeckMap, { props: { levels } })
}

const viewBoxOf = (wrapper: ReturnType<typeof mountMap>): [number, number, number, number] =>
    wrapper.find('svg').attributes('viewBox')!.split(' ').map(Number) as [
        number,
        number,
        number,
        number,
    ]

describe('ShipDeckMap zoom and pan', () => {
    it('starts with the whole plan in view', () => {
        const wrapper = mountMap()
        expect(viewBoxOf(wrapper)).toEqual([0, 0, 1200, 720])
        expect(wrapper.find('.deck-map__zoom').text()).toBe('100%')
        expect(wrapper.get('button[aria-label="Уменьшить"]').attributes('disabled')).toBeDefined()
        expect(
            wrapper.get('button[aria-label="Сбросить масштаб"]').attributes('disabled'),
        ).toBeDefined()
        wrapper.unmount()
    })

    it('zooms in around the centre and back out', async () => {
        const wrapper = mountMap()
        await wrapper.get('button[aria-label="Увеличить"]').trigger('click')
        expect(wrapper.find('.deck-map__zoom').text()).toBe('125%')
        const [x, y, width, height] = viewBoxOf(wrapper)
        // The window shrinks around the centre of the plan and stays inside it.
        expect(x + width / 2).toBeCloseTo(480)
        expect(y + height / 2).toBeCloseTo(288)
        expect(width).toBeCloseTo(1200 / 1.25)
        expect(x).toBeGreaterThanOrEqual(0)
        expect(y).toBeGreaterThanOrEqual(0)

        await wrapper.get('button[aria-label="Уменьшить"]').trigger('click')
        expect(wrapper.find('.deck-map__zoom').text()).toBe('100%')
        expect(viewBoxOf(wrapper)).toEqual([0, 0, 1200, 720])
        wrapper.unmount()
    })

    it('stops at the zoom limits', async () => {
        const wrapper = mountMap()
        for (let i = 0; i < 10; i++)
            await wrapper.get('button[aria-label="Увеличить"]').trigger('click')
        expect(wrapper.find('.deck-map__zoom').text()).toBe('400%')
        expect(wrapper.get('button[aria-label="Увеличить"]').attributes('disabled')).toBeDefined()
        wrapper.unmount()
    })

    it('resets the window', async () => {
        const wrapper = mountMap()
        await wrapper.get('button[aria-label="Увеличить"]').trigger('click')
        await wrapper.get('button[aria-label="Сбросить масштаб"]').trigger('click')
        expect(wrapper.find('.deck-map__zoom').text()).toBe('100%')
        expect(viewBoxOf(wrapper)).toEqual([0, 0, 1200, 720])
        wrapper.unmount()
    })

    it('keeps selecting sectors by click', async () => {
        const wrapper = mountMap()
        await wrapper.get('.deck-map__room').trigger('click')
        expect(wrapper.emitted('select')?.[0]).toEqual(['level_1'])
        wrapper.unmount()
    })
})
