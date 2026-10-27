import { defineComponent, computed } from 'vue';
import { ElDescriptions, ElDescriptionsItem, ElOption, ElScrollbar, ElSelect } from 'element-plus';
import { resolveActiveEnv, useDataStore, usePageStore } from '@free-code/store';
import { ENV_KEYS, ENV_LABELS, isEnvKey, type RequestInterceptors } from '@free-code/types';
import { InterceptorConfigEntry, SectionTitle } from '@free-code/ui';
import PageStyleSetConfig from '@/components/PageStyleSetConfig';

/**
 * 左侧「设置」面板。
 *
 * 左栏最窄只有 310px（还要扣掉左侧 tab 栏）：只读的页面信息与右侧面板保持一致，用 bordered 的
 * ElDescriptions；可编辑字段仍用「标签在上、控件在下」的竖排布局 —— 80px 的标签列放表单控件会太挤。
 *
 * 只保留编辑页面时真正要改的东西：
 * - 页面信息（名称 / 归属模块）
 * - 页面样式（样式集三态配置，token 由样式集统一管理）
 * - 环境配置（只有「当前环境」可切换；前缀 / 地址 / 超时 / 请求头来自模块，只读）
 * - 页面级请求拦截器
 *
 * 已移除：站点名称 / 系统主题 / 默认语言（系统级只读信息）、主题色 / 文字颜色 / 背景色 / 内边距
 * （页面外观统一走样式集与设计 token）、数据接口 / 页面变量 / 页面字典（左栏有各自的 tab，不重复展示）。
 */
const rootClass =
  'flex flex-col pb-5 [&>div+div]:mt-4 [&>div+div]:pt-4 [&>div+div]:border-t [&>div+div]:border-border-light';

const sectionClass = 'flex flex-col gap-2.5 min-w-0 py-3';

const fieldClass = 'flex flex-col gap-1 min-w-0';

const fieldLabelClass = 'text-[12px] leading-4 text-foreground-secondary';

const monoClass = 'font-mono text-[12px] break-all';

const hintClass = 'text-[12px] leading-[1.6] text-foreground-secondary';

export default defineComponent({
  name: 'PageSetting',
  setup() {
    const pageStore = usePageStore();
    const dataStore = useDataStore();

    const config = computed(() => pageStore.config.props);

    // 模块名称来自 modules/detail（页面详情不再带模块数据）；没有就退回模块 ID
    const moduleName = computed(() => pageStore.moduleName || pageStore.moduleId || '—');

    /** 当前生效环境：页面显式选择 > 构建期 VITE_ENV > dev（与发请求时的口径一致） */
    const activeEnv = computed(() => resolveActiveEnv(config.value.env));

    /**
     * 当前环境对应的模块配置（GET /modules/detail 的 envs）。
     * 无归属模块 / 当前环境没配 → undefined，请求退回页面级 apiPrefix / 超时（过去的行为）。
     */
    const moduleEnv = computed(() => {
      const moduleId = pageStore.moduleId ? String(pageStore.moduleId) : '';
      const env = activeEnv.value;
      if (!moduleId || !isEnvKey(env)) return undefined;
      return dataStore.moduleEnvs[moduleId]?.[env];
    });

    const headerText = computed(() => {
      const headers = moduleEnv.value?.headers;
      return headers && Object.keys(headers).length ? JSON.stringify(headers) : '';
    });

    const envOptions = [
      { label: '默认（跟随构建环境）', value: '' },
      ...ENV_KEYS.map((env) => ({ label: `${ENV_LABELS[env]} (${env})`, value: env })),
    ];

    const updateConfig = (key: string, value: any) => {
      pageStore.setConfigProps({ [key]: value });
    };

    return () => (
      <ElScrollbar class="flex flex-col h-full">
        <div class="px-3">
          <div class={rootClass}>
            {/* 页面信息（只读，样式与右侧面板「页面信息」一致） */}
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

            {/* 页面样式集 */}
            <div class={sectionClass}>
              <SectionTitle>页面样式</SectionTitle>
              <PageStyleSetConfig compact showHeader={false} />
            </div>

            {/* 环境配置：只有环境可切换，其余参数是模块侧配置的只读展示 */}
            <div class={sectionClass}>
              <SectionTitle>环境配置</SectionTitle>
              <div class={fieldClass}>
                <span class={fieldLabelClass}>当前环境</span>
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
              </div>
              <div class={hintClass}>
                {pageStore.moduleId
                  ? `以下参数来自「${moduleName.value}」的模块环境配置，只读；修改请到管理端模块管理。`
                  : '页面未归属模块，没有可展示的环境配置。'}
              </div>
              <ElDescriptions column={1} border size="small">
                <ElDescriptionsItem label="API 前缀">
                  {moduleEnv.value?.apiPrefix ? <span class={monoClass}>{moduleEnv.value.apiPrefix}</span> : '—'}
                </ElDescriptionsItem>
                <ElDescriptionsItem label="基础地址">
                  {moduleEnv.value?.baseUrl ? <span class={monoClass}>{moduleEnv.value.baseUrl}</span> : '—'}
                </ElDescriptionsItem>
                <ElDescriptionsItem label="请求超时">
                  {moduleEnv.value?.timeout ? `${moduleEnv.value.timeout} ms` : '—'}
                </ElDescriptionsItem>
                <ElDescriptionsItem label="请求头">
                  {headerText.value ? <span class={monoClass}>{headerText.value}</span> : '—'}
                </ElDescriptionsItem>
              </ElDescriptions>
              {moduleEnv.value?.apiPrefix && moduleEnv.value?.baseUrl ? (
                <div class={hintClass}>
                  接口地址以 <span class={monoClass}>{moduleEnv.value.apiPrefix}</span> 开头时，将映射到{' '}
                  <span class={monoClass}>{moduleEnv.value.baseUrl}</span>。
                </div>
              ) : null}
            </div>

            {/* 页面级请求拦截器 */}
            <div class={sectionClass}>
              <SectionTitle>页面级请求拦截器</SectionTitle>
              <div class={hintClass}>对本页全部接口生效，整体生效链见接口弹窗的「拦截器」Tab。</div>
              <InterceptorConfigEntry
                compact
                modelValue={config.value.interceptors ?? null}
                onUpdate:modelValue={(value: RequestInterceptors | null) => updateConfig('interceptors', value)}
              />
            </div>
          </div>
        </div>
      </ElScrollbar>
    );
  },
});
