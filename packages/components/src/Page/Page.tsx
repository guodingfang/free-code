import { defineComponent, computed } from 'vue';
import FreeRender from '../FreeRender';
import { usePageStore } from '@free-code/store';
import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';

const headerCss = css({
  flexShrink: 0,
});

export default defineComponent({
  setup(props, { slots }) {
    const pageStore = usePageStore();
    const pageProps = computed(() => pageStore.config?.props || {});
    const showSlotHeader = computed(() => pageProps.value.showSlotHeader !== false);

    return () => (
      <div
        id="page"
        class={css(cs.wid_100, cs.hei_100, cs.bs_bb)}
        style={{
          backgroundColor: 'var(--background-color)',
          color: 'var(--foreground-color)',
          ...(pageStore?.config?.style || {}),
        }}
      >
        {showSlotHeader.value && slots.header && <div class={headerCss}>{slots.header()}</div>}
        <FreeRender elements={pageStore.elements || []} />
      </div>
    );
  },
});
