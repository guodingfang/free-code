import { defineComponent, computed, h, ref, watch } from 'vue';
import {
  ElButton,
  ElDescriptions,
  ElDescriptionsItem,
  ElInput,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElRadioButton,
  ElRadioGroup,
  ElScrollbar,
  ElSelect,
  ElSwitch,
} from 'element-plus';
import { resolveActiveEnv, useDataStore, usePageStore } from '@free-code/store';
import {
  DEFAULT_MICRO_APP_NAME,
  ENV_KEYS,
  ENV_LABELS,
  isEnvKey,
  resolveLoadingPlaceholderConfig,
  resolveMicroAppConfig,
  resolveRuntimeMockConfig,
  resolveRuntimeSortConfig,
  type LoadingPlaceholderConfig,
  type LoadingPlaceholderMode,
  type MicroAppThemeMode,
  type PageMicroAppConfig,
  type PageRuntimeSortConfig,
  type RequestInterceptors,
  type RuntimeSortScope,
} from '@free-code/types';
import { buildPagePathUrl, checkPagePath } from '@free-code/utils';
import { InterceptorConfigEntry, JsonViewer, copyText } from '@free-code/ui';
import { cn } from '@/utils/cn';
import PageStyleSetConfig from '@/components/PageStyleSetConfig';
import { CollapsibleSection } from '../../../RightPanel/components/common';

/**
 * 左栏设置面板：只读信息用 ElDescriptions，可编辑字段标签在上竖排。
 */
const rootClass = 'flex flex-col pb-5';

const sectionClass = 'flex flex-col gap-2.5 min-w-0 px-3 py-3';
const sectionOwnerKey = 'pageSetting';

const fieldClass = 'flex flex-col gap-1 min-w-0';

const fieldLabelClass = 'text-[12px] leading-4 text-foreground-secondary';

const monoClass = 'font-mono text-[12px] break-all';

const hintClass = 'text-[12px] leading-[1.6] text-foreground-secondary';
const errorClass = 'text-[12px] leading-4 text-danger';

