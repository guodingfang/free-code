import { defineComponent } from 'vue';
import FreeRender from '../FreeRender';
import { usePageStore } from '@free-code/store';
import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';
import { ElButton } from 'element-plus';

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    return () => (
      <div id="page" class={css(cs.wid_100, cs.hei_100, cs.bs_bb, cs.bgc_White, pageStore?.config?.style)}>
        <FreeRender elements={pageStore.elements || []} />
      </div>
    );
  },
});
