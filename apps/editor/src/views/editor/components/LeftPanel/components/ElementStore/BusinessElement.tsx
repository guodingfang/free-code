import { defineComponent, onMounted } from 'vue';
import { ElScrollbar } from 'element-plus';
import { PanelEmpty } from '@free-code/ui';
import DragElementItem from './DragElementItem';
import { usePublishedComponents } from '@/composables/usePublishedComponents';

/** 组件方块两列排布，与基础组件面板一致 */
const contentGridClass = 'grid grid-cols-2 gap-2 px-3 py-2.5';

/**
 * 业务组件面板：schema 描述符在前端业务组件包里，这里只按 `code` 拖入（element.type = code）。
 * 不能用 content：业务组件的 content 恒为空，那是组合组件的内容字段。
 */
export default defineComponent({
  name: 'BusinessElement',
  setup() {
    const { list, loading, load } = usePublishedComponents('business');

    onMounted(() => {
      // 传输层错误已由 errorMessageResponseInterceptor 提示，面板退回空状态
      void load().catch(() => undefined);
    });

    return () => (
      <ElScrollbar class="h-full">
        {loading.value ? (
          <PanelEmpty icon="lucide:loader-circle" title="加载中…" hint="正在获取已发布的业务组件" />
        ) : list.value.length === 0 ? (
          <PanelEmpty
            icon="lucide:component"
            title="暂无已发布的业务组件"
            hint="由前端业务组件包注册后在组件管理中启用"
          />
        ) : (
          <div class={contentGridClass}>
            {list.value.map((asset) => (
              <DragElementItem key={asset.id} type={asset.code} name={asset.name} icon={asset.icon || 'lucide:box'} />
            ))}
          </div>
        )}
      </ElScrollbar>
    );
  },
});