export default defineComponent({
  name: 'PageSetting',
  setup() {
    const pageStore = usePageStore();
    const dataStore = useDataStore();

    const config = computed(() => pageStore.config.props);

    // 页面开关只决定「允许 / 拒绝挂载」；入口地址、应用名与允许来源都属于部署层。
    const microApp = computed(() => resolveMicroAppConfig(pageStore.config));
    /** 子应用部署根：乾坤 entry 指向它，页面由 <前缀>/<pageId> 路由决定 */
    const microOrigin = computed(() => {
      const configured = (import.meta.env.VITE_MICRO_URL as string | undefined)?.trim();
      const origin =
        configured || (import.meta.env.VITE_RENDERER_URL as string | undefined)?.trim() || 'http://localhost:9542';
      return origin.replace(/\/+$/, '');
    });
    const microEntry = computed(() => `${microOrigin.value}/`);
    const pageMicroEntry = computed(() => `${microOrigin.value}/${pageStore.pageId || '{页面ID}'}/`);
    const registrationSnippet = computed(() =>
      [
        '// 父应用注册；父应用路由需接受 <activeRule>/<pageId> 并渲染容器',
        '{',
        `  name: '${DEFAULT_MICRO_APP_NAME}',`,
        `  entry: '${microEntry.value}',`,
        "  container: '#subApp',",
        "  activeRule: '/free-code-renderer',",
        '  props: {},',
        '}',
        `// 访问：<父应用地址>/free-code-renderer/${pageStore.pageId || '{页面ID}'}/`,
      ].join('\n'),
    );
    const updateMicroApp = (partial: Partial<PageMicroAppConfig>) => {
      pageStore.setMicroAppConfig(partial);
    };

    /** 访客排序开关；缺省视为关闭，存量页面不需要迁移 */
    const runtimeSort = computed(() => resolveRuntimeSortConfig(config.value));
    const updateRuntimeSort = (partial: Partial<PageRuntimeSortConfig>) => {
      updateConfig('runtimeSort', { ...runtimeSort.value, ...partial });
    };
    const runtimeMock = computed(() => resolveRuntimeMockConfig(config.value));
    const updateRuntimeMock = (partial: Partial<{ enabled: boolean }>) => {
      updateConfig('runtimeMock', { ...runtimeMock.value, ...partial });
    };
    const loadingPlaceholder = computed(() => resolveLoadingPlaceholderConfig(config.value));
    const updateLoadingPlaceholder = (partial: Partial<LoadingPlaceholderConfig>) => {
      updateConfig('loadingPlaceholder', { ...(config.value.loadingPlaceholder || {}), ...partial });
    };

    const copyRegistration = async () => {
      if (await copyText(registrationSnippet.value)) {
        ElMessage.success('已复制接入代码');
        return;
      }
      // 内网 http 下 Clipboard API 不可用，execCommand 也可能被策略禁用：摊开代码让用户手动选中
      ElMessageBox.alert(
        h(
          'pre',
          {
            style: {
              margin: '0',
              padding: '12px',
              maxHeight: '240px',
              overflow: 'auto',
              border: '1px solid var(--border-color-light)',
              borderRadius: '4px',
              background: 'var(--background-color-subtle)',
              color: 'var(--foreground-color)',
              fontSize: '12px',
              lineHeight: '1.6',
              whiteSpace: 'pre-wrap',
              userSelect: 'text',
            },
          },
          registrationSnippet.value,
        ),
        '请手动复制接入代码',
        { confirmButtonText: '知道了' },
      );
    };

    // 模块名称来自 modules/detail（页面详情不再带模块数据）；没有就退回模块 ID
    const moduleName = computed(() => pageStore.moduleName || pageStore.moduleId || '—');

    /** 当前生效环境：页面显式选择 > 构建期 VITE_ENV > dev（与发请求时的口径一致） */
    const activeEnv = computed(() => resolveActiveEnv(config.value.env));

    /**
     * 当前环境的模块配置；无归属模块或当前环境未配置时退回页面级 apiPrefix / 超时。
     */
    const moduleEnv = computed(() => {
      const moduleId = pageStore.moduleId ? String(pageStore.moduleId) : '';
      const env = activeEnv.value;
      if (!moduleId || !isEnvKey(env)) return undefined;
      return dataStore.moduleEnvs[moduleId]?.[env];
    });

    const headerValue = computed<Record<string, string> | null>(() => {
      const headers = moduleEnv.value?.headers;
      return headers && Object.keys(headers).length ? headers : null;
    });

    /** 访问路径草稿：输入过程中不写 store，失焦才提交，避免每敲一个字就进历史栈 */
    const pathDraft = ref(pageStore.pagePath());
    const pathError = ref('');
    /** 模块 slug：后端按 code 自动生成（newEnergyShaanxi → new-energy-shaanxi），详情里带回 */
    const moduleSlug = computed(() => pageStore.moduleSlug || '');

    watch(
      () => pageStore.pagePath(),
      (value) => {
        if (value !== pathDraft.value.trim()) pathDraft.value = value;
        pathError.value = '';
      },
    );

    /** 最终对外地址（含模块 slug）；缺 slug 时给不出完整地址，提示用户 */
    const pathPreview = computed(() => {
      const checked = checkPagePath(pathDraft.value);
      if (!checked.ok || !moduleSlug.value) return '';
      return buildPagePathUrl(moduleSlug.value, checked.normalized);
    });

    const commitPath = () => {
      const raw = pathDraft.value.trim();
      // 清空 = 取消路径配置，回到只能用 /<pageId> 访问
      if (!raw) {
        pathError.value = '';
        pageStore.setPagePath(null);
        return;
      }
      const checked = checkPagePath(raw);
      if (!checked.ok) {
        pathError.value = checked.error;
        return;
      }
      pathError.value = '';
      // 存原文（保留大小写）；规范化值只用于比较与预览。唯一性由后端在保存时校验（1407）
      pageStore.setPagePath(raw.replace(/\/{2,}/g, '/').replace(/^\/+|\/+$/g, ''));
    };

    const envOptions = [
      { label: '默认（跟随构建环境）', value: '' },
      ...ENV_KEYS.map((env) => ({ label: `${ENV_LABELS[env]} (${env})`, value: env })),
    ];

    const updateConfig = (key: string, value: any) => {
      pageStore.setConfigProps({ [key]: value });
    };

    return () => (
      <ElScrollbar class="flex flex-col h-full">
        <div class={rootClass}>
          {/* 页面信息（只读，样式与右侧面板「页面信息」一致） */}
          <CollapsibleSection title="页面信息" ownerKey={sectionOwnerKey} padded={false}>
            <div class={sectionClass}>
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
          </CollapsibleSection>

          <CollapsibleSection title="访问路径" ownerKey={sectionOwnerKey} padded={false}>
            <div class={sectionClass}>
              <div class="flex flex-col gap-2">
                <ElInput
                  modelValue={pathDraft.value}
                  placeholder="如 long-term-trade/Positon-overview"
                  clearable
                  disabled={!pageStore.moduleId}
                  onUpdate:modelValue={(value: string) => (pathDraft.value = value ?? '')}
                  onBlur={commitPath}
                />
                <span class={hintClass}>
                  {pageStore.moduleId
                    ? '模块内唯一；允许字母、数字、- _ . / 与多段路径。改了旧链接会失效。'
                    : '请先把页面归属到模块，才能配置访问路径（URL 形如 /<模块>/<路径>）。'}
                </span>
                {pathError.value ? <span class={errorClass}>{pathError.value}</span> : null}
                {pathPreview.value ? (
                  // 地址必须占满整行：和「最终地址」并排时会被压成竖排单字
                  <div class="flex flex-col gap-1">
                    <span class={hintClass}>最终地址</span>
                    <div class="flex items-start gap-1.5">
                      <span class={cn(monoClass, 'flex-1')}>{pathPreview.value}</span>
                      <ElButton size="small" link type="primary" onClick={() => copyText(pathPreview.value)}>
                        复制
                      </ElButton>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </CollapsibleSection>

          <CollapsibleSection title="页面样式" ownerKey={sectionOwnerKey} padded={false}>
            <div class={sectionClass}>
              <PageStyleSetConfig compact showHeader={false} />
            </div>
          </CollapsibleSection>

          <CollapsibleSection title="组件加载占位" ownerKey={sectionOwnerKey} padded={false}>
            <div class={sectionClass}>
              <div class="flex items-center justify-between gap-2">
                <span class={fieldLabelClass}>数据加载时显示占位</span>
                <ElSwitch
                  modelValue={loadingPlaceholder.value.enabled}
                  onChange={(value: string | number | boolean) => updateLoadingPlaceholder({ enabled: value === true })}
                  size="small"
                />
              </div>
              <div class={hintClass}>
                组件绑定的接口或字典首次加载、重新请求时，组件区域显示占位；没有绑定数据源的组件不受影响。可在组件右侧「属性」面板单独覆盖。
              </div>
              {loadingPlaceholder.value.enabled ? (
                <div class={fieldClass}>
                  <span class={fieldLabelClass}>占位样式</span>
                  <ElRadioGroup
                    modelValue={loadingPlaceholder.value.mode}
                    onChange={(value: string | number | boolean | undefined) =>
                      updateLoadingPlaceholder({
                        mode: (value === 'loading' ? 'loading' : 'skeleton') as LoadingPlaceholderMode,
                      })
                    }
                    size="small"
                  >
                    <ElRadioButton value="skeleton">骨架屏</ElRadioButton>
                    <ElRadioButton value="loading">loading</ElRadioButton>
                  </ElRadioGroup>
                </div>
              ) : null}
            </div>
          </CollapsibleSection>

          <CollapsibleSection title="子应用服务" ownerKey={sectionOwnerKey} padded={false}>
            <div class={sectionClass}>
              <div class="flex items-center justify-between gap-2">
                <span class={fieldLabelClass}>允许作为子应用被集成</span>
                <ElSwitch
                  modelValue={microApp.value.enabled}
                  onChange={(value: string | number | boolean) => updateMicroApp({ enabled: value === true })}
                  size="small"
                />
              </div>
              <div class={hintClass}>
                关闭时子应用挂载会显示「未开启子应用服务」；该开关不能替代后端权限与跨域控制。
              </div>
              {microApp.value.enabled ? (
                <div class="flex flex-col gap-2.5">
                  <div class={fieldClass}>
                    <span class={fieldLabelClass}>主题</span>
                    <ElSelect
                      modelValue={microApp.value.themeMode}
                      onChange={(value: unknown) => updateMicroApp({ themeMode: value as MicroAppThemeMode })}
                      size="small"
                      style={{ width: '100%' }}
                    >
                      <ElOption label="跟随父应用" value="inherit" />
                      <ElOption label="浅色" value="light" />
                      <ElOption label="深色" value="dark" />
                    </ElSelect>
                    <span class={hintClass}>
                      「跟随父应用」读父应用广播的主题（乾坤全局状态的 state.theme）；父应用没广播时按浅色。
                    </span>
                  </div>
                  <ElDescriptions column={1} border size="small">
                    <ElDescriptionsItem label="入口地址">
                      <span class={monoClass}>{microEntry.value}</span>
                    </ElDescriptionsItem>
                    <ElDescriptionsItem label="应用名">
                      <span class={monoClass}>{DEFAULT_MICRO_APP_NAME}</span>
                    </ElDescriptionsItem>
                    <ElDescriptionsItem label="页面地址">
                      <span class={monoClass}>{pageMicroEntry.value}</span>
                    </ElDescriptionsItem>
                  </ElDescriptions>
                  <div class={hintClass}>
                    子应用按路由里的 pageId 取页面，应用名由构建固定；入口地址随构建时的 VITE_MICRO_ORIGIN
                    变化。页面数据也可整页走 props.page。
                  </div>
                  <ElButton size="small" onClick={() => void copyRegistration()}>
                    复制接入代码
                  </ElButton>
                </div>
              ) : null}
            </div>
          </CollapsibleSection>

          {/* 渲染端操作：开启后访客才能改布局 / 使用接口 Mock；结果只落访客浏览器，不进页面数据 */}
          <CollapsibleSection title="渲染端操作" ownerKey={sectionOwnerKey} padded={false}>
            <div class={sectionClass}>
              <div class="flex items-center justify-between gap-2">
                <span class={fieldLabelClass}>允许访客调整布局</span>
                <ElSwitch
                  modelValue={runtimeSort.value.enabled}
                  onChange={(value: string | number | boolean) => updateRuntimeSort({ enabled: value === true })}
                  size="small"
                />
              </div>
              <div class={hintClass}>
                开启后渲染端右下角出现「调整布局」入口。调整结果只保存在访客自己的浏览器，不影响页面内容和其他访客，也不随发布下发。
              </div>
              {runtimeSort.value.enabled ? (
                <div class={fieldClass}>
                  <span class={fieldLabelClass}>调整范围</span>
                  <ElRadioGroup
                    modelValue={runtimeSort.value.scope}
                    onChange={(value: string | number | boolean | undefined) =>
                      updateRuntimeSort({ scope: value as RuntimeSortScope })
                    }
                    size="small"
                  >
                    <ElRadioButton value="sibling">同层级</ElRadioButton>
                    <ElRadioButton value="flexible">自由调整</ElRadioButton>
                  </ElRadioGroup>
                  <span class={hintClass}>
                    {runtimeSort.value.scope === 'flexible'
                      ? '可把组件拖到其他容器或插槽，与编辑器画布一致；跨容器移动会让组件重新挂载。'
                      : '只在同一容器或插槽内换顺序，不改变组件归属，最安全。'}
                  </span>
                  <span class={hintClass}>在预览或发布后的渲染端生效；切换范围会让访客此前的本地调整失效。</span>
                </div>
              ) : null}
              <div class="flex items-center justify-between gap-2">
                <span class={fieldLabelClass}>允许访客使用接口 Mock</span>
                <ElSwitch
                  modelValue={runtimeMock.value.enabled}
                  onChange={(value: string | number | boolean) => updateRuntimeMock({ enabled: value === true })}
                  size="small"
                />
              </div>
              <div class={hintClass}>
                开启后渲染端「页面定制」面板出现接口
                Mock：接口返回没有数据时，访客可把接口切到合理的模拟数据查看。模拟数据按接口契约 /
                组件字段自动生成，只保存在访客浏览器，不改页面内容，也不随发布下发。
              </div>
            </div>
          </CollapsibleSection>

          <CollapsibleSection title="环境配置" ownerKey={sectionOwnerKey} padded={false}>
            {/* 环境配置：只有环境可切换，其余参数是模块侧配置的只读展示 */}
            <div class={sectionClass}>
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
              </ElDescriptions>
              {headerValue.value ? (
                <div class={fieldClass}>
                  <span class={fieldLabelClass}>请求头</span>
                  <JsonViewer value={headerValue.value} height="180px" expandDepth={2} boxed copyable />
                </div>
              ) : null}
              {moduleEnv.value?.apiPrefix && moduleEnv.value?.baseUrl ? (
                <div class={hintClass}>
                  接口地址以 <span class={monoClass}>{moduleEnv.value.apiPrefix}</span> 开头时，将映射到{' '}
                  <span class={monoClass}>{moduleEnv.value.baseUrl}</span>。
                </div>
              ) : null}
            </div>
          </CollapsibleSection>

          <CollapsibleSection title="页面级请求拦截器" ownerKey={sectionOwnerKey} padded={false}>
            <div class={sectionClass}>
              <div class={hintClass}>对本页全部接口生效，整体生效链见接口弹窗的「拦截器」Tab。</div>
              <InterceptorConfigEntry
                compact
                modelValue={config.value.interceptors ?? null}
                onUpdate:modelValue={(value: RequestInterceptors | null) => updateConfig('interceptors', value)}
              />
            </div>
          </CollapsibleSection>
        </div>
      </ElScrollbar>
    );
  },
});
