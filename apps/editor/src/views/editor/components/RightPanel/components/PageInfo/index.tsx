import { computed, defineComponent, onMounted, ref } from 'vue';
import { ElDescriptions, ElDescriptionsItem, ElTag } from 'element-plus';
import { css } from '@emotion/css';
import { usePageStore } from '@free-code/store';
import type { SystemSettings } from '@free-code/types';
import { getSettingsApi } from '@/api';
import PageStyleSetConfig from '@/components/PageStyleSetConfig';

const descClass = css`
  .el-descriptions__label {
    width: 80px !important;
    min-width: 80px !important;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const sectionTitle = css({
  fontSize: '13px',
  fontWeight: 600,
  marginBottom: '12px',
  color: 'var(--el-text-color-primary)',
});

export default defineComponent({
  name: 'PageInfo',
  setup() {
    const pageStore = usePageStore();
    const systemSettings = ref<SystemSettings | null>(null);

    // 模块名称随页面详情由后端返回（schema.moduleName）；没有就退回模块 ID
    const moduleName = computed(() => pageStore.moduleName || pageStore.moduleId || '—');

    onMounted(async () => {
      try {
        systemSettings.value = await getSettingsApi();
      } catch {}
    });

    return () => (
      <div class={css({ padding: '12px', height: '100%', overflow: 'auto' })}>
        {/* 页面信息 */}
        <div class={css({ marginBottom: '16px' })}>
          <div class={sectionTitle}>页面信息</div>
          <ElDescriptions column={1} border size="small" class={descClass}>
            <ElDescriptionsItem label="页面ID">
              <span style={{ fontSize: '12px', fontFamily: 'monospace' }}>{pageStore.pageId || '—'}</span>
            </ElDescriptionsItem>
            <ElDescriptionsItem label="页面名称">{pageStore.pageName || '—'}</ElDescriptionsItem>
            <ElDescriptionsItem label="所属模块">{moduleName.value}</ElDescriptionsItem>
            <ElDescriptionsItem label="模块ID">
              <span style={{ fontSize: '12px', fontFamily: 'monospace' }}>{pageStore.moduleId || '—'}</span>
            </ElDescriptionsItem>
          </ElDescriptions>
        </div>

        {/* 主题配置 */}
        <div class={css({ marginBottom: '16px' })}>
          <div class={sectionTitle}>主题配置</div>
          <ElDescriptions column={1} border size="small" class={descClass}>
            <ElDescriptionsItem label="站点名称">{systemSettings.value?.siteName || '—'}</ElDescriptionsItem>
            <ElDescriptionsItem label="系统主题">
              <ElTag size="small" type={systemSettings.value?.theme === 'dark' ? 'info' : 'success'}>
                {systemSettings.value?.theme === 'dark' ? '深色模式' : '浅色模式'}
              </ElTag>
            </ElDescriptionsItem>
            <ElDescriptionsItem label="默认语言">
              {systemSettings.value?.language === 'en-US' ? 'English' : '简体中文'}
            </ElDescriptionsItem>
            <ElDescriptionsItem label="样式集">
              <PageStyleSetConfig compact showHeader={false} />
            </ElDescriptionsItem>
          </ElDescriptions>
        </div>
      </div>
    );
  },
});
