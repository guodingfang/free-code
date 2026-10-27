import { computed, defineComponent, onMounted, ref } from 'vue';
import { ElDescriptions, ElDescriptionsItem, ElScrollbar, ElTag } from 'element-plus';
import { usePageStore } from '@free-code/store';
import { SectionTitle } from '@free-code/ui';
import type { SystemSettings } from '@free-code/types';
import { getSettingsApi } from '@/api';
import PageStyleSetConfig from '@/components/PageStyleSetConfig';

const rootClass = 'px-4 pt-3 pb-5';

const monoClass = 'overflow-hidden font-mono text-ellipsis whitespace-nowrap';

const sectionClass = 'flex flex-col gap-2 mb-4 last:mb-0';

const styleSetFieldClass = 'flex flex-col gap-1.5';

const fieldLabelClass = 'text-[12px] leading-4 text-foreground-secondary';

export default defineComponent({
  name: 'PageInfo',
  setup() {
    const pageStore = usePageStore();
    const systemSettings = ref<SystemSettings | null>(null);

    // 模块名称来自 modules/detail（页面详情不再带模块数据）；没有就退回模块 ID
    const moduleName = computed(() => pageStore.moduleName || pageStore.moduleId || '—');

    onMounted(async () => {
      try {
        systemSettings.value = await getSettingsApi();
      } catch {}
    });

    return () => (
      <ElScrollbar class="h-full">
        <div class={rootClass}>
          {/* 页面信息 */}
          <div class={sectionClass}>
            <SectionTitle>页面信息</SectionTitle>
            <ElDescriptions column={1} border size="small">
              <ElDescriptionsItem label="页面ID">
                <span class={monoClass}>{pageStore.pageId || '—'}</span>
              </ElDescriptionsItem>
              <ElDescriptionsItem label="页面名称">{pageStore.pageName || '—'}</ElDescriptionsItem>
              <ElDescriptionsItem label="所属模块">{moduleName.value}</ElDescriptionsItem>
              <ElDescriptionsItem label="模块ID">
                <span class={monoClass}>{pageStore.moduleId || '—'}</span>
              </ElDescriptionsItem>
            </ElDescriptions>
          </div>

          {/* 主题配置 */}
          <div class={sectionClass}>
            <SectionTitle>主题配置</SectionTitle>
            <ElDescriptions column={1} border size="small">
              <ElDescriptionsItem label="站点名称">{systemSettings.value?.siteName || '—'}</ElDescriptionsItem>
              <ElDescriptionsItem label="系统主题">
                <ElTag size="small" type={systemSettings.value?.theme === 'dark' ? 'info' : 'success'}>
                  {systemSettings.value?.theme === 'dark' ? '深色模式' : '浅色模式'}
                </ElTag>
              </ElDescriptionsItem>
              <ElDescriptionsItem label="默认语言">
                {systemSettings.value?.language === 'en-US' ? 'English' : '简体中文'}
              </ElDescriptionsItem>
            </ElDescriptions>
            {/* 样式集是三态 + 有序列表，放描述表格的一格里会挤成一团，单独占整行 */}
            <div class={styleSetFieldClass}>
              <span class={fieldLabelClass}>样式集</span>
              <PageStyleSetConfig compact showHeader={false} />
            </div>
          </div>
        </div>
      </ElScrollbar>
    );
  },
});
