<template>
    <div class="panel-title">
        <!-- <img class="arrow-icon" src="@/assets/images/arrow-icon.png" alt="" /> -->
        <div class="left-line"></div>
        <div class="panel-title-text">{{ title }}</div>
    </div>
</template>

<script setup lang="ts">
withDefaults(
    defineProps<{
        title: string
    }>(),
    {
        title: ''
    }
)
</script>

<style scoped lang="scss">
.panel-title {
    display: flex;
    align-items: center;
    gap: 10px;
    .arrow-icon {
        width: 13px;
        height: 12px;
    }
    .left-line {
        height: 18px;
        width: 3px;
        background-color: var(--foreground-color-active);
    }
    .panel-title-text {
        font-weight: 600;
        color: var(--foreground-color-active);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }
}
</style>
