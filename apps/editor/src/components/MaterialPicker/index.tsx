import { computed, defineComponent, h, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElIcon, ElInput, ElMessage, ElOption, ElSelect } from 'element-plus';
import { Braces, FileText, Image as ImageIcon, Pencil, Plus, Trash2, Upload } from '@free-code/icons';
import { useUserStore } from '@free-code/store';
import type { MaterialSpaceVO, MaterialType, MaterialVO } from '@free-code/types';
import { ApiError, elementIconValue, formatMaterialSize, MATERIAL_TYPE_LABELS, MATERIAL_TYPES } from '@free-code/utils';
import { Dialog } from '@free-code/ui/Dialog';
import { Button, IconButton, Pagination, confirmDelete } from '@free-code/ui/src/General';
import { MaterialEditDialog, MaterialSpaceFormDialog, MaterialUploadDialog } from '@free-code/ui/Materials';
import { deleteMaterialApi, materialApi } from '@/api';
import { loadMaterialConfig, materialConfig } from '@/composables/useMaterialConfig';
import { cn } from '@/utils/cn';
import { useMaterialLibrary } from './useMaterialLibrary';

const panelShellClass = 'flex h-[min(56dvh,720px)] min-h-0 flex-col gap-3';
const gridClass = 'grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3';
const tabBaseClass =
  'h-7 cursor-pointer rounded-md border-0 bg-transparent px-2.5 font-[inherit] text-[12px] leading-5 transition-colors disabled:cursor-not-allowed disabled:opacity-50';
const tabIdleClass = 'text-foreground-secondary hover:bg-background-hover hover:text-foreground';
const tabActiveClass = 'bg-primary/10 font-medium text-primary';
const cardClass =
  'group flex cursor-pointer flex-col overflow-hidden rounded-lg border border-border-light bg-background-white text-left transition-colors hover:border-primary';
const thumbAreaClass =
  'relative flex h-[100px] w-full items-center justify-center overflow-hidden bg-background-subtle';
const cardActionsClass =
  'pointer-events-none absolute right-1 top-1 flex items-center gap-0.5 rounded-md border border-border-light bg-background-white p-0.5 opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100';
const noticeClass = 'flex h-full min-h-[240px] flex-col items-center justify-center gap-2 px-6 text-center';
const noticeTitleClass = 'text-[13px] text-foreground';
const noticeHintClass = 'max-w-[420px] text-[12px] leading-5 text-foreground-secondary';
const tagChipClass =
  'inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-border-light bg-background-white px-2 font-[inherit] text-[11px] leading-5 text-foreground-secondary transition-colors hover:border-primary/50 hover:text-primary disabled:cursor-not-allowed disabled:opacity-50';
const tagChipActiveClass = 'border-primary/50 bg-primary/10 text-primary';

const TABS: Array<{ value: '' | MaterialType; label: string }> = [
  { value: '', label: '全部' },
  ...MATERIAL_TYPES.map((type) => ({ value: type, label: MATERIAL_TYPE_LABELS[type] })),
];

const ELEMENT_PLUS_TAB = { value: '__element_plus__' as const, label: 'Element Plus' };
type MaterialTabValue = '' | MaterialType | typeof ELEMENT_PLUS_TAB.value;
const elementIconGridClass = 'grid grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-1.5';
const elementIconButtonClass =
  'flex min-w-0 cursor-pointer flex-col items-center gap-1 rounded-md border border-transparent px-1 py-2 text-foreground-secondary transition-colors hover:border-primary hover:bg-background-hover hover:text-primary';

const MaterialPickerThumb = defineComponent({
  name: 'MaterialPickerThumb',
  props: {
    material: { type: Object as PropType<MaterialVO>, required: true },
  },
  setup(props) {
    const failed = ref(false);
    watch(
      () => props.material.url,
      () => {
        failed.value = false;
      },
    );

    return () => {
      const material = props.material;
      const showImage =
        Boolean(material.url) && !failed.value && (material.type === 'image' || material.type === 'icon');
      if (showImage) {
        return (
          <img
            src={material.url}
            alt={material.name}
            class="h-full w-full object-contain p-2"
            loading="lazy"
            onError={() => {
              failed.value = true;
            }}
          />
        );
      }
      if (material.type === 'json') return <Braces size={28} class="text-foreground-secondary" />;
      if (material.type === 'image' || material.type === 'icon') {
        return <ImageIcon size={28} class="text-foreground-secondary" />;
      }
      return <FileText size={28} class="text-foreground-secondary" />;
    };
  },
});

