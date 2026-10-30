import { computed, defineComponent, ref, watch } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import { ThemeProvider } from '@free-code/ui/src/Themes/ThemeProvider';
import { RenderIcon } from '@free-code/icons';
import Sidebar from './layout/Sidebar';
import { findComponent } from './catalog';

const iconButtonClass =
  'inline-flex items-center justify-center w-8 h-8 rounded-md border-0 bg-transparent text-foreground-secondary cursor-pointer transition-colors duration-150 hover:bg-background-hover hover:text-foreground-emphasis';

export default defineComponent({
  name: 'HandbookApp',
  setup() {
    const route = useRoute();
    const mode = ref<'light' | 'dark'>('light');
    const mainRef = ref<HTMLElement>();

    // 组件页共用同一个滚动容器，切换组件时回到顶部
    watch(
      () => route.fullPath,
      () => {
        if (mainRef.value) mainRef.value.scrollTop = 0;
      },
    );

    // html.dark 供 EP 与原生控件切换 color-scheme；token 值由 ThemeProvider 写进 <html>
    watch(mode, (value) => document.documentElement.classList.toggle('dark', value === 'dark'), { immediate: true });

    const breadcrumb = computed(() => {
      const component = route.name === 'component' ? findComponent(String(route.params.type)) : undefined;
      return component ? `${component.groupTitle} / ${component.title}` : '全部组件';
    });

    return () => (
      <ThemeProvider mode={mode.value} applyToRoot>
        <div class="h-full flex">
          <Sidebar />
          <div class="flex-1 min-w-0 flex flex-col">
            <header class="h-14 shrink-0 flex items-center gap-3 px-6 border-b border-border-light bg-background">
              <span class="text-[12.5px] text-foreground-secondary">{breadcrumb.value}</span>
              <span class="flex-1" />
              <button
                type="button"
                class={iconButtonClass}
                title={mode.value === 'light' ? '切换到深色' : '切换到浅色'}
                onClick={() => (mode.value = mode.value === 'light' ? 'dark' : 'light')}
              >
                <RenderIcon icon={mode.value === 'light' ? 'lucide:moon' : 'lucide:sun'} size={15} />
              </button>
            </header>
            <main ref={mainRef} class="flex-1 min-h-0 overflow-y-auto">
              <RouterView />
            </main>
          </div>
        </div>
      </ThemeProvider>
    );
  },
});
