import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { useRouter } from 'vue-router';
import { ElTag, ElTooltip } from 'element-plus';
import type { PageMeta } from '@free-code/types';
import SquarePen from '~icons/lucide/square-pen';
import EmptyState from '@/components/EmptyState';
import { openEditor } from '@/utils/open';
import { formatRelativeTime } from '@/utils/time';
import { cn } from '@/utils/cn';
import { STATUS_LABEL, STATUS_TAG } from '@/views/pages/constants';
import PanelCard from './PanelCard';
import { listClass, listMetaClass, listRowClass, listTimeClass, listTitleClass, rowActionClass } from '../styles';

/**
 * 最近更新的页面。
 *
 * 后台最常用的动作是「接着改某个页面」，所以这里给的是**可以直接进编辑器**的入口：
 * 点行尾的笔形图标走 `openEditor`（带票据，打开即登录），不必先回列表再找。
 */
export default defineComponent({
  name: 'DashboardRecentPages',
  props: {
    pages: { type: Array as PropType<PageMeta[]>, default: () => [] },
    loading: { type: Boolean, default: false },
  },
  setup(props) {
    const router = useRouter();

    return () => (
      <PanelCard
        title="最近更新的页面"
        desc="按更新时间倒序，点右侧图标可直接进入编辑器"
        actionText="全部页面"
        onAction={() => router.push('/admin/pages')}
      >
        {props.pages.length ? (
          <div class={listClass}>
            {props.pages.map((page) => (
              <div key={page.id} class={listRowClass}>
                <span class={listTitleClass} title={page.name}>
                  {page.name}
                </span>
                <ElTag class="shrink-0" size="small" type={STATUS_TAG[page.status] as any}>
                  {STATUS_LABEL[page.status] || page.status}
                </ElTag>
                <span class={cn(listMetaClass, 'hidden w-20 truncate md:block')}>{page.moduleName || '未归属'}</span>
                <span class={cn(listTimeClass, 'w-18')}>{formatRelativeTime(page.updatedAt)}</span>
                <ElTooltip content="在编辑器中打开" placement="top">
                  <button type="button" class={rowActionClass} onClick={() => openEditor(page.id)}>
                    <SquarePen class="size-3.5" />
                  </button>
                </ElTooltip>
              </div>
            ))}
          </div>
        ) : props.loading ? null : (
          <EmptyState description="暂无页面" hint="新建页面后会出现在这里" />
        )}
      </PanelCard>
    );
  },
});
