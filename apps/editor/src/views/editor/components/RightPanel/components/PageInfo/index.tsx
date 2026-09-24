import { computed, defineComponent, onMounted, ref } from 'vue';
import { ElDescriptions, ElDescriptionsItem, ElOption, ElSelect, ElTag } from 'element-plus';
import { css } from '@emotion/css';
import { usePageStore } from '@free-code/store';
import type { SystemSettings, StyleSet } from '@free-code/types';
import { getSettings } from '@/api/system';
import { getStyleSetsByModule } from '@/api/styleSet';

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

const colorSwatch = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
});

const swatchBox = css({
  width: '16px',
  height: '16px',
  borderRadius: '3px',
  border: '1px solid var(--el-border-color)',
});

export default defineComponent({
  name: 'PageInfo',
  setup() {
    const pageStore = usePageStore();
    const systemSettings = ref<SystemSettings | null>(null);
    const styleSets = ref<StyleSet[]>([]);
    const activeStyleSetId = ref<string>('');

    const config = computed(() => pageStore.config.props);
    const pageStyle = computed(() => pageStore.config.style || {});

    const moduleName = computed(() => {
      const moduleId = pageStore.moduleId;
      if (!moduleId) return '—';
      const map: Record<string, string> = {
        mod_shanxi: '山西新能源',
        mod_shaanxi: '陕西新能源',
      };
      return map[moduleId] || moduleId;
    });

    /** 应用样式集 token 到页面根元素 */
    const applyTokens = (tokens: Record<string, string>) => {
      const root = document.documentElement;
      Object.entries(tokens).forEach(([key, value]) => {
        root.style.setProperty(key, value);
      });
    };

    /** 清除样式集 token */
    const clearTokens = () => {
      const root = document.documentElement;
      const tokenKeys = [
        '--primary-color',
        '--primary-color-foreground',
        '--foreground-color',
        '--foreground-color-secondary',
        '--foreground-color-emphasis',
        '--foreground-color-active',
        '--background-color',
        '--background-color-subtle',
        '--background-color-emphasis',
        '--background-color-glass',
        '--background-color-white',
        '--overlay-color',
        '--border-color',
        '--border-radius',
      ];
      tokenKeys.forEach((key) => root.style.removeProperty(key));
    };

    /** 切换样式集 */
    const onStyleSetChange = (id: string) => {
      activeStyleSetId.value = id;
      const selectedStyleSet = styleSets.value.find((styleSet) => styleSet.id === id);
      if (selectedStyleSet?.tokens) {
        applyTokens(selectedStyleSet.tokens);
      } else {
        clearTokens();
      }
    };

    onMounted(async () => {
      try {
        const response = await getSettings();
        if (response.code === 0) systemSettings.value = response.data;
      } catch {}

      if (pageStore.moduleId) {
        try {
          const response = await getStyleSetsByModule(pageStore.moduleId);
          if (response.code === 0) {
            styleSets.value = response.data;
            if (response.data.length > 0) {
              activeStyleSetId.value = response.data[0].id;
            }
          }
        } catch {}
      }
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
              {styleSets.value.length > 0 ? (
                <ElSelect
                  modelValue={activeStyleSetId.value}
                  onChange={onStyleSetChange}
                  size="small"
                  style={{ width: '100%' }}
                >
                  {styleSets.value.map((styleSet) => (
                    <ElOption key={styleSet.id} label={styleSet.name} value={styleSet.id} />
                  ))}
                </ElSelect>
              ) : (
                <span style={{ color: 'var(--el-text-color-placeholder)' }}>未配置</span>
              )}
            </ElDescriptionsItem>
            <ElDescriptionsItem label="主题色">
              <div class={colorSwatch}>
                <div class={swatchBox} style={{ background: config.value.theme || '#0051fc' }} />
                <span style={{ fontSize: '12px' }}>{config.value.theme || '#0051fc'}</span>
              </div>
            </ElDescriptionsItem>
            <ElDescriptionsItem label="文字颜色">
              <div class={colorSwatch}>
                <div class={swatchBox} style={{ background: pageStyle.value.color || '#1f2937' }} />
                <span style={{ fontSize: '12px' }}>{pageStyle.value.color || '#1f2937'}</span>
              </div>
            </ElDescriptionsItem>
            <ElDescriptionsItem label="背景色">
              <div class={colorSwatch}>
                <div class={swatchBox} style={{ background: pageStyle.value.backgroundColor || '#f0f2f5' }} />
                <span style={{ fontSize: '12px' }}>{pageStyle.value.backgroundColor || '#f0f2f5'}</span>
              </div>
            </ElDescriptionsItem>
            <ElDescriptionsItem label="内边距">
              <span style={{ fontSize: '12px', fontFamily: 'monospace' }}>{pageStyle.value.padding || '0'}</span>
            </ElDescriptionsItem>
          </ElDescriptions>
        </div>
      </div>
    );
  },
});
