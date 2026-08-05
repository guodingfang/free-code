<template>
    <div ref="gridWrapRef" class="grid-wrap">
        <div
            ref="gridHeaderRef"
            v-if="slots['grid-header']"
            class="grid-header"
            :style="{ padding: props.headerPadding }"
        >
            <slot name="grid-header"></slot>
        </div>

        <div class="grid-body">
            <div ref="gridContentRef" class="grid-content" :style="contentStyle">
                <slot
                    :dynamic-columns="dynamicColumns"
                    :dynamic-data="dynamicData"
                    :dynamic-options="dynamicOptions"
                ></slot>
            </div>
            <div ref="gridFooterRef" v-if="slots['grid-footer']" class="grid-footer">
                <slot name="grid-footer"></slot>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, StyleValue, toRaw, toValue, useTemplateRef, watch } from 'vue'
import type { VxeGridPropTypes, VxeTableProps } from 'vxe-table'
import { debounce, omit } from 'lodash-es'
// import domZIndex from 'dom-zindex'
import { useResizeObserver } from '@vueuse/core'

// domZIndex.setCurrent(5000)

export interface ITableColumn extends VxeGridPropTypes.Column {
    children?: ITableColumn[]
    hidden?: any
    enum?: boolean
    dict?: { label: string; value: number | string; className?: string }[]
}

// columns -> dynamicColumns
interface Props {
    columns: ITableColumn[]
    data?: Record<string, any>[]
    options?: Omit<VxeTableProps, 'Columns' | 'Data'>
    headerPadding?: string
    loading?: boolean
    autoHeight?: boolean
}

const props = defineProps<Props>()

const slots = defineSlots<{
    pagination: () => any
}>()

const gridWrapRef = useTemplateRef<HTMLDivElement>('gridWrapRef')
const gridHeaderRef = useTemplateRef<HTMLDivElement>('gridHeaderRef')
const gridFooterRef = useTemplateRef<HTMLDivElement>('gridFooterRef')
const gridContentRef = useTemplateRef<HTMLDivElement>('gridContentRef')

const footerHeight = ref(0)

const gridContentHeight = ref(gridContentRef.value?.clientHeight || 0)

const handleResize = debounce(() => {
    gridContentHeight.value = gridContentRef.value?.clientHeight || 0
}, 300)

useResizeObserver(gridContentRef, () => {
    handleResize()
})

const dynamicColumns = computed<VxeGridPropTypes.Column[]>(() => {
    const renderColumns = (columns: ITableColumn[]): VxeGridPropTypes.Column[] => {
        return columns
            .filter((item) => !toValue(item.hidden))
            .map((item) => {
                item.align = item.align || 'center'
                item.showOverflow = true

                if (item.enum) {
                    return {
                        ...omit(item, ['enum', 'dict']),
                        type: 'html',
                        children: item.children ? renderColumns(toRaw(item.children)) : undefined,
                        formatter: ({ cellValue }) => {
                            const cur = item.dict?.find((d) => d.value === cellValue)
                            return `<span class="${cur?.className || ''}">${cur?.label || ''}</span>`
                        }
                    }
                } else {
                    return {
                        ...item,
                        children: item.children ? renderColumns(toRaw(item.children)) : undefined
                    }
                }
            })
    }
    return renderColumns(toRaw(props.columns))
})

const dynamicData = computed<Record<string, any>[]>(() => {
    return props.data || []
})

const dynamicOptions = computed<VxeTableProps>(() => {
    const minHeight = props.data ? (props.data?.length ? '0' : '200px') : '0'

    const options = {
        ...props.options
    }

    if (props.autoHeight) {
        options.maxHeight = gridContentHeight.value || 0
    }

    return {
        border: true,
        scrollbarConfig: {
            width: 16,
            height: 16
        },
        loading: props.loading,
        minHeight,
        ...options,
        rowConfig: {
            useKey: true,
            ...options?.rowConfig
        },
        columnConfig: {
            useKey: true,
            ...options?.columnConfig
        }
    }
})

const contentStyle = computed<StyleValue>(() => {
    return {
        maxHeight: `calc(100% - ${footerHeight.value || 0}px)`,
        height: 'auto'
    }
})

async function calcContentHeight() {
    await nextTick()
    footerHeight.value = gridFooterRef.value?.offsetHeight || 0
}

useResizeObserver(gridFooterRef, () => {
    if (gridFooterRef.value?.offsetHeight !== footerHeight.value) {
        calcContentHeight()
    }
})
</script>

<style scoped lang="scss">
.grid-wrap {
    height: 100%;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    .grid-header {
        min-height: 56px;
        display: flex;
        align-items: center;
    }
    .grid-body {
        flex: 1;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        .grid-content {
            flex: 1;
            overflow: auto;
        }
        .grid-footer {
            min-height: 70px;
            display: flex;
            align-items: center;
            justify-content: flex-end;
            padding-right: 35px;
            // padding-bottom: 20px;
            box-sizing: content-box;
            // background: linear-gradient(90deg, #d0def1 0%, #ecf2fb 100%);
        }
    }

    :deep(.dot) {
        position: relative;
        display: inline-block;
        line-height: 32px;
        padding-left: 14px;
        &::before {
            position: absolute;
            content: '';
            box-sizing: border-box;
            border-radius: 50%;
        }
        &::before {
            top: 12px;
            left: 0px;
            width: 8px;
            height: 8px;
        }
        &.dot-blue {
            color: #1655ad;
            &::before {
                background-color: #1655ad;
            }
        }
        &.dot-orange {
            &::before {
                background-color: #e6a23c;
            }
        }
        &.dot-gray {
            color: #999999;
            &::before {
                background-color: #999999;
            }
        }
        &.dot-red {
            color: #f56c6c;
            &::before {
                background-color: #f56c6c;
            }
        }
        &.dot-green {
            color: #4da79f;
            &::before {
                background-color: #4da79f;
            }
        }
    }
}
</style>
