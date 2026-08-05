<template>
    <div class="table-grid-container">
        <vxe-grid
            class="table-grid"
            ref="vxeTableRef"
            :columns="columns"
            :data="tableData"
            v-bind="gridOptions"
            v-on="gridEvents"
        >
            <template v-for="item in flatColumns" :key="item.field" #[item.field]="slotProps">
                <slot :name="item.field" v-bind="slotProps"></slot>
            </template>
        </vxe-grid>
    </div>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import type {
    VxeGrid,
    VxeGridListeners,
    VxeGridPropTypes,
    VxeTableDefines,
    VxeTableProps,
    VxeTablePropTypes
} from 'vxe-table'

defineOptions({
    name: 'TableGrid'
})

interface Props {
    columns: VxeGridPropTypes.Column[]
    tableData?: VxeTablePropTypes.Data
    gridOptions?: Omit<VxeTableProps, 'Columns' | 'Data'>
    gridEvents?: VxeGridListeners
}

const { columns, tableData = [], gridOptions = {}, gridEvents = {} } = defineProps<Props>()

const vxeTableRef = useTemplateRef<InstanceType<typeof VxeGrid>>('vxeTableRef')

// 扁平化所有列，包括子列
const flatColumns = computed(() => {
    const result: VxeGridPropTypes.Column[] = []
    const flatten = (cols: VxeGridPropTypes.Column[]) => {
        cols.forEach((col) => {
            if (col.children && col.children.length > 0) {
                flatten(col.children)
            } else {
                result.push(col)
            }
        })
    }

    flatten(columns)
    return result
})

defineExpose({
    getTableRef() {
        return vxeTableRef.value
    },
    getFullData() {
        return vxeTableRef.value?.getFullData()
    },
    getCheckboxRecords() {
        return vxeTableRef.value?.getCheckboxRecords()
    },
    reloadData(data: VxeTablePropTypes.Data) {
        return vxeTableRef.value?.reloadData(data)
    },
    setMergeCells(mergeCells: VxeTableDefines.MergeOptions[]) {
        vxeTableRef.value?.setMergeCells(mergeCells)
    },
    reloadRequest() {
        vxeTableRef.value?.commitProxy('reload')
    },
    queryRequest() {
        vxeTableRef.value?.commitProxy('query')
    }
})
</script>

<style scoped lang="scss">
.table-grid-container {
    width: 100%;
    height: 100%;
    :deep(.table-grid) {
        height: 100%;
        .vxe-header--row {
            .vxe-cell {
                min-height: 40px !important;
            }
        }

        .vxe-cell--checkbox .vxe-checkbox--icon.vxe-table-icon-checkbox-unchecked {
            position: relative;
            &::before {
                opacity: 0;
            }
            &::after {
                content: '';
                position: absolute;
                left: 0;
                top: 0;
                width: 16px;
                height: 16px;
                // background-color: #ffffff;
                border: 1px solid var(--border-color);
                border-radius: 4px;
            }
            &:hover::after {
                border-color: var(--foreground-color-active);
            }
        }

        ::-webkit-scrollbar {
            width: 8px;
            height: 8px;
        }
        ::-webkit-scrollbar-thumb {
            border-radius: 2px;
        }

        ::-webkit-scrollbar-track,
        ::-webkit-scrollbar-corner {
            // background: linear-gradient(180deg, #ffffff 0%, #f0f6ff 100%);
        }
        ::-webkit-scrollbar-thumb {
            // background-color: #bfd1ef;
        }
        ::-webkit-scrollbar-thumb:hover,
        ::-webkit-scrollbar-thumb:active {
            // background-color: #bfd1ef;
        }
        .vxe-table--scroll-y-virtual {
            // width: 8px !important;
        }
        .vxe-table--scroll-x-virtual {
            // height: 8px !important;
        }
    }
}
</style>
