<script setup lang="ts">
    import { computed, onBeforeUnmount, ref, useTemplateRef } from 'vue'
    import type { FacilityRoomView as FacilityRoom, LevelSummary } from '@/application'

    const {
        levels,
        facilities = [],
        selectedId = null,
    } = defineProps<{
        levels: LevelSummary[]
        facilities?: FacilityRoom[]
        selectedId?: string | null
    }>()

    const emit = defineEmits<{ select: [id: string]; open: [id: FacilityRoom['id']] }>()

    // The whole plan fits the viewBox; zoom and pan move the window over it.
    const VIEW = { width: 1200, height: 720 }
    const MIN_ZOOM = 1
    const MAX_ZOOM = 4

    const viewport = useTemplateRef<SVGSVGElement>('viewport')
    const zoom = ref(MIN_ZOOM)
    const pan = ref({ x: 0, y: 0 })
    // Drag state lives outside the reactive view: it changes on every mouse move.
    let drag: {
        pointerId: number
        startX: number
        startY: number
        panX: number
        panY: number
    } | null = null
    // Clicks that ended a pan must not select the room under the pointer.
    let moved = false

    // The window stays inside the plan: at zoom 1 it is the whole plan, deeper in it slides.
    function clampPan(next: { x: number; y: number }, scale = zoom.value) {
        return {
            x: Math.min(0, Math.max((1 - scale) * VIEW.width, next.x)),
            y: Math.min(0, Math.max((1 - scale) * VIEW.height, next.y)),
        }
    }

    // Screen pixels per viewBox unit at the current window.
    function unitScale() {
        const box = viewport.value?.getBoundingClientRect()
        return box && box.width > 0 ? box.width / VIEW.width : 1
    }

    function onWheel(event: WheelEvent) {
        // Without Ctrl the wheel scrolls the page; only Ctrl + wheel zooms the plan.
        if (!event.ctrlKey) return
        const box = viewport.value?.getBoundingClientRect()
        if (!box) return
        event.preventDefault()
        const factor = Math.exp(-event.deltaY * 0.0015)
        const scale = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom.value * factor))
        if (scale === zoom.value) return
        // Keep the viewBox point under the cursor fixed while zooming.
        const px = (event.clientX - box.left) / unitScale()
        const py = (event.clientY - box.top) / unitScale()
        const ux = (px - pan.value.x) / zoom.value
        const uy = (py - pan.value.y) / zoom.value
        pan.value = clampPan({ x: px - ux * scale, y: py - uy * scale }, scale)
        zoom.value = scale
    }

    function onPointerDown(event: PointerEvent) {
        if (event.button !== 0 || !event.isPrimary) return
        drag = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            panX: pan.value.x,
            panY: pan.value.y,
        }
        moved = false
    }

    function onPointerMove(event: PointerEvent) {
        if (!drag || event.pointerId !== drag.pointerId) return
        const dx = event.clientX - drag.startX
        const dy = event.clientY - drag.startY
        if (!moved && Math.hypot(dx, dy) < 4) return
        if (!moved) viewport.value?.setPointerCapture(event.pointerId)
        moved = true
        // The plan follows the pointer: dragging right slides the window left.
        pan.value = clampPan({ x: drag.panX - dx / unitScale(), y: drag.panY - dy / unitScale() })
    }

    function onPointerUp(event: PointerEvent) {
        if (!drag || event.pointerId !== drag.pointerId) return
        drag = null
        if (viewport.value?.hasPointerCapture(event.pointerId))
            viewport.value.releasePointerCapture(event.pointerId)
    }

    function zoomBy(factor: number) {
        const scale = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom.value * factor))
        if (scale === zoom.value) return
        // The centre of the window stays put while it changes:
        // pan' = pan + centre * (1 - zoom/zoom'), centre in viewBox units.
        const cx = (-pan.value.x + VIEW.width / 2) / zoom.value
        const cy = (-pan.value.y + VIEW.height / 2) / zoom.value
        const ratio = 1 - zoom.value / scale
        pan.value = clampPan({ x: pan.value.x + cx * ratio, y: pan.value.y + cy * ratio }, scale)
        zoom.value = scale
    }

    function reset() {
        zoom.value = MIN_ZOOM
        pan.value = { x: 0, y: 0 }
    }

    // A pan must not end in a selection of the room under the pointer.
    function onClickCapture(event: MouseEvent) {
        if (!moved) return
        event.stopImmediatePropagation()
        event.preventDefault()
        moved = false
    }

    onBeforeUnmount(() => {
        if (drag && viewport.value?.hasPointerCapture(drag.pointerId))
            viewport.value.releasePointerCapture(drag.pointerId)
    })

    const viewBox = computed(
        () =>
            `${pan.value.x} ${pan.value.y} ${VIEW.width / zoom.value} ${VIEW.height / zoom.value}`,
    )
    const zoomText = computed(() => `${Math.round(zoom.value * 100)}%`)
    const pannable = computed(() => zoom.value > MIN_ZOOM)

    // Hull, bulkheads and engines of the cruiser, top-down, bow to the right (viewBox units).
    // Room positions come from content/campaign.json in the same units; the simulator room
    // (training layer) sits outside the hull, above the bow.
    const HULL = 'M60 100 L960 100 L1100 180 L1180 390 L1100 600 L960 680 L60 680 L40 620 L40 160 Z'
    const LIVING = 'M80 188 L940 188 L1040 250 L1070 390 L1040 530 L940 592 L80 592 Z'
    const CORE = 'M95 296 L900 296 L950 390 L900 484 L95 484 Z'
    const NOZZLES = [260, 390, 520].map(
        (y) => `M40 ${y - 30} L18 ${y - 42} L18 ${y + 42} L40 ${y + 30}`,
    )
    // Frame (шпангоут) numbers along the keel.
    const FRAMES = Array.from({ length: 11 }, (_, index) => ({ x: 60 + index * 90, n: index * 10 }))
    // Hull breach above the outer hull sector and the dust outside it: [x, y, radius].
    const SWARM: [number, number, number][] = [
        [772, 86, 2],
        [794, 76, 1.5],
        [818, 88, 2.5],
        [846, 74, 1.5],
        [870, 86, 2],
        [1128, 246, 2],
        [1146, 276, 1.5],
    ]

    const status = (level: LevelSummary) =>
        level.completed ? 'completed' : level.locked ? 'locked' : 'available'

    const byId = computed(() => new Map(levels.map((level) => [level.id, level])))

    // A conduit is open once the sector it leads from has been won.
    const links = computed(() =>
        levels.flatMap((level) =>
            level.routes.map((route) => ({
                key: `${route.from}-${level.id}`,
                points: route.points.map(([x, y]) => `${x},${y}`).join(' '),
                open: !!byId.value.get(route.from)?.completed,
            })),
        ),
    )

    function statusText(level: LevelSummary): string {
        if (level.completed) return `${'★'.repeat(level.stars)}${'☆'.repeat(3 - level.stars)}`
        return level.locked ? 'ЗАКРЫТ' : 'ДОСТУПЕН'
    }

    // Brackets drawn on the corners of the selected room.
    function brackets(level: LevelSummary): string[] {
        const { x, y, width: w, height: h } = level.map
        const s = 10
        const o = 5
        return [
            `M${x - o} ${y - o + s} V${y - o} H${x - o + s}`,
            `M${x + w + o - s} ${y - o} H${x + w + o} V${y - o + s}`,
            `M${x + w + o} ${y + h + o - s} V${y + h + o} H${x + w + o - s}`,
            `M${x - o + s} ${y + h + o} H${x - o} V${y + h + o - s}`,
        ]
    }

    // Monospace sector names are about 8.2 units per character at 12px with 1px spacing.
    // A name longer than its room is squeezed to fit instead of spilling over the wall.
    function fitName(level: LevelSummary) {
        const available = level.map.width - 20
        return level.sector.length * 8.2 > available
            ? { textLength: available, lengthAdjust: 'spacingAndGlyphs' }
            : {}
    }

    // Diamond after the deck code (monospace: about 12 units per character).
    function storyMark(level: LevelSummary): string {
        const x = level.map.x + 20 + level.code.length * 12
        const y = level.map.y + 14
        return `${x},${y - 6} ${x + 6},${y} ${x},${y + 6} ${x - 6},${y}`
    }

    // Service rooms are tethered to the sectors that open them, by the same kind of conduit.
    const facilityLinks = computed(() =>
        facilities.flatMap((room) =>
            room.routes.map((route) => ({
                key: `${route.from}-${room.id}`,
                points: route.points.map(([x, y]) => `${x},${y}`).join(' '),
                open: route.open,
            })),
        ),
    )

    function open(room: FacilityRoom) {
        if (!room.locked) emit('open', room.id)
    }

    function select(level: LevelSummary) {
        if (!level.locked) emit('select', level.id)
    }
