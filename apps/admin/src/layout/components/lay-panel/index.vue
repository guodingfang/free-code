<script setup lang="ts">
import { emitter } from '@/utils/mitt';
import { onClickOutside } from '@vueuse/core';
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useDataThemeChange } from '@/layout/hooks/useDataThemeChange';
import CloseIcon from '~icons/lucide/x';

const target = ref(null);
const show = ref<boolean>(false);

const iconClass = computed(() => {
  return [
    'w-[28px]',
    'h-[28px]',
    'flex',
    'justify-center',
    'items-center',
    'outline-hidden',
    'rounded-[6px]',
    'cursor-pointer',
    'transition-colors',
    'hover:bg-background-hover',
  ];
});

const { onReset } = useDataThemeChange();

onClickOutside(target, (event: any) => {
  if (event.clientX > target.value.offsetLeft) return;
  show.value = false;
});

onMounted(() => {
  emitter.on('openPanel', () => {
    show.value = true;
  });
});

onBeforeUnmount(() => {
  // 解绑`openPanel`公共事件，防止多次触发
  emitter.off('openPanel');
});
</script>

<template>
  <div :class="{ show }">
    <div class="right-panel-background" />
    <div ref="target" class="right-panel bg-bg_color">
      <div class="panel-header">
        <h4 class="text-foreground-emphasis">系统配置</h4>
        <span
          v-tippy="{
            content: '关闭配置',
            placement: 'bottom-start',
            zIndex: 41000,
          }"
          :class="iconClass"
        >
          <IconifyIconOffline
            class="text-foreground"
            width="18px"
            height="18px"
            :icon="CloseIcon"
            @click="show = !show"
          />
        </span>
      </div>
      <el-scrollbar>
        <slot />
      </el-scrollbar>

      <div class="panel-footer">
        <el-button
          v-tippy="{
            content: '清空缓存并返回登录页',
            placement: 'left-start',
            zIndex: 41000,
          }"
          type="danger"
          text
          bg
          size="small"
          @click="onReset"
        >
          清空缓存
        </el-button>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
:deep(.el-scrollbar) {
  height: calc(100vh - 112px);
}

.right-panel-background {
  position: fixed;
  top: 0;
  left: 0;
  z-index: -1;
  background: rgb(0 0 0 / 20%);
  opacity: 0;
  transition: opacity 0.3s cubic-bezier(0.7, 0.3, 0.1, 1);
}

.right-panel {
  position: fixed;
  top: 0;
  right: 0;
  z-index: 40000;
  width: 100%;
  max-width: 300px;
  border-left: 1px solid var(--border-color-light);
  box-shadow: var(--shadow-lg);
  transform: translate(100%);
  transition: all 0.25s cubic-bezier(0.7, 0.3, 0.1, 1);
}

.show {
  transition: all 0.3s cubic-bezier(0.7, 0.3, 0.1, 1);

  .right-panel-background {
    z-index: 20000;
    width: 100%;
    height: 100%;
    opacity: 1;
  }

  .right-panel {
    transform: translate(0);
  }
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 56px;
  padding: 0 16px 0 20px;
  border-bottom: 1px solid var(--border-color-light);

  h4 {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    line-height: 1;
  }
}

.panel-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  height: 56px;
  padding: 0 16px;
  border-top: 1px solid var(--border-color-light);
}
</style>
