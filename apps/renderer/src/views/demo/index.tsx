import { defineComponent } from 'vue';
import { css } from '@emotion/css';
import { RendererRoot } from '@free-code/renderer';
import { pageData } from '@free-code/mock';
import { cs } from '@free-code/utils/style';

export default defineComponent({
  setup() {
    const { elements, elementsMap, apis, variables, config } = pageData as any;

    return () => (
      <div class={css(cs.wid_100, cs.hei_100)}>
        <RendererRoot
          elements={elements}
          elementsMap={elementsMap}
          apis={apis}
          variables={variables}
          config={config}
        />
      </div>
    );
  },
});