</script>

<template>
    <figure class="deck-map">
        <div class="deck-map__stage">
            <svg
                ref="viewport"
                class="deck-map__drawing"
                :class="{ 'deck-map__drawing--pannable': pannable }"
                data-testid="deck-map-viewport"
                :viewBox="viewBox"
                role="group"
                aria-label="Схема отсеков крейсера «Тяжесть Обета»"
                @wheel="onWheel"
                @pointerdown="onPointerDown"
                @pointermove="onPointerMove"
                @pointerup="onPointerUp"
                @pointercancel="onPointerUp"
                @click.capture="onClickCapture"
            >
                <defs>
                    <pattern
                        id="deck-map-hatch"
                        width="8"
                        height="8"
                        patternUnits="userSpaceOnUse"
                        patternTransform="rotate(45)"
                    >
                        <line class="deck-map__hatch" x1="0" y1="0" x2="0" y2="8" />
                    </pattern>
                    <marker
                        id="deck-map-arrow"
                        viewBox="0 0 10 10"
                        refX="9"
                        refY="5"
                        markerWidth="6"
                        markerHeight="6"
                        orient="auto-start-reverse"
                    >
                        <path class="deck-map__arrow" d="M0 0 L10 5 L0 10 Z" />
                    </marker>
                </defs>

                <!-- Frame ruler along the keel. -->
                <g class="deck-map__ruler">
                    <line x1="60" y1="700" x2="960" y2="700" />
                    <g v-for="frame in FRAMES" :key="frame.n">
                        <line :x1="frame.x" y1="695" :x2="frame.x" y2="705" />
                        <text :x="frame.x" y="716">шп.{{ frame.n }}</text>
                    </g>
                </g>

                <!-- Hull and ship layers. -->
                <path class="deck-map__hull" :d="HULL" />
                <path
                    v-for="(nozzle, index) in NOZZLES"
                    :key="index"
                    class="deck-map__nozzle"
                    :d="nozzle"
                />
                <path class="deck-map__bulkhead" :d="LIVING" />
                <path class="deck-map__bulkhead deck-map__bulkhead--core" :d="CORE" />
                <polyline
                    class="deck-map__breach"
                    points="772,100 782,110 794,102 806,114 818,104 832,112 840,100"
                />
                <circle
                    v-for="([x, y, r], index) in SWARM"
                    :key="`dust-${index}`"
                    class="deck-map__dust"
                    :cx="x"
                    :cy="y"
                    :r="r"
                    :style="{ animationDelay: `${index * 0.4}s` }"
                />
                <text class="deck-map__layer" x="70" y="140">ВНЕШНИЙ СЛОЙ // ПОВРЕЖДЁН</text>
                <text class="deck-map__layer" x="92" y="204">ЖИЛОЙ СЛОЙ</text>
                <text class="deck-map__layer" x="268" y="330">ТЕХНИЧЕСКИЙ СЛОЙ</text>
                <text class="deck-map__layer deck-map__layer--bow" x="1150" y="394">НОС</text>
                <text class="deck-map__layer deck-map__layer--sim" x="970" y="48">СИМУЛЯТОР ›</text>
                <text
                    v-if="facilities.length"
                    class="deck-map__layer deck-map__layer--sim"
                    x="170"
                    y="48"
                >
                    СЛУЖБЫ ›
                </text>

                <!-- Service rooms: drawn outside the hull, tethered to the sectors that open them. -->
                <polyline
                    v-for="link in facilityLinks"
                    :key="link.key"
                    class="deck-map__link deck-map__link--service"
                    :class="{ 'deck-map__link--open': link.open }"
                    :points="link.points"
                    marker-end="url(#deck-map-arrow)"
                />
                <g
                    v-for="room in facilities"
                    :key="room.id"
                    class="deck-map__facility"
                    :class="{
                        'deck-map__facility--alert': room.alert,
                        'deck-map__facility--locked': room.locked,
                    }"
                    role="button"
                    :tabindex="room.locked ? -1 : 0"
                    :aria-label="`${room.code} ${room.name}: ${room.status}`"
                    :aria-disabled="room.locked"
                    @click="open(room)"
                    @keydown.enter.prevent="open(room)"
                    @keydown.space.prevent="open(room)"
                >
                    <title>{{ room.name }}</title>
                    <rect
                        class="deck-map__room-body"
                        :x="room.map.x"
                        :y="room.map.y"
                        :width="room.map.width"
                        :height="room.map.height"
                    />
                    <rect
                        v-if="room.locked"
                        class="deck-map__room-hatch"
                        :x="room.map.x"
                        :y="room.map.y"
                        :width="room.map.width"
                        :height="room.map.height"
                    />
                    <text class="deck-map__code" :x="room.map.x + 10" :y="room.map.y + 20">
                        {{ room.code }}
                    </text>
                    <text class="deck-map__name" :x="room.map.x + 10" :y="room.map.y + 35">
                        {{ room.name }}
                    </text>
                    <text
                        class="deck-map__status"
                        :x="room.map.x + 10"
                        :y="room.map.y + room.map.height - 9"
                    >
                        {{ room.status }}
                    </text>
                </g>

                <!-- Conduits between sectors: which victory opens which sector. -->
                <polyline
                    v-for="link in links"
                    :key="link.key"
                    class="deck-map__link"
                    :class="{ 'deck-map__link--open': link.open }"
                    :points="link.points"
                    marker-end="url(#deck-map-arrow)"
                />

                <!-- Sectors (missions). -->
                <g
                    v-for="level in levels"
                    :key="level.id"
                    class="deck-map__room"
                    :class="[
                        `deck-map__room--${status(level)}`,
                        {
                            'deck-map__room--story': level.story,
                            'deck-map__room--finale': level.finale,
                            'deck-map__room--training': level.layer === 'training',
                            'deck-map__room--active': level.id === selectedId,
                        },
                    ]"
                    role="button"
                    :tabindex="level.locked ? -1 : 0"
                    :aria-label="`${level.code} ${level.sector}: ${level.name}`"
                    :aria-disabled="level.locked"
                    :aria-pressed="level.id === selectedId"
                    @click="select(level)"
                    @keydown.enter.prevent="select(level)"
                    @keydown.space.prevent="select(level)"
                >
                    <title>{{ level.name }}</title>
                    <rect
                        class="deck-map__room-body"
                        :x="level.map.x"
                        :y="level.map.y"
                        :width="level.map.width"
                        :height="level.map.height"
                    />
                    <rect
                        v-if="level.finale"
                        class="deck-map__room-inner"
                        :x="level.map.x + 4"
                        :y="level.map.y + 4"
                        :width="level.map.width - 8"
                        :height="level.map.height - 8"
                    />
                    <rect
                        v-if="level.locked"
                        class="deck-map__room-hatch"
                        :x="level.map.x"
                        :y="level.map.y"
                        :width="level.map.width"
                        :height="level.map.height"
                    />
                    <text class="deck-map__code" :x="level.map.x + 10" :y="level.map.y + 20">
                        {{ level.code }}
                    </text>
                    <polygon
                        v-if="level.story"
                        class="deck-map__story"
                        :points="storyMark(level)"
                    />
                    <text
                        class="deck-map__name"
                        :x="level.map.x + 10"
                        :y="level.map.y + 35"
                        v-bind="fitName(level)"
                    >
                        {{ level.sector }}
                    </text>
                    <text
                        class="deck-map__status"
                        :x="level.map.x + 10"
                        :y="level.map.y + level.map.height - 9"
                    >
                        {{ statusText(level) }}
                    </text>
                    <rect
                        v-for="pip in 5"
                        :key="pip"
                        class="deck-map__pip"
                        :class="{ 'deck-map__pip--on': pip <= level.threat }"
                        :x="level.map.x + level.map.width - 58 + pip * 9"
                        :y="level.map.y + level.map.height - 15"
                        width="6"
                        height="6"
                    />
                    <path
                        v-for="(bracket, index) in level.id === selectedId ? brackets(level) : []"
                        :key="`bracket-${index}`"
                        class="deck-map__bracket"
                        :d="bracket"
                    />
                </g>
            </svg>

            <!-- Zoom and pan controls: the window only moves once the plan is enlarged. -->
            <div class="deck-map__controls" role="group" aria-label="Масштаб схемы">
                <button
                    class="deck-map__control"
                    type="button"
                    aria-label="Увеличить"
                    :disabled="zoom >= MAX_ZOOM"
                    @click="zoomBy(1.25)"
                >
                    +
                </button>
                <span class="deck-map__zoom" aria-live="polite">{{ zoomText }}</span>
                <button
                    class="deck-map__control"
                    type="button"
                    aria-label="Уменьшить"
                    :disabled="zoom <= MIN_ZOOM"
                    @click="zoomBy(0.8)"
                >
                    −
                </button>
                <button
                    class="deck-map__control deck-map__control--reset"
                    type="button"
                    aria-label="Сбросить масштаб"
                    :disabled="!pannable"
                    @click="reset"
                >
                    СБРОС
                </button>
            </div>
        </div>
        <figcaption class="deck-map__legend">
            <span><i class="deck-map__key deck-map__key--available" />доступен</span>
            <span><i class="deck-map__key deck-map__key--completed" />пройден</span>
            <span><i class="deck-map__key deck-map__key--locked" />закрыт</span>
            <span>◆ сюжетный</span>
            <span>▪▪▪ угроза</span>
            <span>→ проход открывается победой</span>
            <span v-if="facilities.length">
                <i class="deck-map__key deck-map__key--facility" />служебное помещение
            </span>
            <span>Ctrl + колесо — масштаб, перетаскивание — панорама</span>
        </figcaption>
    </figure>
