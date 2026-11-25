import { computed, defineComponent } from 'vue';
import { ElDescriptions, ElDescriptionsItem, ElScrollbar, ElTag } from 'element-plus';
import { SectionTitle } from '@free-code/ui';
import { compositeElementCount, currentComposite } from '@/composables/compositeEditing';

const rootClass = 'px-4 pt-3 pb-5';

const monoClass = 'overflow-hidden font-mono text-ellipsis whitespace-nowrap';

const sectionClass = 'flex flex-col gap-2 mb-4 last:mb-0';

const hintClass = 'rounded-lg border border-dashed border-border-light bg-background-subtle px-3 py-2.5';

/**
 * 组合组件内容编辑时的右栏身份：没有选中组件就展示资产信息，
 * 页面信息 / 页面样式这一类内容不参与 content 落库，不能出现。
 */
export default defineComponent({
  name: 'CompositeAssetInfo',
  setup() {
    const component = currentComposite;
    const elementCount = computed(() => compositeElementCount.value);
    const emptyContent = computed(() => !(component.value?.content?.elements || []).length);

    return () => (
      <ElScrollbar class="h-full">
        <div class={rootClass}>
          <div class={sectionClass}>
            <SectionTitle>组件信息</SectionTitle>
            <ElDescriptions column={1} border size="small">
              <ElDescriptionsItem label="名称">{component.value?.name || '—'}</ElDescriptionsItem>
              <ElDescriptionsItem label="编码">
                <span class={monoClass}>{component.value?.code || '—'}</span>
              </ElDescriptionsItem>
              <ElDescriptionsItem label="组件数">{elementCount.value}</ElDescriptionsItem>
              <ElDescriptionsItem label="状态">
                <ElTag size="small" type={component.value?.status === 1 ? 'success' : 'info'}>
                  {component.value?.status === 1 ? '启用' : '未启用'}
                </ElTag>
              </ElDescriptionsItem>
              <ElDescriptionsItem label="更新时间">{component.value?.updatedAt || '—'}</ElDescriptionsItem>
            </ElDescriptions>
          </div>

          <div class={hintClass}>
            <div class="text-[12px] font-medium text-foreground-emphasis">编辑的是组件资产内容</div>
            <div class="mt-1 text-[11.5px] leading-4 text-foreground-secondary">
              保存后写回组件 content，之后拖入画布的是新结构；页面里已插入的实例各自是副本，不会跟着变。
            </div>
            {emptyContent.value ? (
              <div class="mt-1.5 text-[11.5px] leading-4 text-warning">
                该资产还没有内容快照：当前是空画布，保存会把这套结构写入资产。
              </div>
            ) : null}
          </div>
        </div>
      </ElScrollbar>
    );
  },
});
