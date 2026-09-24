import { defineComponent, computed, ref, onMounted, onUnmounted } from 'vue';
import {
  ElDescriptions,
  ElDescriptionsItem,
  ElTag,
  ElOption,
  ElSelect,
  ElInput,
  ElInputNumber,
  ElScrollbar,
} from 'element-plus';
import { css } from '@emotion/css';
import { usePageStore } from '@free-code/store';
import type { SystemSettings, StyleSet, RequestInterceptors } from '@free-code/types';
import { InterceptorConfigEntry } from '@free-code/ui';
import { getSettings } from '@/api/system';
import { getStyleSetsByModule } from '@/api/styleSet';
import { cs } from '@free-code/utils';

// 统一 label 宽度样式
const descClass = css`
  .el-descriptions__label {
    width: 80px !important;
    min-width: 80px !important;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

export default defineComponent({
  name: 'PageSetting',
  setup() {
    const pageStore = usePageStore();
    const systemSettings = ref<SystemSettings | null>(null);
    const styleSets = ref<StyleSet[]>([]);
    const activeStyleSetId = ref<string>('');

    const config = computed(() => pageStore.config.props);
    const pageStyle = computed(() => pageStore.config.style || {});
    const apis = computed(() => pageStore.apis || {});
    const variables = computed(() => pageStore.variables || []);
    const dicts = computed(() => pageStore.dicts || []);

    const moduleName = computed(() => {
      const moduleId = pageStore.moduleId;
      if (!moduleId) return '—';
      const map: Record<string, string> = {
        mod_shanxi: '山西新能源',
        mod_shaanxi: '陕西新能源',
      };
      return map[moduleId] || moduleId;
    });

    const envOptions = [
      { label: '默认', value: '' },
      { label: '测试环境 (stg)', value: 'stg' },
      { label: '预发布 (pre)', value: 'pre' },
      { label: '生产环境 (prd)', value: 'prd' },
    ];

    const updateConfig = (key: string, value: any) => {
      pageStore.setConfigProps({ [key]: value });
    };

    // 应用样式集 token 到页面根元素
    const applyTokens = (tokens: Record<string, string>) => {
      const root = document.documentElement;
      Object.entries(tokens).forEach(([key, value]) => {
        root.style.setProperty(key, value);
      });
    };

    // 清除样式集 token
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

    // 切换样式集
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

      // 加载模块关联的样式集
      if (pageStore.moduleId) {
        try {
          const response = await getStyleSetsByModule(pageStore.moduleId);
          if (response.code === 0) {
            styleSets.value = response.data;
            // 自动应用第一个样式集
            if (response.data.length > 0) {
              activeStyleSetId.value = response.data[0].id;
              // applyTokens(response.data[0].tokens || {});
            }
          }
        } catch {}
      }
    });

    // 离开设置面板时清除 token，避免影响其他页面
    onUnmounted(() => {
      // clearTokens();
    });

    return () => (
      <ElScrollbar class={css(cs.flex, cs.fd_c, cs.hei_100, cs.px_x3)}>
        {/* 页面信息 */}
        <div class={css({ marginBottom: '16px' })}>
          <div
            class={css({
              fontSize: '13px',
              fontWeight: 600,
              marginBottom: '12px',
              color: 'var(--el-text-color-primary)',
            })}
          >
            页面信息
          </div>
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
          <div
            class={css({
              fontSize: '13px',
              fontWeight: 600,
              marginBottom: '12px',
              color: 'var(--el-text-color-primary)',
            })}
          >
            主题配置
          </div>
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
              <div class={css({ display: 'flex', alignItems: 'center', gap: '8px' })}>
                <div
                  style={{
                    width: '16px',
                    height: '16px',
                    borderRadius: '3px',
                    background: config.value.theme || '#0051fc',
                    border: '1px solid var(--el-border-color)',
                  }}
                />
                <span style={{ fontSize: '12px' }}>{config.value.theme || '#0051fc'}</span>
              </div>
            </ElDescriptionsItem>
            <ElDescriptionsItem label="文字颜色">
              <div class={css({ display: 'flex', alignItems: 'center', gap: '8px' })}>
                <div
                  style={{
                    width: '16px',
                    height: '16px',
                    borderRadius: '3px',
                    background: pageStyle.value.color || '#1f2937',
                    border: '1px solid var(--el-border-color)',
                  }}
                />
                <span style={{ fontSize: '12px' }}>{pageStyle.value.color || '#1f2937'}</span>
              </div>
            </ElDescriptionsItem>
            <ElDescriptionsItem label="背景色">
              <div class={css({ display: 'flex', alignItems: 'center', gap: '8px' })}>
                <div
                  style={{
                    width: '16px',
                    height: '16px',
                    borderRadius: '3px',
                    background: pageStyle.value.backgroundColor || '#f0f2f5',
                    border: '1px solid var(--el-border-color)',
                  }}
                />
                <span style={{ fontSize: '12px' }}>{pageStyle.value.backgroundColor || '#f0f2f5'}</span>
              </div>
            </ElDescriptionsItem>
            <ElDescriptionsItem label="内边距">
              <span style={{ fontSize: '12px', fontFamily: 'monospace' }}>{pageStyle.value.padding || '0'}</span>
            </ElDescriptionsItem>
          </ElDescriptions>
        </div>

        {/* 环境配置（可编辑） */}
        <div class={css({ marginBottom: '16px' })}>
          <div
            class={css({
              fontSize: '13px',
              fontWeight: 600,
              marginBottom: '12px',
              color: 'var(--el-text-color-primary)',
            })}
          >
            环境配置
          </div>
          <ElDescriptions column={1} border size="small" class={descClass}>
            <ElDescriptionsItem label="当前环境">
              <ElSelect
                modelValue={config.value.env || ''}
                onChange={(value: string) => updateConfig('env', value)}
                size="small"
                style={{ width: '100%' }}
              >
                {envOptions.map((option) => (
                  <ElOption key={option.value} label={option.label} value={option.value} />
                ))}
              </ElSelect>
            </ElDescriptionsItem>
            <ElDescriptionsItem label="API前缀">
              <ElInput
                modelValue={config.value.apiPrefix || ''}
                onInput={(value: string) => updateConfig('apiPrefix', value)}
                placeholder="如 /gateway"
                size="small"
              />
            </ElDescriptionsItem>
            <ElDescriptionsItem label="请求超时">
              <ElInputNumber
                modelValue={config.value.timeout || 0}
                onChange={(value: number | undefined) => updateConfig('timeout', value || 0)}
                min={0}
                max={60000}
                step={1000}
                size="small"
                style={{ width: '100%' }}
              />
            </ElDescriptionsItem>
          </ElDescriptions>
        </div>

        {/* 页面级请求拦截器 */}
        <div class={css({ marginBottom: '16px' })}>
          <div
            class={css({
              fontSize: '13px',
              fontWeight: 600,
              marginBottom: '6px',
              color: 'var(--el-text-color-primary)',
            })}
          >
            页面级请求拦截器
          </div>
          <div
            class={css({
              fontSize: '12px',
              color: 'var(--el-text-color-secondary)',
              marginBottom: '8px',
              lineHeight: 1.6,
            })}
          >
            该层对本页全部接口数据源生效（各接口弹窗「拦截器」Tab 顶部洋葱视图可见整体生效链）。
          </div>
          <InterceptorConfigEntry
            modelValue={config.value.interceptors ?? null}
            onUpdate:modelValue={(value: RequestInterceptors | null) => updateConfig('interceptors', value)}
          />
        </div>

        {/* 数据接口 */}
        <div class={css({ marginBottom: '16px' })}>
          <div
            class={css({
              fontSize: '13px',
              fontWeight: 600,
              marginBottom: '12px',
              color: 'var(--el-text-color-primary)',
            })}
          >
            数据接口{' '}
            <ElTag size="small" type="info">
              {Object.keys(apis.value).length}
            </ElTag>
          </div>
          {Object.keys(apis.value).length > 0 ? (
            <ElDescriptions column={1} border size="small" class={descClass}>
              {Object.entries(apis.value).map(([id, api]) => (
                <ElDescriptionsItem key={id} label={api.name || id}>
                  <ElTag size="small" type={api.sourceType === 'api' ? 'success' : 'warning'}>
                    {api.sourceType === 'api' ? 'API' : '静态'}
                  </ElTag>
                </ElDescriptionsItem>
              ))}
            </ElDescriptions>
          ) : (
            <div style={{ color: 'var(--el-text-color-placeholder)', fontSize: '12px' }}>暂无数据接口</div>
          )}
        </div>

        {/* 页面变量 */}
        <div class={css({ marginBottom: '16px' })}>
          <div
            class={css({
              fontSize: '13px',
              fontWeight: 600,
              marginBottom: '12px',
              color: 'var(--el-text-color-primary)',
            })}
          >
            页面变量{' '}
            <ElTag size="small" type="info">
              {variables.value.length}
            </ElTag>
          </div>
          {variables.value.length > 0 ? (
            <ElDescriptions column={1} border size="small" class={descClass}>
              {variables.value.map((variable) => (
                <ElDescriptionsItem key={variable.name} label={variable.name}>
                  <div class={css({ display: 'flex', alignItems: 'center', gap: '6px' })}>
                    <ElTag size="small">{variable.type || 'string'}</ElTag>
                    <span style={{ fontSize: '12px' }}>{variable.defaultValue ?? '—'}</span>
                  </div>
                </ElDescriptionsItem>
              ))}
            </ElDescriptions>
          ) : (
            <div style={{ color: 'var(--el-text-color-placeholder)', fontSize: '12px' }}>暂无页面变量</div>
          )}
        </div>

        {/* 页面字典 */}
        <div class={css({ marginBottom: '16px' })}>
          <div
            class={css({
              fontSize: '13px',
              fontWeight: 600,
              marginBottom: '12px',
              color: 'var(--el-text-color-primary)',
            })}
          >
            页面字典{' '}
            <ElTag size="small" type="info">
              {dicts.value.length}
            </ElTag>
          </div>
          {dicts.value.length > 0 ? (
            <ElDescriptions column={1} border size="small" class={descClass}>
              {dicts.value.map((dict) => (
                <ElDescriptionsItem key={dict.dictType} label={dict.dictTypeName || dict.dictType}>
                  <span style={{ fontSize: '12px', fontFamily: 'monospace' }}>{dict.dictType}</span>
                </ElDescriptionsItem>
              ))}
            </ElDescriptions>
          ) : (
            <div style={{ color: 'var(--el-text-color-placeholder)', fontSize: '12px' }}>暂无页面字典</div>
          )}
        </div>
      </ElScrollbar>
    );
  },
});
