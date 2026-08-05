<template>
    <div class="tab-panel-page" ref="tabPanelPageRef">
        <div v-if="slots['header']" ref="headerRef">
            <slot name="header"></slot>
        </div>

        <el-scrollbar :style="contentStyle">
            <div :style="`height: ${contentHeight}`">
                <slot></slot>
            </div>
        </el-scrollbar>
    </div>
</template>

<script setup lang="ts">
import type { StyleValue } from 'vue'
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useResizeObserver } from '@vueuse/core'
import { debounce } from 'lodash-es'

const props = withDefaults(
    defineProps<{
        autoContentHeight?: boolean
    }>(),
    {
        autoContentHeight: true
    }
)

const slots = defineSlots<{
    header: () => any
}>()

const headerHeight = ref(0)

const tabPanelPageRef = useTemplateRef<HTMLDivElement>('tabPanelPageRef')

const headerRef = useTemplateRef<HTMLDivElement>('headerRef')

const tabPanelPageContainerHeight = ref(
    document.querySelector('#microApp_energy')?.clientHeight || 0
)

const handleResize = debounce(() => {
    tabPanelPageContainerHeight.value =
        document.querySelector('#microApp_energy')?.clientHeight || 0
}, 300)

useResizeObserver(tabPanelPageRef, () => {
    handleResize()
})

const contentHeight = computed(() => {
    return props.autoContentHeight
        ? 'auto'
        : `calc(100vh - 90px - 20px - ${slots['header'] ? headerHeight.value + 10 : 0}px - var(--app-container-padding) - var(--app-container-padding) - var(--app-tabs-header))`
})

const contentStyle = computed<StyleValue>(() => {
    return {
        // height: props.autoContentHeight
        //     ? 'auto'
        //     : `calc(${tabPanelPageContainerHeight.value}px - ${slots['header'] ? headerHeight.value + 10 : 0}px - var(--app-container-padding) - var(--app-container-padding) - var(--app-tabs-header))`
        height: contentHeight.value
    }
})

async function calcContentHeight() {
    await nextTick()
    headerHeight.value = headerRef.value?.offsetHeight || 0
}

useResizeObserver(headerRef, () => {
    if (headerRef.value?.offsetHeight !== headerHeight.value) {
        calcContentHeight()
    }
})

defineExpose({
    getContentHeight: () => contentHeight.value
})
</script>

<style scoped lang="scss">
.tab-panel-page {
    display: flex;
    flex-direction: column;
    gap: 10px;
}
</style>
