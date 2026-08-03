import { defineComponent } from 'vue';
import { css } from '@emotion/css';
import { RendererRoot } from '@free-code/renderer';
import { pageData } from '@free-code/mock';
import { cs } from '@free-code/utils/style';

export default defineComponent({
  setup() {
    const { elements, elementsMap } = pageData as any;

    return () => (
      <div class={css(cs.wid_100, cs.hei_100)}>
        <RendererRoot elements={elements} elementsMap={elementsMap} />
      </div>
    );
  },
});
