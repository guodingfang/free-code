import { defineComponent, computed } from 'vue';
import {
  ElDescriptions,
  ElDescriptionsItem,
  ElInput,
  ElInputNumber,
  ElOption,
  ElScrollbar,
  ElSelect,
} from 'element-plus';
import { css } from '@emotion/css';
import { usePageStore } from '@free-code/store';
import type { RequestInterceptors } from '@free-code/types';
import { InterceptorConfigEntry } from '@free-code/ui';
import { cs } from '@free-code/utils';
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
 * - 环境配置（env / apiPrefix / timeout）
 * - 页面级请求拦截器
 *
 * 已移除：站点名称 / 系统主题 / 默认语言（系统级只读信息）、主题色 / 文字颜色 / 背景色 / 内边距
 * （页面外观统一走样式集与设计 token）、数据接口 / 页面变量 / 页面字典（左栏有各自的 tab，不重复展示）。
 */
const rootClass = css({
  display: 'flex',
  flexDirection: 'column',
  paddingBottom: '20px',
  '> div + div': {
    marginTop: '16px',
    paddingTop: '16px',
    borderTop: '1px solid var(--el-border-color-lighter)',
  },
});

const sectionClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
  minWidth: 0,
});

const sectionTitleClass = css({
  fontSize: '13px',
  fontWeight: 600,
  lineHeight: '18px',
  color: 'var(--el-text-color-primary)',
});

const descClass = css`
  .el-descriptions__label {
    width: 80px !important;
    min-width: 80px !important;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const fieldClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
  minWidth: 0,
});

const fieldLabelClass = css({
  fontSize: '12px',
  lineHeight: '16px',
  color: 'var(--el-text-color-secondary)',
});

const monoClass = css({
  fontFamily: 'monospace',
  fontSize: '12px',
  wordBreak: 'break-all',
});

const hintClass = css({
  fontSize: '12px',
  lineHeight: 1.6,
  color: 'var(--el-text-color-secondary)',
});

export default defineComponent({
  name: 'PageSetting',
  setup() {
    const pageStore = usePageStore();

    const config = computed(() => pageStore.config.props);

    // 模块名称随页面详情由后端返回（schema.moduleName）；没有就退回模块 ID
    const moduleName = computed(() => pageStore.moduleName || pageStore.moduleId || '—');

    const envOptions = [
      { label: '默认', value: '' },
      { label: '测试环境 (stg)', value: 'stg' },
      { label: '预发布 (pre)', value: 'pre' },
      { label: '生产环境 (prd)', value: 'prd' },
    ];

    const updateConfig = (key: string, value: any) => {
      pageStore.setConfigProps({ [key]: value });
    };

    return () => (
      <ElScrollbar class={css(cs.flex, cs.fd_c, cs.hei_100, cs.px_x3)}>
        <div class={rootClass}>
          {/* 页面信息（只读，样式与右侧面板「页面信息」一致） */}
          <div class={sectionClass}>
            <div class={sectionTitleClass}>页面信息</div>
            <ElDescriptions column={1} border size="small" class={descClass}>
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
            <div class={sectionTitleClass}>页面样式</div>
            <PageStyleSetConfig compact showHeader={false} />
          </div>

          {/* 环境配置（可编辑） */}
          <div class={sectionClass}>
            <div class={sectionTitleClass}>环境配置</div>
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
            <div class={fieldClass}>
              <span class={fieldLabelClass}>API 前缀</span>
              <ElInput
                modelValue={config.value.apiPrefix || ''}
                onInput={(value: string) => updateConfig('apiPrefix', value)}
                placeholder="如 /gateway"
                size="small"
              />
            </div>
            <div class={fieldClass}>
              <span class={fieldLabelClass}>请求超时（ms）</span>
              <ElInputNumber
                modelValue={config.value.timeout || 0}
                onChange={(value: number | undefined) => updateConfig('timeout', value || 0)}
                min={0}
                max={60000}
                step={1000}
                size="small"
                style={{ width: '100%' }}
              />
            </div>
          </div>

          {/* 页面级请求拦截器 */}
          <div class={sectionClass}>
            <div class={sectionTitleClass}>页面级请求拦截器</div>
            <div class={hintClass}>对本页全部接口生效，整体生效链见接口弹窗的「拦截器」Tab。</div>
            <InterceptorConfigEntry
              compact
              modelValue={config.value.interceptors ?? null}
              onUpdate:modelValue={(value: RequestInterceptors | null) => updateConfig('interceptors', value)}
            />
          </div>
        </div>
      </ElScrollbar>
    );
  },
});