</template>

<style scoped lang="scss">
    .deck-map {
        margin: 0;

        &__stage {
            position: relative;
        }

        &__drawing {
            display: block;
            width: 100%;
            height: auto;
            font-family: $font-main;
            touch-action: none;

            &--pannable {
                cursor: grab;

                &:active {
                    cursor: grabbing;
                }
            }
        }

        &__controls {
            position: absolute;
            top: $spacing-sm;
            right: $spacing-sm;
            display: flex;
            align-items: center;
            gap: $spacing-xs;
            padding: $spacing-xs;
            border: 1px solid $color-border;
            background: rgba($color-bg, 0.85);
        }

        &__control {
            min-width: 28px;
            padding: $spacing-xs $spacing-sm;
            border: 1px solid $color-secondary;
            background: none;
            color: $color-primary;
            font-family: $font-main;
            font-size: 13px;
            cursor: pointer;

            &:hover:not(:disabled) {
                border-color: $color-primary;
                background: rgba($color-primary, 0.12);
            }

            &:disabled {
                color: $color-border;
                cursor: not-allowed;
            }

            &--reset {
                font-size: 10px;
                letter-spacing: 1px;
            }
        }

        &__zoom {
            min-width: 44px;
            color: $color-secondary;
            font-size: 11px;
            text-align: center;
        }

        &__hull {
            fill: rgba($color-primary, 0.02);
            stroke: $color-primary;
            stroke-width: 2;
        }

        &__nozzle {
            fill: none;
            stroke: $color-secondary;
            stroke-width: 1.5;
        }

        &__bulkhead {
            fill: none;
            stroke: $color-border;
            stroke-width: 1.5;
            stroke-dasharray: 6 4;

            &--core {
                fill: rgba($color-primary, 0.03);
                stroke: $color-secondary;
            }
        }

        &__breach {
            fill: none;
            stroke: $color-danger;
            stroke-width: 2;
        }

        &__dust {
            fill: $color-secondary;
            animation: deck-map-drift 3s ease-in-out infinite alternate;
        }

        &__layer {
            fill: $color-secondary;
            font-size: 10px;
            letter-spacing: 2px;

            &--sim {
                text-anchor: end;
            }

            &--bow {
                writing-mode: vertical-rl;
                text-anchor: middle;
            }
        }

        &__ruler {
            stroke: $color-border;
            fill: $color-secondary;
            font-size: 8px;
            text-anchor: middle;

            text {
                stroke: none;
            }
        }

        &__link {
            fill: none;
            stroke: $color-border;
            stroke-width: 2;
            stroke-dasharray: 4 4;

            &--open {
                stroke: $color-primary;
                stroke-dasharray: none;
            }

            &--service.deck-map__link--open {
                stroke: $color-accent;
            }
        }

        &__arrow {
            fill: $color-secondary;
        }

        &__hatch {
            stroke: rgba($color-border, 0.6);
            stroke-width: 2;
        }

        &__room {
            cursor: pointer;
            outline: none;

            &--locked {
                cursor: not-allowed;
                opacity: 0.55;
            }

            &:focus-visible .deck-map__room-body,
            &:hover:not(.deck-map__room--locked) .deck-map__room-body {
                fill: rgba($color-primary, 0.12);
            }
        }

        &__room-body {
            fill: $color-bg;
            stroke: $color-secondary;
            stroke-width: 2;
            transition: fill 0.2s;

            .deck-map__room--available & {
                stroke: $color-primary;
                animation: deck-map-pulse 2s ease-in-out infinite;
            }

            .deck-map__room--completed & {
                stroke: $color-success;
            }

            .deck-map__room--training & {
                stroke-dasharray: 6 3;
            }

            .deck-map__facility & {
                stroke: $color-accent;
                stroke-dasharray: 2 3;
            }

            .deck-map__facility--alert & {
                stroke: $color-primary;
                animation: deck-map-pulse 2s ease-in-out infinite;
            }

            .deck-map__room--active & {
                stroke: $color-primary;
                stroke-width: 3;
                animation: none;
            }
        }

        &__facility {
            cursor: pointer;
            outline: none;

            &--locked {
                cursor: not-allowed;
                opacity: 0.55;
            }

            &:focus-visible .deck-map__room-body,
            &:hover:not(.deck-map__facility--locked) .deck-map__room-body {
                fill: rgba($color-primary, 0.12);
            }
        }

        &__room-inner {
            fill: none;
            stroke: $color-secondary;
            stroke-width: 1;
        }

        &__room-hatch {
            fill: url('#deck-map-hatch');
            pointer-events: none;
        }

        &__code {
            fill: $color-primary;
            font-size: 19px;
            font-weight: bold;
        }

        &__story {
            fill: $color-accent;
        }

        &__name {
            fill: $color-accent;
            font-size: 12px;
            letter-spacing: 1px;
            text-transform: uppercase;
        }

        &__status {
            fill: $color-secondary;
            font-size: 12px;
            font-weight: bold;

            .deck-map__room--available & {
                fill: $color-primary;
            }

            .deck-map__room--completed & {
                fill: $color-success;
            }

            .deck-map__room--locked & {
                fill: $color-danger;
            }

            .deck-map__facility--alert & {
                fill: $color-primary;
            }

            .deck-map__facility--locked & {
                fill: $color-danger;
            }
        }

        &__pip {
            fill: none;
            stroke: $color-secondary;

            &--on {
                fill: $color-secondary;
            }
        }

        &__bracket {
            fill: none;
            stroke: $color-primary;
            stroke-width: 2;
        }

        &__legend {
            display: flex;
            flex-wrap: wrap;
            gap: $spacing-sm $spacing-md;
            margin-top: $spacing-sm;
            color: $color-secondary;
            font-size: 11px;

            span {
                display: inline-flex;
                align-items: center;
                gap: $spacing-xs;
            }
        }

        &__key {
            display: inline-block;
            width: 12px;
            height: 12px;
            border: 2px solid $color-secondary;

            &--available {
                border-color: $color-primary;
            }

            &--facility {
                border-color: $color-accent;
                border-style: dotted;
            }

            &--completed {
                border-color: $color-success;
            }

            &--locked {
                background: repeating-linear-gradient(
                    45deg,
                    $color-border 0 2px,
                    transparent 2px 5px
                );
            }
        }
    }

    @keyframes deck-map-pulse {
        50% {
            stroke-opacity: 0.45;
        }
    }

    @keyframes deck-map-drift {
        to {
            transform: translateY(6px);
        }
    }
</style>
