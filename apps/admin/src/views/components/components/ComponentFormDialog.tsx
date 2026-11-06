import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElForm, ElFormItem, ElInput, ElInputNumber, ElMessage, ElOption, ElSelect, ElTag } from 'element-plus';
import Boxes from '~icons/lucide/boxes';
import Ban from '~icons/lucide/ban';
import Blocks from '~icons/lucide/blocks';
import Check from '~icons/lucide/check';
import FileJson from '~icons/lucide/file-json';
import Info from '~icons/lucide/info';
import Search from '~icons/lucide/search';
import Settings2 from '~icons/lucide/settings-2';
import { componentCatalog } from '@free-code/components';
import { componentIconMap } from '@free-code/icons';
import { NO_CHILD_COMPONENT_TYPE } from '@free-code/types';
import type { ComponentCategory, ComponentStatus, ComponentVO } from '@free-code/types';
import { getComponentDetailApi, getComponentListApi, updateComponentApi } from '@/api';
import { Button, Card, Dialog, IconPicker, JsonViewer } from '@free-code/ui';
import DetailSectionNav from '@/components/DetailSectionNav';
import type { DetailSectionDef } from '@/components/DetailSectionNav';
import { cn } from '@/utils/cn';
import {
  codeChipClass,
  footerClass,
  formBodyClass,
  panelClass,
  sectionDescClass,
  sectionHeaderClass,
  sectionTitleClass,
  surfaceCardClass,
} from '@/style/detail-layout';
import { CATEGORY_LABEL, CATEGORY_TAG, GROUP_OPTIONS, STATUS_LABEL, STATUS_TAG } from '../constants';
import { EXTRA_CHILD_TYPE_LABELS, resolveComponentIcon } from '../utils';

const STATUS_OPTIONS = [1, 0, 2, 3].map((status) => ({
  label: STATUS_LABEL[status as ComponentStatus],
  value: status as ComponentStatus,
}));

type SectionKey = 'basic' | 'childTypes' | 'descriptor';

/** 子组件候选按大类型分区：系统组件 / 业务组件 / 组合组件，限制项单独一组 */
type ChildTypeCategory = 'system' | 'business' | 'composite' | 'restriction' | 'extra';

interface ChildTypeGroup {
  key: string;
  title: string;
  category: ChildTypeCategory;
  items: { type: string; name: string }[];
}

const CHILD_TYPE_CATEGORIES: { key: ChildTypeCategory; title: string; hint: string }[] = [
  { key: 'system', title: '系统组件', hint: '内置组件库' },
  { key: 'business', title: '业务组件', hint: '前端业务包注册' },
  { key: 'composite', title: '组合组件', hint: '编辑器存为组件' },
  { key: 'restriction', title: '特殊限制', hint: '' },
  { key: 'extra', title: '其他', hint: '历史数据' },
];

/** 编辑器组件库的图标作为默认值与本地候选；联网时选择器会追加完整 lucide 集合 */
const COMPONENT_ICON_NAMES = Array.from(new Set(Object.values(componentIconMap)));

const SECTION_META = [
  {
    key: 'basic',
    label: '基本信息',
    icon: Settings2,
    description: '编码创建后不可修改；分组与排序决定编辑器组件面板中的位置。',
  },
  {
    key: 'childTypes',
    label: '子组件类型',
    icon: Blocks,
    description: '勾选允许拖入该组件的子组件；一个都不选表示不限制，「禁止子组件」则一个都不允许。',
  },
  {
    key: 'descriptor',
    label: '组件描述符',
    icon: FileJson,
    description: '系统组件的 Schema 由 packages/components 同步，这里只读展示。',
  },
] as const;

