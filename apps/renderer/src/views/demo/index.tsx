import { defineComponent, onMounted, ref } from 'vue';
import { css } from '@emotion/css';
import { useRoute } from 'vue-router';
import { RendererRoot } from '@free-code/renderer';
import * as pageApi from '@/api/page';
import { cs } from '@free-code/utils/style';

export default defineComponent({
  setup() {
    const route = useRoute();
    const page = ref<any>(null);

    onMounted(async () => {
      const pageId = route.query.pageId as string | undefined;
      if (pageId) {
        const res = await pageApi.getPage(pageId);
        if (res.code === 0 && res.data) {
          page.value = res.data;
          // 预览访问计入看板统计（mock server 内自增）
          pageApi.trackVisit().catch(() => undefined);
          return;
        }
      }
      // 无 pageId（演示模式）：从 mock-server 拉演示页面
      const demo = await pageApi.getDemoPage();
      if (demo.code === 0 && demo.data) page.value = demo.data;
    });

    return () => {
      const p = page.value;
      if (!p) {
        return <div class={css(cs.wid_100, cs.hei_100)} />;
      }
      return (
        <div class={css(cs.wid_100, cs.hei_100)}>
          <RendererRoot elements={p.elements} elementsMap={p.elementsMap} apis={p.apis} variables={p.variables} config={p.config} />
        </div>
      );
    };
  },
});
