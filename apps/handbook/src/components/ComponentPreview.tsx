import { computed, defineComponent, PropType } from 'vue';
import { RendererRoot } from '@free-code/renderer';
import { buildDemoModel } from '@/catalog/demo';

/**
 * 预览：把组件默认配置（或手册里临时改过的配置）拼成一份最小 PageSchema，
 * 交给真正的 RendererRoot 渲染——手册展示的就是运行时渲染链路本身。
 */
export default defineComponent({
  name: 'ComponentPreview',
  props: {
    type: { type: String, required: true },
    title: { type: String, default: '' },
    config: { type: Object as PropType<Record<string, any>>, required: true },
  },
  setup(props) {
    const model = computed(() => buildDemoModel(props.type, props.title, props.config));
    return () => (
      <div class="w-full min-h-[220px]">
        <RendererRoot
          key={props.type}
          elements={model.value.elements}
          elementsMap={model.value.elementsMap}
          applyThemeToRoot={false}
        />
      </div>
    );
  },
});
