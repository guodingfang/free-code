import { computed, defineComponent, h, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElCheckbox, ElEmpty, ElInput, ElMessage, ElTag } from 'element-plus';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import DetailGridPanel from '@/components/DetailGridPanel';
import CodeIcon from '~icons/lucide/code';
import CopyIcon from '~icons/lucide/copy';
import Info from '~icons/lucide/info';
import Layers from '~icons/lucide/layers';
import LinkIcon from '~icons/lucide/link';
import ListIcon from '~icons/lucide/list';
import Palette from '~icons/lucide/palette';
import SearchIcon from '~icons/lucide/search';
import Zap from '~icons/lucide/zap';
import { Dialog, JsonViewer, copyText } from '@free-code/ui';
import { getKnowledgeComponentDetailApi, type ComponentCapabilityDetail, type PropDescriptor } from '@/api';
import {
  codeChipClass,
  sectionDescClass,
  sectionHeaderClass,
  sectionNavClass,
  sectionNavCountActiveClass,
  sectionNavCountClass,
  sectionNavCountIdleClass,
  sectionNavIconClass,
  sectionNavItemActiveClass,
  sectionNavItemClass,
  sectionNavItemIdleClass,
} from '@/style/detail-layout';
import { cn } from '@/utils/cn';
import { COMPONENT_SOURCE_LABEL, COMPONENT_SOURCE_TAG, SCHEMA_SOURCE_LABEL } from '../../constants';
import {
  copyIconButtonClass,
  detailInfoGridClass,
  detailInfoItemClass,
  detailInfoLabelClass,
  detailInfoValueClass,
  detailStatClass,
  detailStatGridClass,
  detailStatLabelClass,
  detailStatValueClass,
  monoTextClass,
  monoTruncateClass,
  mutedClass,
  sectionHintClass,
  sectionTitleClass,
  tagListClass,
} from '../../styles';

type SectionKey = 'overview' | 'props' | 'events' | 'slots' | 'binding' | 'style' | 'examples';

const SECTION_META: Array<{ key: SectionKey; label: string; icon: any; description: string }> = [
  { key: 'overview', label: '概览', icon: Info, description: '组件定位、来源与语义描述。' },
  {
    key: 'props',
    label: '属性契约',
    icon: ListIcon,
    description: '右侧属性面板可配置的字段；「接数据」表示可绑定数据源字段。',
  },
  { key: 'events', label: '事件契约', icon: Zap, description: '组件声明的事件及可挂载的动作。' },
  { key: 'slots', label: '插槽契约', icon: Layers, description: '具名插槽与可放入的子组件。' },
  { key: 'binding', label: '数据绑定', icon: LinkIcon, description: '数据源字段到组件属性的绑定规则。' },
  { key: 'style', label: '默认样式', icon: Palette, description: '组件初始化时写入的默认样式值。' },
  { key: 'examples', label: '示例', icon: CodeIcon, description: '契约示例，可直接参考配置方式。' },
];

interface PropRow extends PropDescriptor {
  key: string;
  pathLabel: string;
}

const propColumns: ITableColumn[] = [
  { field: 'pathLabel', title: '路径', minWidth: 170, align: 'left', slots: { default: 'pathLabel' } },
  { field: 'control', title: '控件', width: 110, slots: { default: 'control' } },
  { field: 'type', title: '类型', width: 72, slots: { default: 'type' } },
  { field: 'default', title: '默认值', minWidth: 110, align: 'left', slots: { default: 'defaultValue' } },
  { field: 'enum', title: '枚举', minWidth: 110, align: 'left', slots: { default: 'enum' } },
  { field: 'binding', title: '标记', width: 100, slots: { default: 'flags' } },
];

