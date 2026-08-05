<template>
    <div ref="pageContainerRef" class="page-container">
        <div v-if="slots['header']" ref="headerRef">
            <slot name="header"></slot>
        </div>

        <el-scrollbar :style="pageStyle">
            <div class="page-content">
                <slot :height="pageHeight"></slot>
            </div>
        </el-scrollbar>
    </div>
</template>

<script setup lang="ts">
import { useResizeObserver } from '@vueuse/core'
import { debounce } from 'lodash-es'
import type { StyleValue } from 'vue'
import { computed, nextTick, ref, useTemplateRef } from 'vue'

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

// const pageContainerRef = useTemplateRef<HTMLDivElement>('pageContainerRef')

// const appContainerHeight = ref(document.querySelector('#microApp_energy')?.clientHeight || '790')

// const handleResize = debounce(() => {
//     appContainerHeight.value = document.querySelector('#microApp_energy')?.clientHeight || '790'
// }, 300)

// useResizeObserver(pageContainerRef, () => {
//     handleResize()
// })

const headerRef = useTemplateRef<HTMLDivElement>('headerRef')

const headerHeight = ref(0)

const pageHeight = computed(() => {
    return props.autoContentHeight
        ? 'auto'
        : `calc(100vh - 90px - 20px - ${slots['header'] ? headerHeight.value + 10 : 0}px)`
})

const pageStyle = computed<StyleValue>(() => {
    return {
        height: pageHeight.value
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
</script>

<style scoped lang="scss">
.page-container {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
    overflow: hidden;
    :deep(.sj-scrollbar__bar) {
        z-index: 10000;
    }
    // .page-content {
    //     display: flex;
    //     flex-direction: column;
    // }
}
</style>
