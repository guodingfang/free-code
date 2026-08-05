<template>
    <div
        class="card-container"
        :class="{ 'glass-card': props.glassCard }"
        :style="{
            padding: props.padding,
            borderRadius: props.borderRadius,
            borderWidth: props.borderWidth
        }"
    >
        <div v-if="slots['header']" class="card-header">
            <div class="header-content">
                <div class="header-slot">
                    <slot name="header"></slot>
                </div>
                <div v-if="allowCollapse" class="collapse-btn" @click="handleCollapse">
                    <span>{{ collapse ? '展开' : '收起' }}</span>
                    <el-icon class="icon-collapse" :class="{ collapse }"><DArrowRight /></el-icon>
                </div>
            </div>

            <div v-if="props.showHeaderSplitLine && !hideHr" class="split-line">
                <div class="after"></div>
                <div class="content"></div>
                <div class="before before-1"></div>
                <div class="before before-2"></div>
                <div class="before before-3"></div>
            </div>
        </div>
        <div class="card-content" :style="{ maxHeight: maxContentHeight }" :class="{ collapse }">
            <slot></slot>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { DArrowRight } from '@element-plus/icons-vue'

const props = withDefaults(
    defineProps<{
        glassCard?: boolean
        padding?: string
        borderRadius?: string
        borderWidth?: string
        showHeaderSplitLine?: boolean
        allowCollapse?: boolean
        maxContentHeight?: string
    }>(),
    {
        glassCard: false,
        padding: '0',
        borderRadius: '10px',
        borderWidth: '1px',
        showHeaderSplitLine: false,
        allowCollapse: false,
        maxContentHeight: '1000px'
    }
)

const slots = defineSlots<{
    header: () => any
}>()

const collapse = ref(false)
const hideHr = ref(false)

const handleCollapse = () => {
    collapse.value = !collapse.value
    if (collapse.value) {
        setTimeout(() => {
            hideHr.value = true
        }, 250)
    } else {
        hideHr.value = false
    }
}
</script>

<style scoped lang="scss">
.card-container {
    background: var(--background-color);
    border: 1px solid var(--border-color);
    display: flex;
    flex-direction: column;
    &.glass-card {
        background: var(--background-color-glass);
        border: 1px solid var(--primary-color);
        padding: 20px;
        backdrop-filter: blur(10px);
    }
    .card-header {
        height: 56px;
        padding: 0 20px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        .header-content {
            flex: 1;
            display: flex;
            align-items: center;
            .header-slot {
                flex: 1;
                max-width: 100%;
            }
            .collapse-btn {
                display: flex;
                align-items: center;
                cursor: pointer;
                gap: 4px;
                font-size: 12px;
                color: var(--foreground-color);
                .icon-collapse {
                    transform: rotate(270deg);
                    &.collapse {
                        transform: rotate(90deg);
                    }
                }
            }
        }
        .split-line {
            display: flex;
            align-items: center;
            .after {
                width: 46px;
                height: 1px;
                background: var(--foreground-color-active);
            }
            .content {
                flex: 1;
                height: 1px;
                background-color: var(--border-color);
            }
            .before {
                width: 14px;
                height: 2px;
                margin-left: 4px;
                &.before-1 {
                    background-color: #d39156;
                }
                &.before-2 {
                    background-color: #608fce;
                }
                &.before-3 {
                    background-color: #81c4c5;
                }
            }
        }
    }
    .card-content {
        flex: 1;
        transition: max-height 0.3s ease-in-out;
        overflow: hidden;
        &.collapse {
            max-height: 0 !important;
            overflow: hidden;
        }
    }
}
</style>
