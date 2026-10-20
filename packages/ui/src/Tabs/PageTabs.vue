<template>
    <div class="page-tabs-container">
        <el-tabs v-model="modelValue" class="page-tabs" :before-leave="beforeLeave">
            <el-tab-pane v-for="item in props.pageList" :key="item.value" :name="item.value" lazy>
                <template #label>
                    <span class="page-tabs-item">{{ item.label }}</span>
                </template>
                <component
                    :is="item.component"
                    ref="componentRefs"
                    v-bind="{
                        'component-name': item.value,
                        ...(item.props || {})
                    }"
                ></component>
            </el-tab-pane>
        </el-tabs>
    </div>
</template>

<script setup lang="ts">
import { TabPaneName } from 'element-plus'
import { useTemplateRef } from 'vue'

defineOptions({
    name: 'Tabs'
})

interface Props {
    pageList: { label: string; value: string; component: any; props?: Record<string, any> }[]
}
const props = withDefaults(defineProps<Props>(), {})

const modelValue = defineModel<string>({
    default: ''
})

const componentRefs = useTemplateRef<Record<string, any>[]>('componentRefs')

const beforeLeave = (activeName: TabPaneName, oldActiveName: TabPaneName) => {
    componentRefs.value?.forEach((component, index) => {
        if (component?.$el?.getAttribute?.('component-name') === activeName) {
            componentRefs.value?.[index]?.handleActivated?.()
        } else if (component?.$el?.getAttribute?.('component-name') === oldActiveName) {
            componentRefs.value?.[index]?.handleDeactivated?.()
        }
    })
    return true
}
</script>

<style scoped lang="scss">
.page-tabs-container {
    height: 100%;
    .page-tabs {
        height: 100%;
        :deep(.sj-tabs__header) {
            height: var(--tabs-header-height);
            margin-bottom: 0px;
            // background: linear-gradient(90deg, #dfebf5 0%, #f0f5fd 100%);
            background: var(--background-color);
            border-radius: 10px 10px 0 0;
            border: 1px solid var(--border-color);
            border-bottom: none;
            // &.is-top {
            //     position: sticky;
            //     top: 0;
            //     z-index: 999;
            // }
            .sj-tabs__item {
                font-size: 16px;
                color: var(--foreground-color);
                height: var(--tabs-header-height);
                font-weight: 400;
                .page-tabs-item {
                    margin: 0 20px;
                }
                &.is-active {
                    color: var(--foreground-color-active);
                    font-weight: 500;
                }
            }
            .sj-tabs__nav-wrap::after {
                background-color: var(--border-color);
                height: 1px;
            }
            .sj-tabs__nav-prev,
            .sj-tabs__nav-next {
                height: 100%;
                display: flex;
                align-items: center;
                justify-content: center;
            }
        }
        :deep(.sj-tabs__content) {
            flex: 1;
            overflow: visible;
            .sj-tab-pane {
                height: 100%;
            }
        }
    }
}
</style>