/** 物料选择抽屉：空间 / 类型 / 标签筛选、搜索、上传、选择；上传人与管理员可在卡片上改名和删除 */
export default defineComponent({
  name: 'MaterialPickerDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    initialType: { type: String as PropType<MaterialType | ''>, default: '' },
    /** 图标类字段可选择 Element Plus 内置图标；JSON 等字段不显示该页签 */
    allowElementIcons: { type: Boolean, default: true },
  },
  emits: ['update:modelValue', 'select'],
  setup(props, { emit }) {
    const library = useMaterialLibrary();
    const userStore = useUserStore();
    const booting = ref(false);
    const configFailed = ref(false);
    const uploadVisible = ref(false);
    const editVisible = ref(false);
    const editing = ref<MaterialVO | null>(null);
    const spaceFormVisible = ref(false);
    const elementIconMode = ref(false);
    const elementIcons = ref<Array<{ name: string; component: any }>>([]);
    const elementIconsLoading = ref(false);
    const elementIconsFailed = ref(false);
    let elementIconsLoaded = false;

    const config = materialConfig;
    const tabs = computed(() => (props.allowElementIcons ? [...TABS, ELEMENT_PLUS_TAB] : TABS));
    const filteredElementIcons = computed(() => {
      const keyword = library.keyword.value.trim().toLowerCase();
      if (!keyword) return elementIcons.value;
      return elementIcons.value.filter((icon) => icon.name.toLowerCase().includes(keyword));
    });

    const loadElementIcons = async () => {
      if (elementIconsLoaded) return;
      elementIconsLoading.value = true;
      elementIconsFailed.value = false;
      try {
        const module = (await import('@element-plus/icons-vue')) as Record<string, any>;
        elementIcons.value = Object.entries(module)
          .filter(
            ([name, component]) =>
              /^[A-Z]/.test(name) && (typeof component === 'object' || typeof component === 'function') && component,
          )
          .map(([name, component]) => ({ name, component }))
          .sort((left, right) => left.name.localeCompare(right.name));
        elementIconsLoaded = true;
      } catch {
        elementIconsFailed.value = true;
      } finally {
        elementIconsLoading.value = false;
      }
    };
    const browsingDisabled = computed(() => booting.value || configFailed.value || config.value?.enabled === false);
    const isAdmin = computed(() => userStore.permissions.includes('*') || userStore.actionPermissions.includes('*'));
    const canManage = (material: MaterialVO) =>
      isAdmin.value || (Boolean(userStore.userInfo?.id) && material.uploaderId === userStore.userInfo?.id);

    const initialize = async () => {
      booting.value = true;
      configFailed.value = false;
      library.loadError.value = false;
      const loaded = await loadMaterialConfig(true);
      if (!loaded) {
        booting.value = false;
        configFailed.value = true;
        library.list.value = [];
        library.pagination.total = 0;
        return;
      }
      if (!loaded.enabled) {
        booting.value = false;
        library.list.value = [];
        library.pagination.total = 0;
        return;
      }
      try {
        await library.initialize();
      } finally {
        booting.value = false;
      }
    };

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        elementIconMode.value = false;
        library.keyword.value = '';
        library.type.value = props.initialType || '';
        library.selectedTags.value = [];
        library.pagination.page = 1;
        void initialize();
      },
      { immediate: true },
    );

    const runSearch = () => {
      if (browsingDisabled.value || elementIconMode.value) return;
      void library.search();
    };

    const selectTab = (value: MaterialTabValue) => {
      if (value === ELEMENT_PLUS_TAB.value) {
        elementIconMode.value = true;
        void loadElementIcons();
        return;
      }
      if (browsingDisabled.value) return;
      elementIconMode.value = false;
      void library.selectType(value);
    };

    const isActiveTab = (value: MaterialTabValue) => {
      if (value === ELEMENT_PLUS_TAB.value) return elementIconMode.value;
      return !elementIconMode.value && library.type.value === value;
    };

    const chooseElementIcon = (name: string) => {
      emit('select', {
        id: `element-plus:${name}`,
        name,
        type: 'icon',
        filename: '',
        contentType: 'image/svg+xml',
        url: elementIconValue(name),
        size: 0,
        width: null,
        height: null,
        sha256: '',
        uploaderId: '',
        uploaderName: 'Element Plus',
        spaceId: '',
        spaceName: '',
        tags: [],
        createdAt: '',
        updatedAt: '',
      } as MaterialVO);
    };

    const selectSpace = (value: string) => {
      if (browsingDisabled.value) return;
      void library.selectSpace(value);
    };

    const toggleTag = (tag: string) => {
      if (browsingDisabled.value) return;
      void library.toggleTag(tag);
    };

    const choose = (material: MaterialVO) => {
      emit('select', material);
    };

    const openUpload = () => {
      if (browsingDisabled.value) return;
      uploadVisible.value = true;
    };

    const refreshLibrary = async (resetPage = false) => {
      if (resetPage) library.pagination.page = 1;
      await library.loadSpaces();
      await library.loadTags();
      await library.load();
    };

    const handleUploaded = () => {
      void refreshLibrary(true);
    };

    const handleSpaceSaved = async (space: MaterialSpaceVO) => {
      await library.loadSpaces();
      if (space?.id) await library.selectSpace(space.id);
    };

    const handleEdited = () => {
      void refreshLibrary();
    };

    const openSpaceForm = () => {
      if (browsingDisabled.value) return;
      spaceFormVisible.value = true;
    };

    const openEdit = (material: MaterialVO) => {
      editing.value = material;
      editVisible.value = true;
    };

    const removeMaterial = async (material: MaterialVO) => {
      const confirmed = await confirmDelete(
        `确定删除物料「${material.name}」吗？删除后不再出现在物料库，已写入页面的资源地址仍可访问。`,
      );
      if (!confirmed) return;
      try {
        await deleteMaterialApi(material.id);
      } catch (error) {
        if (error instanceof ApiError && error.code === 1100) {
          if (library.list.value.length <= 1 && library.pagination.page > 1) {
            library.pagination.page -= 1;
          }
          await library.load();
        }
        return;
      }
      ElMessage.success('已删除物料');
      if (library.list.value.length <= 1 && library.pagination.page > 1) {
        library.pagination.page -= 1;
      }
      await refreshLibrary();
    };

    const renderNotice = (title: string, hint: string, action?: { label: string; onClick: () => void }) => (
      <div class={noticeClass}>
        <span class={noticeTitleClass}>{title}</span>
        {hint ? <span class={noticeHintClass}>{hint}</span> : null}
        {action ? (
          <Button size="small" onClick={action.onClick}>
            {action.label}
          </Button>
        ) : null}
      </div>
    );

    const renderSkeleton = () => (
      <div class={gridClass}>
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} class="h-[162px] animate-pulse rounded-lg border border-border-light bg-background-subtle" />
        ))}
      </div>
    );

    const renderCard = (material: MaterialVO) => (
      <div
        key={material.id}
        role="button"
        tabindex={0}
        class={cardClass}
        onClick={() => choose(material)}
        onKeydown={(event: KeyboardEvent) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          choose(material);
        }}
      >
        <div class={thumbAreaClass}>
          <MaterialPickerThumb material={material} />
          {canManage(material) ? (
            <div class={cardActionsClass} onClick={(event: MouseEvent) => event.stopPropagation()}>
              <IconButton
                tip="编辑物料"
                size={24}
                onClick={(event: MouseEvent) => {
                  event.stopPropagation();
                  openEdit(material);
                }}
              >
                <Pencil size={13} />
              </IconButton>
              <IconButton
                tip="删除物料"
                size={24}
                onClick={(event: MouseEvent) => {
                  event.stopPropagation();
                  void removeMaterial(material);
                }}
              >
                <Trash2 size={13} />
              </IconButton>
            </div>
          ) : null}
        </div>
        <div class="flex min-w-0 flex-col gap-0.5 px-2.5 py-2">
          <span
            class="truncate text-[12px] leading-4 text-foreground-emphasis"
            title={material.filename ? `${material.name}（${material.filename}）` : material.name}
          >
            {material.name || material.filename}
          </span>
          <span class="truncate text-[11px] leading-4 text-foreground-secondary">
            {MATERIAL_TYPE_LABELS[material.type]}
            {` · ${formatMaterialSize(material.size)}`}
            {material.width && material.height ? ` · ${material.width}×${material.height}` : ''}
          </span>
          <span
            class="truncate text-[11px] leading-4 text-foreground-secondary"
            title={`上传人：${material.uploaderName || '—'}${
              material.tags.length ? ` · 标签：${material.tags.join('、')}` : ''
            }`}
          >
            {material.uploaderName || '—'}
            {material.tags.length ? ` · #${material.tags.join(' #')}` : ''}
          </span>
        </div>
      </div>
    );

    const renderElementIconBody = () => {
      if (elementIconsLoading.value && !elementIcons.value.length) {
        return (
          <div class="flex h-[240px] items-center justify-center text-[12px] text-foreground-secondary">
            Element Plus 图标加载中…
          </div>
        );
      }
      if (elementIconsFailed.value) {
        return renderNotice('Element Plus 图标加载失败', '请检查网络后重试。', {
          label: '重试',
          onClick: () => void loadElementIcons(),
        });
      }
      if (!filteredElementIcons.value.length) {
        return renderNotice('没有找到匹配的图标', '换个关键词试试。');
      }
      return (
        <div class={elementIconGridClass}>
          {filteredElementIcons.value.map((icon) => (
            <button
              key={icon.name}
              type="button"
              class={elementIconButtonClass}
              title={icon.name}
              onClick={() => chooseElementIcon(icon.name)}
            >
              <ElIcon size={20}>{h(icon.component)}</ElIcon>
              <span class="w-full truncate text-[10px] leading-3">{icon.name}</span>
            </button>
          ))}
        </div>
      );
    };

    const renderBody = () => {
      if (elementIconMode.value) return renderElementIconBody();
      if (booting.value) return renderSkeleton();
      if (configFailed.value) {
        return renderNotice('无法获取物料配置', '请检查网络或稍后重试。', {
          label: '重新检查',
          onClick: () => void initialize(),
        });
      }
      if (config.value?.enabled === false) {
        return renderNotice(
          '物料功能已关闭',
          '后端已禁用物料库（enabled=false）；已写入页面的物料 URL 仍可正常访问。',
          {
            label: '重新检查',
            onClick: () => void initialize(),
          },
        );
      }
      if (library.loadError.value) {
        return renderNotice('物料列表加载失败', '请检查网络后重试。', {
          label: '重试',
          onClick: () => void library.load(),
        });
      }
      if (library.loading.value && !library.list.value.length) return renderSkeleton();
      if (!library.list.value.length) {
        const typeLabel = library.type.value ? MATERIAL_TYPE_LABELS[library.type.value] : '';
        const currentSpace = library.spaces.value.find((space) => space.id === library.spaceId.value);
        const canShowAll =
          Boolean(typeLabel) &&
          !library.keyword.value.trim() &&
          !library.selectedTags.value.length &&
          (currentSpace?.materialCount || 0) > 0;
        return renderNotice(
          library.keyword.value.trim() ? '没有找到匹配的物料' : `暂无${typeLabel}物料`,
          '换个关键词或类型试试，也可以直接上传新文件。',
          canShowAll ? { label: '查看全部类型', onClick: () => void library.selectType('') } : undefined,
        );
      }
      return (
        <div class={cn(gridClass, library.loading.value ? 'opacity-60' : '')}>{library.list.value.map(renderCard)}</div>
      );
    };

    return () => (
      <>
        <Dialog
          modelValue={props.modelValue}
          onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
          title="从物料库选择"
          width="min(980px, 94vw)"
          align-center
          contentPadding="20px"
          scrollable={false}
          appendToBody
        >
          {{
            default: () => (
              <div class={panelShellClass}>
                <div class="flex flex-wrap items-center gap-2">
                  {!elementIconMode.value ? (
                    <>
                      <ElSelect
                        modelValue={library.spaceId.value}
                        onUpdate:modelValue={selectSpace}
                        placeholder="选择空间"
                        filterable
                        disabled={browsingDisabled.value}
                        style={{ width: '180px' }}
                      >
                        {library.spaces.value.map((space) => (
                          <ElOption
                            key={space.id}
                            label={space.isDefault ? `${space.name}（默认）` : space.name}
                            value={space.id}
                          />
                        ))}
                      </ElSelect>
                      <Button size="small" disabled={browsingDisabled.value} onClick={openSpaceForm}>
                        <Plus size={14} />
                        新建空间
                      </Button>
                    </>
                  ) : null}
                  <div class="flex-1" />
                  <div class="inline-flex items-center gap-0.5 rounded-lg border border-border-light bg-background-subtle p-0.5">
                    {tabs.value.map((tab) => (
                      <button
                        key={tab.value || 'all'}
                        type="button"
                        class={cn(tabBaseClass, isActiveTab(tab.value) ? tabActiveClass : tabIdleClass)}
                        disabled={tab.value === ELEMENT_PLUS_TAB.value ? false : browsingDisabled.value}
                        onClick={() => selectTab(tab.value)}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <ElInput
                    modelValue={library.keyword.value}
                    onUpdate:modelValue={(value: string) => {
                      library.keyword.value = value;
                      if (!value && !elementIconMode.value) runSearch();
                    }}
                    onKeydown={(event: Event | KeyboardEvent) => {
                      const keyboardEvent = event as KeyboardEvent;
                      if (keyboardEvent.key !== 'Enter' || keyboardEvent.isComposing) return;
                      event.preventDefault();
                      runSearch();
                    }}
                    placeholder={elementIconMode.value ? '搜索 Element Plus 图标名称' : '搜索物料名称 / 文件名'}
                    clearable
                    disabled={browsingDisabled.value && !elementIconMode.value}
                    style={{ width: '210px' }}
                  />
                  {!elementIconMode.value ? (
                    <>
                      <Button size="small" disabled={browsingDisabled.value} onClick={runSearch}>
                        查询
                      </Button>
                      <Button size="small" type="primary" disabled={browsingDisabled.value} onClick={openUpload}>
                        <Upload size={14} />
                        上传物料
                      </Button>
                    </>
                  ) : null}
                </div>
                {!elementIconMode.value && library.tags.value.length ? (
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="shrink-0 text-[11px] leading-5 text-foreground-secondary">标签</span>
                    {library.tags.value.map((tag) => (
                      <button
                        key={tag.tag}
                        type="button"
                        class={cn(tagChipClass, library.selectedTags.value.includes(tag.tag) ? tagChipActiveClass : '')}
                        title={`${tag.count} 个物料`}
                        disabled={browsingDisabled.value}
                        onClick={() => toggleTag(tag.tag)}
                      >
                        <span>{tag.tag}</span>
                        <span class="text-[10px] opacity-70">{tag.count}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
                <div class="min-h-0 flex-1 overflow-y-auto pr-1">{renderBody()}</div>
                <div class="flex items-center justify-between gap-3">
                  <span class="text-[12px] text-foreground-secondary">
                    {elementIconMode.value
                      ? elementIconsLoading.value
                        ? 'Element Plus 图标加载中…'
                        : `共 ${filteredElementIcons.value.length} 个图标`
                      : browsingDisabled.value
                        ? ''
                        : `共 ${library.pagination.total} 个物料`}
                  </span>
                  {browsingDisabled.value || elementIconMode.value ? (
                    <span />
                  ) : (
                    <Pagination
                      modelValue={library.pagination}
                      layout="prev, pager, next"
                      pageSizes={[24]}
                      onChange={(page: number, pageSize: number) => void library.changePage(page, pageSize)}
                    />
                  )}
                </div>
              </div>
            ),
          }}
        </Dialog>
        <MaterialUploadDialog
          v-model={uploadVisible.value}
          api={materialApi}
          config={config.value}
          spaces={library.spaces.value}
          defaultSpaceId={library.spaceId.value}
          onUploaded={handleUploaded}
        />
        <MaterialEditDialog
          v-model={editVisible.value}
          api={materialApi}
          material={editing.value}
          config={config.value}
          spaces={library.spaces.value}
          onSaved={handleEdited}
          onMissing={handleEdited}
        />
        <MaterialSpaceFormDialog
          v-model={spaceFormVisible.value}
          api={materialApi}
          onSaved={handleSpaceSaved}
          onMissing={() => void refreshLibrary()}
        />
      </>
    );
  },
});