/** 组件编辑弹窗：左侧分区导航 + 右侧面板（对齐模块详情 / 页面详情）；Schema 只读 */
export default defineComponent({
  name: 'ComponentFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    category: { type: String as PropType<ComponentCategory>, required: true },
    component: { type: Object as () => ComponentVO | null, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const form = reactive({
      code: '',
      name: '',
      groupName: '',
      icon: '',
      description: '',
      status: 1 as ComponentStatus,
      sort: undefined as number | undefined,
      version: '',
      childTypes: [] as string[],
    });
    const activeSection = ref<SectionKey>('basic');
    const schemaData = ref<Record<string, unknown> | null>(null);
    const childTypeKeyword = ref('');
    const submitting = ref(false);
    const detailLoading = ref(false);
    /** 已发布的组合 / 业务组件：编辑器按 code 拖入，这里也按 code 作为候选 */
    const assetChildTypeGroups = ref<ChildTypeGroup[]>([]);

    const isSystemLike = computed(() => props.category !== 'composite');

    /**
     * 子组件类型候选：按大类型（系统 / 业务 / 组合）分区，系统组件内部再按组件库分组。
     * 「禁止子组件」是内置选项，任何组件都能选；已保存但不在清单中的类型（历史数据）归入「其他」。
     */
    const childTypeGroups = computed<ChildTypeGroup[]>(() => {
      const groups: ChildTypeGroup[] = [
        ...componentCatalog.map((group) => ({
          key: group.key,
          title: group.title,
          category: 'system' as const,
          items: group.items.filter((item) => !item.disabled).map((item) => ({ type: item.type, name: item.name })),
        })),
        ...assetChildTypeGroups.value,
        {
          key: 'restriction',
          title: '特殊限制',
          category: 'restriction',
          items: [{ type: NO_CHILD_COMPONENT_TYPE, name: '禁止子组件' }],
        },
      ];
      const known = new Set(groups.flatMap((group) => group.items.map((item) => item.type)));
      // 取已保存值而不是当前勾选：取消勾选后候选仍留在列表里，可以再点回来
      const extras = (props.component?.childTypes || [])
        .filter((type) => !known.has(type))
        .map((type) => ({ type, name: EXTRA_CHILD_TYPE_LABELS[type] ?? type }));
      if (extras.length) groups.push({ key: 'extra', title: '其他', category: 'extra', items: extras });
      return groups.filter((group) => group.items.length > 0);
    });

    const visibleChildTypeGroups = computed<ChildTypeGroup[]>(() => {
      const keyword = childTypeKeyword.value.trim().toLowerCase();
      if (!keyword) return childTypeGroups.value;
      return childTypeGroups.value
        .map((group) => ({
          ...group,
          items: group.items.filter(
            (item) => item.name.toLowerCase().includes(keyword) || item.type.toLowerCase().includes(keyword),
          ),
        }))
        .filter((group) => group.items.length > 0);
    });

    /** 渲染用：大类 → 组 → 选项，末级为空的大类整个隐藏 */
    const childTypeCategoryGroups = computed(() =>
      CHILD_TYPE_CATEGORIES.map((category) => {
        const groups = visibleChildTypeGroups.value.filter((group) => group.category === category.key);
        const itemCount = groups.reduce((sum, group) => sum + group.items.length, 0);
        const selectedCount = groups.reduce(
          (sum, group) => sum + group.items.filter((item) => form.childTypes.includes(item.type)).length,
          0,
        );
        return { ...category, groups, itemCount, selectedCount };
      }).filter((category) => category.groups.length > 0),
    );

    const childTypeLabelMap = computed(() => {
      const labels = new Map<string, string>();
      for (const group of childTypeGroups.value) {
        for (const item of group.items) labels.set(item.type, item.name);
      }
      return labels;
    });

    /** 哨兵「禁止子组件」与具体类型互斥：选它清空其它，选其它则先摘掉哨兵 */
    const toggleChildType = (type: string) => {
      if (type === NO_CHILD_COMPONENT_TYPE) {
        form.childTypes = form.childTypes.includes(type) ? [] : [type];
        return;
      }
      const selected = form.childTypes.filter((item) => item !== NO_CHILD_COMPONENT_TYPE);
      form.childTypes = selected.includes(type) ? selected.filter((item) => item !== type) : [...selected, type];
    };

    /** 只作用于当前搜索结果，方便先筛再全选；哨兵不参与全选 */
    const selectVisibleChildTypes = () => {
      const selected = new Set(form.childTypes.filter((type) => type !== NO_CHILD_COMPONENT_TYPE));
      for (const group of visibleChildTypeGroups.value) {
        for (const item of group.items) {
          if (item.type !== NO_CHILD_COMPONENT_TYPE) selected.add(item.type);
        }
      }
      form.childTypes = [...selected];
    };

    const clearChildTypes = () => {
      form.childTypes = [];
    };

    const selectedChildTypeCount = computed(
      () => form.childTypes.filter((type) => type !== NO_CHILD_COMPONENT_TYPE).length,
    );
    const forbidsChildren = computed(() => form.childTypes.includes(NO_CHILD_COMPONENT_TYPE));

    const sections = computed<DetailSectionDef[]>(() =>
      SECTION_META.map((section) => ({
        ...section,
        count:
          section.key === 'childTypes'
            ? forbidsChildren.value
              ? 1
              : selectedChildTypeCount.value || undefined
            : undefined,
        description:
          section.key === 'descriptor' && !isSystemLike.value ? '组合组件的内容由编辑器维护。' : section.description,
      })),
    );

    const fill = (component: ComponentVO | null) => {
      form.code = component?.code || '';
      form.name = component?.name || '';
      form.groupName = component?.groupName || '';
      // 库里还没有图标时回落到编辑器组件库的默认图标，保存后即落库
      form.icon = component ? component.icon || resolveComponentIcon(component) : '';
      form.description = component?.description || '';
      form.status = component?.status ?? 1;
      form.sort = component?.sort ?? undefined;
      form.version = component?.version || '';
      form.childTypes = [...(component?.childTypes || [])];
      schemaData.value = null;
    };

    /** 候选里的组合 / 业务组件来自已发布资产；编辑器拖入时携带的是它们的 code */
    const loadAssetChildTypeGroups = async () => {
      try {
        const [compositeResult, businessResult] = await Promise.all([
          getComponentListApi({ page: 1, pageSize: 200, type: 'composite' }),
          getComponentListApi({ page: 1, pageSize: 200, type: 'business' }),
        ]);
        const groups: ChildTypeGroup[] = [];
        if (compositeResult.list.length) {
          groups.push({
            key: 'composite-assets',
            title: '组合组件',
            category: 'composite',
            items: compositeResult.list.map((item) => ({ type: item.code, name: item.name })),
          });
        }
        if (businessResult.list.length) {
          groups.push({
            key: 'business-assets',
            title: '业务组件',
            category: 'business',
            items: businessResult.list.map((item) => ({ type: item.code, name: item.name })),
          });
        }
        assetChildTypeGroups.value = groups;
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    /** 详情请求的序号：弹窗关掉再换成别的组件打开时，早先的响应不能盖掉新的 */
    let detailSeq = 0;

    watch(
      () => props.modelValue,
      async (visible) => {
        if (!visible) return;
        activeSection.value = 'basic';
        childTypeKeyword.value = '';
        fill(props.component);
        void loadAssetChildTypeGroups();
        // 列表不返回 schema，编辑 system/business 时按 id 取完整描述符（只读展示）
        if (!props.component || !isSystemLike.value) return;
        const seq = ++detailSeq;
        detailLoading.value = true;
        try {
          const detail = await getComponentDetailApi(props.component.id);
          if (seq !== detailSeq) return;
          schemaData.value = (detail?.schema as Record<string, unknown> | null | undefined) ?? null;
        } catch {
          /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
        } finally {
          if (seq === detailSeq) detailLoading.value = false;
        }
      },
    );

    const handleClose = () => emit('update:modelValue', false);

    const handleSubmit = async () => {
      if (!props.component) return;
      if (!form.name.trim()) {
        ElMessage.warning('请填写组件名称');
        return;
      }

      submitting.value = true;
      try {
        await updateComponentApi({
          id: props.component.id,
          // 编码不可修改，但后端要求原样回传比对
          code: form.code.trim(),
          name: form.name.trim(),
          type: props.category,
          groupName: form.groupName.trim() || undefined,
          icon: form.icon.trim() || undefined,
          description: form.description.trim() || undefined,
          status: form.status,
          sort: form.sort,
          version: form.version.trim() || undefined,
          childTypes: form.childTypes,
        });
        ElMessage.success('已保存');
        emit('saved');
        handleClose();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        submitting.value = false;
      }
    };

    const renderBasicPanel = () => (
      <div class={formBodyClass}>
        <ElForm labelWidth="96px" model={form} class="max-w-190">
          <ElFormItem label="组件名称" required>
            <ElInput v-model={form.name} maxlength={50} showWordLimit placeholder="组件显示名称" />
          </ElFormItem>
          <ElFormItem label="所属分组">
            <ElSelect
              v-model={form.groupName}
              clearable
              filterable
              allow-create
              placeholder="面板分组"
              style={{ width: '100%' }}
            >
              {GROUP_OPTIONS.map((option) => (
                <ElOption key={option.value} value={option.value} label={option.label} />
              ))}
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="图标">
            <IconPicker
              v-model={form.icon}
              prefix="lucide"
              icons={COMPONENT_ICON_NAMES}
              placeholder="图标名（可选，如 lucide:table）"
              clearable
            />
          </ElFormItem>
          <ElFormItem label="状态">
            <ElSelect v-model={form.status} style={{ width: '100%' }}>
              {STATUS_OPTIONS.map((option) => (
                <ElOption key={option.value} value={option.value} label={option.label} />
              ))}
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="排序">
            <ElInputNumber v-model={form.sort} controls={false} placeholder="面板排序" style={{ width: '100%' }} />
          </ElFormItem>
          <ElFormItem label="版本">
            <ElInput v-model={form.version} maxlength={20} placeholder="如 1.0.0" />
          </ElFormItem>
          <ElFormItem label="描述">
            <ElInput
              v-model={form.description}
              type="textarea"
              rows={3}
              maxlength={200}
              showWordLimit
              placeholder="用途说明（可选）"
            />
          </ElFormItem>
        </ElForm>
      </div>
    );

    const renderChildTypesPanel = () => (
      <div class="flex min-h-0 flex-1 flex-col">
        <div class="flex shrink-0 flex-wrap items-center gap-2 border-b border-border-light px-6 py-3">
          <ElInput
            v-model={childTypeKeyword.value}
            size="small"
            clearable
            prefix-icon={Search}
            placeholder="搜索组件名称或编码"
            style={{ width: '220px' }}
          />
          <span class="text-xs text-foreground-secondary">
            {forbidsChildren.value ? (
              <span class="font-medium text-warning">禁止子组件</span>
            ) : (
              <>
                已选 <span class="font-medium text-primary tabular-nums">{selectedChildTypeCount.value}</span> 项
              </>
            )}
          </span>
          <div class="flex-1" />
          <Button
            size="small"
            link
            type="primary"
            disabled={visibleChildTypeGroups.value.length === 0}
            onClick={selectVisibleChildTypes}
          >
            全选
          </Button>
          <Button size="small" link type="danger" disabled={form.childTypes.length === 0} onClick={clearChildTypes}>
            清空
          </Button>
        </div>

        <div class="min-h-0 flex-1 overflow-auto px-6 py-4">
          {forbidsChildren.value ? (
            <div class="mb-4 flex items-center gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground-secondary">
              <Ban class="size-3.5 shrink-0 text-warning" />
              已选择「禁止子组件」：任何组件都不能拖入该组件（含组合组件）。
            </div>
          ) : form.childTypes.length === 0 ? (
            <div class="mb-4 flex items-center gap-2 rounded-lg border border-dashed border-border-light bg-background-subtle px-3 py-2 text-xs text-foreground-secondary">
              <Info class="size-3.5 shrink-0" />
              未选择任何类型，表示不限制（任何组件都可以拖入）。
            </div>
          ) : (
            <div class="mb-4 flex flex-wrap items-center gap-1.5 rounded-lg bg-background-subtle px-3 py-2">
              <span class="mr-1 text-xs text-foreground-secondary">已选</span>
              {form.childTypes.map((type) => (
                <ElTag key={type} size="small" type="primary" closable onClose={() => toggleChildType(type)}>
                  {childTypeLabelMap.value.get(type) || type}
                </ElTag>
              ))}
            </div>
          )}

          {childTypeCategoryGroups.value.length === 0 ? (
            <div class="flex flex-col items-center gap-1 py-10 text-center">
              <span class="text-[13px] text-foreground-secondary">没有匹配的组件类型</span>
              <span class="text-xs text-foreground-secondary">换个关键词，或清空搜索查看全部</span>
            </div>
          ) : (
            <div class="flex flex-col gap-6">
              {childTypeCategoryGroups.value.map((category) => (
                <section key={category.key}>
                  <div class="mb-3 flex items-center gap-2 border-b border-border-light pb-2">
                    <span class="text-[13px] font-semibold text-foreground-emphasis">{category.title}</span>
                    {category.hint ? <span class="text-[11px] text-foreground-secondary">{category.hint}</span> : null}
                    <span class="ml-auto rounded-full bg-background-subtle px-2 text-[11px] leading-4.5 text-foreground-secondary tabular-nums">
                      {category.selectedCount}/{category.itemCount}
                    </span>
                  </div>
                  <div class="flex flex-col gap-3">
                    {category.groups.map((group) => (
                      <div key={group.key}>
                        {category.groups.length > 1 || group.title !== category.title ? (
                          <div class="mb-2 flex items-center gap-2">
                            <span class="text-xs font-medium text-foreground-secondary">{group.title}</span>
                            <span class="rounded-full bg-background-subtle px-1.5 text-[11px] leading-4.5 text-foreground-secondary tabular-nums">
                              {group.items.filter((item) => form.childTypes.includes(item.type)).length}/
                              {group.items.length}
                            </span>{' '}
                          </div>
                        ) : null}
                        <div class="grid grid-cols-3 gap-2">
                          {group.items.map((item) => {
                            const selected = form.childTypes.includes(item.type);
                            return (
                              <button
                                type="button"
                                key={item.type}
                                class={cn(
                                  'flex min-w-0 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary',
                                  selected
                                    ? 'border-primary/60 bg-primary/10'
                                    : 'border-border-light bg-background-white hover:border-primary/40 hover:bg-background-hover',
                                )}
                                onClick={() => toggleChildType(item.type)}
                              >
                                <span class="flex min-w-0 flex-1 flex-col">
                                  <span
                                    class={cn(
                                      'truncate text-[13px] leading-5',
                                      selected ? 'font-medium text-primary' : 'text-foreground-emphasis',
                                    )}
                                  >
                                    {item.name}
                                  </span>
                                  <span class="truncate font-mono text-[11px] leading-4 text-foreground-secondary">
                                    {item.type}
                                  </span>
                                </span>
                                <span
                                  class={cn(
                                    'flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors',
                                    selected
                                      ? 'border-primary bg-primary text-primary-foreground'
                                      : 'border-border-light text-transparent',
                                  )}
                                >
                                  <Check class="size-3" />
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    );

    const renderDescriptorPanel = () => {
      if (!isSystemLike.value) {
        return (
          <div class={formBodyClass}>
            <div class="flex items-start gap-3 rounded-lg border border-dashed border-border-light bg-background-subtle px-4 py-3.5">
              <Info class="mt-0.5 size-4 shrink-0 text-foreground-secondary" />
              <div class="flex flex-col gap-0.5">
                <span class="text-[13px] font-medium text-foreground-emphasis">组合结构由编辑器维护</span>
                <span class={sectionDescClass}>content 通过编辑器画布的「存为组合组件」写入，这里只修改元数据。</span>
              </div>
            </div>
          </div>
        );
      }
      return (
        <div class="min-h-0 flex-1 px-6 py-4" v-loading={detailLoading.value} element-loading-text="加载 Schema…">
          <JsonViewer
            value={schemaData.value}
            height="100%"
            boxed={false}
            expandDepth={4}
            expandable={false}
            title="组件 Schema"
          />
        </div>
      );
    };

    const renderActivePanel = () => {
      switch (activeSection.value) {
        case 'childTypes':
          return renderChildTypesPanel();
        case 'descriptor':
          return renderDescriptorPanel();
        default:
          return renderBasicPanel();
      }
    };

    return () => {
      const component = props.component;
      const active = sections.value.find((section) => section.key === activeSection.value) || sections.value[0];
      return (
        <Dialog
          modelValue={props.modelValue}
          onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
          width="1000px"
          autoHeight
          align-center
          scrollable={false}
          contentPadding="0"
          closeOnClickModal={false}
          v-slots={{
            header: ({ titleId }: { titleId: string }) => (
              <div class="flex min-w-0 items-center gap-3.5 pr-9">
                <div class="flex size-11 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-linear-to-br from-primary/25 to-primary/10 text-[20px] text-primary">
                  <Boxes />
                </div>
                <div class="flex min-w-0 flex-1 flex-col gap-1">
                  <div class="flex min-w-0 flex-wrap items-center gap-2">
                    <span id={titleId} class="truncate text-[17px] font-semibold leading-6 text-foreground-emphasis">
                      {form.name.trim() || '未命名组件'}
                    </span>
                    <ElTag size="small" type={CATEGORY_TAG[props.category]}>
                      {CATEGORY_LABEL[props.category]}
                    </ElTag>
                    <ElTag size="small" type={STATUS_TAG[form.status]}>
                      {STATUS_LABEL[form.status]}
                    </ElTag>
                  </div>
                  <div class="flex flex-wrap items-center gap-3">
                    <span class={codeChipClass}>{form.code || '—'}</span>
                    <span class="text-xs text-foreground-secondary">作者 {component?.author || '—'}</span>
                    <span class="text-xs text-foreground-secondary">更新于 {component?.updatedAt || '—'}</span>
                  </div>
                </div>
              </div>
            ),
            default: () => (
              <div class="flex min-h-0 gap-3" style={{ height: '60vh' }}>
                <DetailSectionNav
                  sections={sections.value}
                  activeTab={activeSection.value}
                  onSelect={(key: string) => {
                    activeSection.value = key as SectionKey;
                  }}
                />
                <Card padding="0" class={cn(surfaceCardClass, 'flex-1 min-w-0')}>
                  <div class={panelClass}>
                    <div class={sectionHeaderClass}>
                      <div>
                        <div class={sectionTitleClass}>{active.label}</div>
                        <div class={sectionDescClass}>{active.description}</div>
                      </div>
                    </div>
                    {renderActivePanel()}
                    <div class={footerClass}>
                      <Button onClick={handleClose}>取消</Button>
                      <Button type="primary" loading={submitting.value} onClick={handleSubmit}>
                        保存
                      </Button>
                    </div>
                  </div>
                </Card>
              </div>
            ),
          }}
        />
      );
    };
  },
});