function formatDefault(value: unknown): string {
  if (value === undefined) return '—';
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

function countOf(value: unknown): number {
  if (!value) return 0;
  if (Array.isArray(value)) return value.length;
  if (typeof value === 'object') return Object.keys(value as Record<string, unknown>).length;
  return 0;
}

export default defineComponent({
  name: 'ComponentDetailDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    componentType: { type: String, default: '' },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const loading = ref(false);
    const detail = ref<ComponentCapabilityDetail | null>(null);
    const activeSection = ref<SectionKey>('overview');
    const propKeyword = ref('');
    const bindingOnly = ref(false);

    const title = computed(() => detail.value?.name || detail.value?.type || '组件能力详情');
    const propRows = computed<PropRow[]>(() => {
      const schema = detail.value?.propsSchema;
      if (!schema) return [];
      return Object.entries(schema).map(([key, descriptor]) => ({
        ...descriptor,
        key,
        pathLabel: Array.isArray(descriptor.path) && descriptor.path.length ? descriptor.path.join('.') : key,
      }));
    });
    const filteredPropRows = computed(() => {
      const keyword = propKeyword.value.trim().toLowerCase();
      return propRows.value.filter((row) => {
        if (bindingOnly.value && !row.binding) return false;
        if (!keyword) return true;
        return [row.pathLabel, row.control, row.group, row.label].some(
          (field) => typeof field === 'string' && field.toLowerCase().includes(keyword),
        );
      });
    });

    const sections = computed(() =>
      SECTION_META.map((section) => ({
        ...section,
        count:
          section.key === 'props'
            ? propRows.value.length
            : section.key === 'events'
              ? countOf(detail.value?.eventsSchema)
              : section.key === 'slots'
                ? countOf(detail.value?.slotsSchema)
                : section.key === 'binding'
                  ? countOf(detail.value?.bindingSchema)
                  : section.key === 'style'
                    ? countOf(detail.value?.styleDefaults)
                    : section.key === 'examples'
                      ? countOf(detail.value?.examples)
                      : undefined,
      })),
    );

    const load = async () => {
      if (!props.componentType) return;
      loading.value = true;
      try {
        detail.value = await getKnowledgeComponentDetailApi(props.componentType);
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        loading.value = false;
      }
    };

    watch(
      () => [props.modelValue, props.componentType] as const,
      ([visible]) => {
        if (!visible || !props.componentType) return;
        activeSection.value = 'overview';
        propKeyword.value = '';
        bindingOnly.value = false;
        detail.value = null;
        load();
      },
    );

    const copyType = async () => {
      if (!detail.value?.type) return;
      const copied = await copyText(detail.value.type);
      if (copied) ElMessage.success('组件类型已复制');
      else ElMessage.warning('复制失败，请手动选择');
    };

    const renderInfo = (label: string, value: any) => (
      <div class={detailInfoItemClass}>
        <span class={detailInfoLabelClass}>{label}</span>
        <div class={detailInfoValueClass}>{value}</div>
      </div>
    );

    const renderStat = (label: string, value: any) => (
      <div class={detailStatClass}>
        <span class={detailStatLabelClass}>{label}</span>
        <span class={detailStatValueClass} title={typeof value === 'string' ? value : undefined}>
          {value}
        </span>
      </div>
    );

    const renderLongText = (text?: string | null) => (
      <p class="m-0 whitespace-pre-wrap wrap-break-word rounded-base bg-background-subtle/40 px-3.5 py-3 text-[13px] leading-6 text-foreground">
        {text || '—'}
      </p>
    );

    const renderJson = (value: unknown, emptyText: string) =>
      countOf(value) ? (
        <JsonViewer value={value} expandDepth={1} boxed height="420px" />
      ) : (
        <div class="flex h-[240px] items-center justify-center">
          <ElEmpty description={emptyText} image-size={64} />
        </div>
      );

    const renderOverview = () => {
      const item = detail.value!;
      return (
        <div class="flex flex-col gap-5">
          <div class={detailStatGridClass}>
            {renderStat('契约版本', item.schemaVersion || '—')}
            {renderStat('置信度', typeof item.confidence === 'number' ? item.confidence.toFixed(2) : '—')}
            {renderStat('子组件', item.childTypes?.length ?? 0)}
            {renderStat('同步时间', item.syncedAt || '—')}
          </div>

          <section class="flex flex-col gap-2">
            <span class={sectionTitleClass}>语义描述</span>
            {renderLongText(item.semanticDesc)}
          </section>

          <section class="flex flex-col gap-2">
            <span class={sectionTitleClass}>适用场景</span>
            {renderLongText(item.useWhen)}
          </section>

          <section class="flex flex-col gap-2">
            <span class={sectionTitleClass}>组件信息</span>
            <div class={detailInfoGridClass}>
              {renderInfo(
                '类型',
                <span class="inline-flex min-w-0 items-center gap-1">
                  <span class={monoTruncateClass} title={item.type}>
                    {item.type}
                  </span>
                  <button type="button" class={copyIconButtonClass} title="复制组件类型" onClick={copyType}>
                    <CopyIcon />
                  </button>
                </span>,
              )}
              {renderInfo('分组', item.groupName || '—')}
              {renderInfo(
                '来源',
                <ElTag size="small" type={COMPONENT_SOURCE_TAG[item.source] || 'info'}>
                  {COMPONENT_SOURCE_LABEL[item.source] || item.source || '—'}
                </ElTag>,
              )}
              {renderInfo('契约来源', SCHEMA_SOURCE_LABEL[item.schemaSource || ''] || item.schemaSource || '—')}
              {renderInfo('契约版本', item.schemaVersion || '—')}
              {renderInfo('同步时间', item.syncedAt || '—')}
            </div>
          </section>

          <section class="flex flex-col gap-2">
            <div class="flex items-center gap-2">
              <span class={sectionTitleClass}>子组件</span>
              <span class={sectionHintClass}>可作为子节点放入的组件类型</span>
            </div>
            {item.childTypes?.length ? (
              <div class={tagListClass}>
                {item.childTypes.map((child) => (
                  <ElTag key={child} size="small" type="info">
                    {child}
                  </ElTag>
                ))}
              </div>
            ) : (
              <span class={mutedClass}>无子组件限制</span>
            )}
          </section>
        </div>
      );
    };

    const renderProps = () => (
      <div class="flex flex-col gap-3">
        <div class="flex flex-wrap items-center gap-3">
          <ElInput
            v-model={propKeyword.value}
            size="small"
            clearable
            placeholder="筛选路径 / 控件 / 分组"
            class="w-64!"
          >
            {{
              prefix: () => <SearchIcon />,
            }}
          </ElInput>
          <ElCheckbox v-model={bindingOnly.value} size="small">
            仅看可绑定
          </ElCheckbox>
          <span class={sectionHintClass}>
            共 {filteredPropRows.value.length} 项
            {filteredPropRows.value.length === propRows.value.length ? '' : ` / ${propRows.value.length}`}
          </span>
        </div>
        <DetailGridPanel
          columns={propColumns}
          data={filteredPropRows.value}
          height={460}
          padded={false}
          hint="没有匹配的属性契约"
        >
          {{
            pathLabel: ({ row }: { row: PropRow }) => (
              <div class="flex flex-col gap-0.5">
                <span class={monoTextClass}>{row.pathLabel}</span>
                {row.label ? <span class="text-[11px] leading-4 text-foreground">{row.label}</span> : null}
              </div>
            ),
            control: ({ row }: { row: PropRow }) => row.control || '—',
            type: ({ row }: { row: PropRow }) => <span class={mutedClass}>{row.type}</span>,
            defaultValue: ({ row }: { row: PropRow }) => {
              const formatted = formatDefault(row.default);
              return (
                <span
                  class="line-clamp-2 wrap-break-word font-mono text-[11px] leading-4 text-foreground-secondary"
                  title={formatted}
                >
                  {formatted}
                </span>
              );
            },
            enum: ({ row }: { row: PropRow }) =>
              row.enum?.length ? (
                <span class={mutedClass}>{row.enum.map((item) => String(item)).join(' / ')}</span>
              ) : (
                <span class={mutedClass}>—</span>
              ),
            flags: ({ row }: { row: PropRow }) => (
              <div class="flex flex-wrap gap-1">
                {row.binding ? (
                  <ElTag size="small" type="primary">
                    接数据
                  </ElTag>
                ) : null}
                {row.opaque ? (
                  <ElTag size="small" type="warning">
                    未知控件
                  </ElTag>
                ) : null}
                {!row.binding && !row.opaque ? <span class={mutedClass}>—</span> : null}
              </div>
            ),
          }}
        </DetailGridPanel>
      </div>
    );

    const renderBody = () => {
      const item = detail.value!;
      switch (activeSection.value) {
        case 'overview':
          return renderOverview();
        case 'props':
          return renderProps();
        case 'events':
          return renderJson(item.eventsSchema, '暂无事件契约');
        case 'slots':
          return renderJson(item.slotsSchema, '暂无插槽契约');
        case 'binding':
          return renderJson(item.bindingSchema, '暂无数据绑定契约');
        case 'style':
          return renderJson(item.styleDefaults, '暂无默认样式');
        case 'examples':
          return renderJson(item.examples, '暂无示例');
        default:
          return null;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={title.value}
        width="1040px"
        contentPadding="0"
        scrollable={false}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          header: () => (
            <div class="flex min-w-0 flex-col gap-1.5 pr-10">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[17px] font-semibold leading-6 text-foreground-emphasis">{title.value}</span>
                {detail.value ? (
                  <>
                    <ElTag size="small" type={COMPONENT_SOURCE_TAG[detail.value.source] || 'info'}>
                      {COMPONENT_SOURCE_LABEL[detail.value.source] || detail.value.source}
                    </ElTag>
                    {detail.value.schemaSource ? (
                      <ElTag size="small" type={detail.value.schemaSource === 'derived' ? 'warning' : 'success'}>
                        {SCHEMA_SOURCE_LABEL[detail.value.schemaSource] || detail.value.schemaSource}
                      </ElTag>
                    ) : null}
                  </>
                ) : null}
              </div>
              {detail.value ? (
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-foreground-secondary">
                  <span class={codeChipClass}>{detail.value.type}</span>
                  {detail.value.groupName ? <span>分组：{detail.value.groupName}</span> : null}
                  <span>契约 {detail.value.schemaVersion || '—'}</span>
                  {typeof detail.value.confidence === 'number' ? (
                    <span>置信度 {detail.value.confidence.toFixed(2)}</span>
                  ) : null}
                </div>
              ) : null}
            </div>
          ),
          default: () => (
            <div class="flex min-h-0 overflow-hidden" style={{ height: 'min(560px, calc(85dvh - 220px))' }}>
              <nav
                class={cn(
                  'w-44 shrink-0 overflow-auto border-r border-border-light bg-background-subtle/40 p-3',
                  sectionNavClass,
                )}
              >
                <div class="flex flex-col gap-0.5">
                  {sections.value.map((section) => (
                    <button
                      type="button"
                      key={section.key}
                      class={cn(
                        sectionNavItemClass,
                        activeSection.value === section.key ? sectionNavItemActiveClass : sectionNavItemIdleClass,
                      )}
                      onClick={() => {
                        activeSection.value = section.key;
                      }}
                    >
                      <span class={sectionNavIconClass}>{h(section.icon)}</span>
                      <span>{section.label}</span>
                      {section.count !== undefined ? (
                        <span
                          class={cn(
                            sectionNavCountClass,
                            activeSection.value === section.key ? sectionNavCountActiveClass : sectionNavCountIdleClass,
                          )}
                        >
                          {section.count}
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>
              </nav>

              <div class="flex min-w-0 flex-1 flex-col">
                <div class={sectionHeaderClass}>
                  <div class="min-w-0">
                    <div class="text-[14px] font-semibold leading-5 text-foreground-emphasis">
                      {sections.value.find((section) => section.key === activeSection.value)?.label}
                    </div>
                    <div class={sectionDescClass}>
                      {sections.value.find((section) => section.key === activeSection.value)?.description}
                    </div>
                  </div>
                </div>

                <div v-loading={loading.value} class="min-h-0 flex-1 overflow-auto px-6 py-5">
                  {detail.value ? (
                    renderBody()
                  ) : !loading.value ? (
                    <div class="flex h-full items-center justify-center">
                      <ElEmpty description="组件契约不存在" />
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
