<script setup lang="ts">
import { useNav } from '@/layout/hooks/useNav';
import MdiKeyboardEsc from '@/assets/svg/keyboard_esc.svg?component';
import EnterOutlined from '@/assets/svg/enter_outlined.svg?component';
import ArrowUpLine from '~icons/lucide/chevron-up';
import ArrowDownLine from '~icons/lucide/chevron-down';

withDefaults(defineProps<{ total?: number }>(), {
  total: 0,
});

const { device } = useNav();
</script>

<template>
  <div class="search-footer text-foreground">
    <span class="search-footer-item">
      <EnterOutlined class="icon" />
      确认
    </span>
    <span class="search-footer-item">
      <IconifyIconOffline :icon="ArrowUpLine" class="icon" />
      <IconifyIconOffline :icon="ArrowDownLine" class="icon" />
      切换
    </span>
    <span class="search-footer-item">
      <MdiKeyboardEsc class="icon" />
      关闭
    </span>
    <p v-if="device !== 'mobile' && total > 0" class="search-footer-total">
      {{ `共 ${total} 项` }}
    </p>
  </div>
</template>

<style lang="scss" scoped>
.search-footer {
  display: flex;

  .search-footer-item {
    display: flex;
    align-items: center;
    margin-right: 14px;
    color: var(--foreground-color-secondary);
  }

  .icon {
    padding: 2px;
    margin-right: 3px;
    font-size: 20px;
    box-shadow:
      inset 0 -2px var(--border-color),
      inset 0 0 1px 1px var(--background-color-white),
      0 1px 2px 1px var(--border-color-light);
  }

  .search-footer-total {
    position: absolute;
    right: 20px;
  }
}
</style>
