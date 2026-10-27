import { computed, defineComponent, h, reactive, ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  ElButton,
  ElEmpty,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElMessage,
  ElOption,
  ElSelect,
  ElTag,
  ElTooltip,
} from 'element-plus';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Box,
  Brush,
  Coin,
  Collection,
  Connection,
  DataLine,
  Delete,
  InfoFilled,
  Plus,
  SetUp,
} from '@element-plus/icons-vue';
import { Icon } from '@iconify/vue';
import type {
  ComponentAsset,
  DataSource,
  DictItem,
  EnvKey,
  ModuleItem,
  ModuleStatus,
  ModuleVariable,
  RequestInterceptors,
  StyleSet,
} from '@free-code/types';
import {
  ENV_KEYS,
  ENV_LABELS as ENV_LABEL,
  ENV_SHORT_LABELS as ENV_SHORT,
  readStyleSetMode,
  sanitizeStyleSetTokens,
  STYLE_SET_MODE_LABELS,
} from '@free-code/types';
import { cn } from '@/utils/cn';
import { confirmDelete } from '@/utils/confirm';
import {
  getComponentListApi,
  getDataSourceListApi,
  getDictListApi,
  getModuleDetailApi,
  getStyleSetListApi,
  getVariableListApi,
  updateModuleApi,
} from '@/api';
import { VxeGridWrap, TableGrid, type ITableColumn } from '@free-code/plugins/vxe-grid';
import { Card, Page, InterceptorConfigEntry, IconPicker } from '@free-code/ui';
import { OFFLINE_ICON_NAMES } from '@/components/ReIcon/src/offlineIcon';

interface EnvForm {
  apiPrefix: string;
  baseUrl: string;
  timeout: number | undefined;
  headerRows: { key: string; value: string }[];
}

const clone = <T,>(value: T): T => (value == null ? value : JSON.parse(JSON.stringify(value)));
const emptyEnv = (): EnvForm => ({
  apiPrefix: '',
  baseUrl: '',
  timeout: undefined,
  headerRows: [],
});

/* ======================== 样式 ======================== */

/**
 * Card 自带未分层 Emotion 的 surface（背景 / 边框 / 10px 圆角），
 * 统一在这里用 `!` 覆盖，避免每个调用点重复解释。
 */
const surfaceCardClass = 'rounded-lg! border-border-light! bg-background-white!';

/** 模块信息头：返回、图标、标题、编码与元信息 */
const moduleHeaderClass = 'flex min-w-0 items-center gap-4';

/** 返回按钮：覆盖 ElButton.is-text 的默认高度 / 内边距 / 文字色（EP 样式未分层，需 `!`） */
const moduleBackButtonClass =
  'h-8! px-2.5! text-foreground-secondary! hover:bg-background-hover! hover:text-foreground-emphasis!';

const moduleIconClass =
  'flex size-12 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-linear-to-br from-primary/25 to-primary/10 text-[22px] font-semibold text-primary';

const moduleMetaClass = 'flex flex-wrap items-center gap-3.5 text-xs text-foreground-secondary';

const codeChipClass =
  'rounded-base border border-border-light bg-background-subtle px-2 py-px font-mono text-xs leading-4.5 text-foreground-secondary';

/** 左导航 + 右面板 */
const layoutClass = 'flex min-h-0 flex-1 gap-3';

const sectionNavClass = 'flex flex-col gap-0.5';

const sectionNavItemClass =
  'flex h-9.5 w-full cursor-pointer items-center gap-2.5 rounded-base border-0 px-2.5 text-left text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary';
const sectionNavItemIdleClass =
  'bg-transparent text-foreground hover:bg-background-hover hover:text-foreground-emphasis';
const sectionNavItemActiveClass = 'bg-primary/15 font-semibold text-primary';

/** Element Plus 图标组件只输出 <svg>，尺寸直接作用在子 svg 上 */
const sectionNavIconClass = 'flex text-base [&_svg]:size-4';

const sectionNavCountClass =
  'ml-auto h-4.5 min-w-5 rounded-full px-1.5 text-center text-[11px] font-medium leading-4.5 tabular-nums';
const sectionNavCountIdleClass = 'bg-background-emphasis text-foreground-secondary';
const sectionNavCountActiveClass = 'bg-primary/15 text-primary';

/** Card 的 card-content 是块级容器，这一层负责把「标题 / 内容 / 页脚」撑成三段式 */
const panelClass = 'flex h-full min-h-0 flex-col';

const sectionHeaderClass = 'flex shrink-0 items-center justify-between gap-4 border-b border-border-light px-6 py-3.5';

const sectionTitleClass = 'text-[15px] font-semibold leading-5.5 text-foreground-emphasis';

const sectionDescClass = 'mt-0.5 text-xs leading-4.5 text-foreground-secondary';

const footerClass = 'flex shrink-0 justify-end gap-2.5 border-t border-border-light px-6 py-3';

const formBodyClass = 'min-h-0 flex-1 overflow-auto px-6 py-5';

/** 基本信息两列栅格：短字段并排，长文本用 col-span-full 跨两列 */
const formGridClass = 'grid max-w-190 grid-cols-2 gap-x-5';

const tableBodyClass = 'flex min-h-0 flex-1 flex-col px-6 pt-4 pb-5';

const tableWrapClass = 'min-h-0 flex-1';

/** 空数据直接铺一个居中的空状态，比「200px 表格 + 页脚提示」更完整 */
const emptyStateClass = 'flex min-h-0 flex-1 items-center justify-center';

/** 环境切换：分段控件，比嵌套 card 页签更轻 */
const envSwitchClass = 'inline-flex shrink-0 gap-0.5 rounded-lg border border-border-light bg-background-subtle p-0.75';

const envSwitchItemClass =
  'cursor-pointer rounded-base border-0 px-3.5 py-1.25 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary';
const envSwitchItemIdleClass = 'bg-transparent text-foreground hover:text-foreground-emphasis';
const envSwitchItemActiveClass = 'bg-primary/15 font-semibold text-primary';

const headerRowClass = 'mb-2 flex gap-2';

/** 关联样式：有序列表，越靠后优先级越高 */
const styleSetRowClass =
  'flex items-center gap-3 rounded-lg border border-border-light bg-background-subtle px-3.5 py-2.5 transition-colors hover:border-primary/30';

const styleSetPriorityClass =
  'flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-semibold tabular-nums text-primary';
/** 两行结构：第一行名称 / 编码 / 模式，第二行条目数与描述 —— 名称不再被长描述挤成多行 */
const styleSetMainClass = 'flex min-w-0 flex-1 flex-col gap-1';
const styleSetTitleRowClass = 'flex min-w-0 items-center gap-2';
const styleSetNameClass = 'truncate text-[13px] font-medium text-foreground-emphasis';
const styleSetMetaClass = 'flex min-w-0 items-center gap-1.5 text-xs leading-4.5 text-foreground-secondary';
const styleSetDescClass = 'truncate';
const styleSetActionsClass = 'flex shrink-0 items-center gap-0.5';

/** 未关联时的占位：纯文字，避免和下面的虚线「添加」框抢视觉 */
const styleSetPlaceholderClass = 'px-4 py-6 text-center text-xs text-foreground-secondary';

/** 关联样式工具条（虚线框 = 可添加）：ElSelect 自带宽度（EP 样式未分层），用 `!` 覆盖 */
const styleSetToolbarClass =
  'mt-3 flex flex-wrap items-center gap-2.5 rounded-lg border border-dashed border-border bg-background-subtle/50 p-3';
const styleSetSelectClass = 'w-65!';

/* ======================== 页面 ======================== */

type SectionKey = 'basic' | 'env' | 'interceptors' | 'dicts' | 'stylesets' | 'datasources' | 'variables' | 'components';

interface SectionDef {
  key: SectionKey;
  label: string;
  icon: any;
  description: string;
  count?: number;
}

/** 模块详情聚合页：模块信息头 + 左侧分区导航 + 右侧内容面板 */
export default defineComponent({
  name: 'ModuleDetail',
  setup() {
    const route = useRoute();
    const router = useRouter();
    const moduleId = String(route.params.id);

    const detail = ref<ModuleItem | null>(null);

    const activeTab = ref<SectionKey>('basic');
    const basicSaving = ref(false);
    const envSaving = ref(false);

    const basicForm = reactive({
      name: '',
      status: 'enabled' as ModuleStatus,
      description: '',
      leader: '',
      icon: '',
    });

    const activeEnv = ref<EnvKey>('dev');
    const envForm = reactive<Record<EnvKey, EnvForm>>({
      dev: emptyEnv(),
      stg: emptyEnv(),
      pre: emptyEnv(),
      prd: emptyEnv(),
    });

    /** 模块级 L1 拦截器草稿（单个 Object，不区分环境） */
    const interceptorDraft = ref<RequestInterceptors | null>(null);
    const interceptorSaving = ref(false);

    const dictList = ref<DictItem[]>([]);
    const dictLoading = ref(false);

    const styleSets = ref<StyleSet[]>([]);
    const styleSetLoading = ref(false);
    /** 已关联样式集 id，顺序即叠加顺序（越靠后优先级越高） */
    const styleSetIds = ref<string[]>([]);
    const pendingStyleSetId = ref('');
    const styleSetSaving = ref(false);

    const dataSources = ref<DataSource[]>([]);
    const dataSourceLoading = ref(false);

    const components = ref<ComponentAsset[]>([]);
    const componentLoading = ref(false);

    const variables = ref<ModuleVariable[]>([]);
    const variableLoading = ref(false);

    const load = async () => {
      try {
        const module = await getModuleDetailApi(moduleId);
        // 拿不到模块（不存在 / 请求失败）就保持空白，不要把半截数据灌进表单
        if (!module) return;
        detail.value = module;
        basicForm.name = module.name;
        basicForm.status = module.status;
        basicForm.description = module.description || '';
        basicForm.leader = module.leader || '';
        basicForm.icon = module.icon || '';
        styleSetIds.value = [...(module.styleSetIds || [])];
        ENV_KEYS.forEach((envKey) => {
          const env = module.envs?.[envKey];
          envForm[envKey].apiPrefix = env?.apiPrefix || '';
          envForm[envKey].baseUrl = env?.baseUrl || '';
          envForm[envKey].timeout = env?.timeout;
          // 显式标成 Record<string, string>：`env?.headers || {}` 的联合类型会把 Object.entries 推成 unknown
          const headers: Record<string, string> = env?.headers || {};
          envForm[envKey].headerRows = Object.entries(headers).map(([key, value]) => ({ key, value }));
        });
        // L1 只在模块顶层，不存在 envs[env].interceptors 的写法
        interceptorDraft.value = module.interceptors ? clone(module.interceptors) : null;
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    const loadDicts = async () => {
      dictLoading.value = true;
      try {
        const { list } = await getDictListApi({ moduleIds: [moduleId], page: 1, pageSize: 100 });
        dictList.value = list.filter((dict) => dict.moduleIds.includes(moduleId));
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        dictLoading.value = false;
      }
    };

    const loadStyleSets = async () => {
      styleSetLoading.value = true;
      try {
        styleSets.value = (await getStyleSetListApi({ page: 1, pageSize: 100 })).list;
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        styleSetLoading.value = false;
      }
    };

    const loadDataSources = async () => {
      dataSourceLoading.value = true;
      try {
        dataSources.value = (await getDataSourceListApi({ moduleIds: [moduleId], page: 1, pageSize: 100 })).list;
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        dataSourceLoading.value = false;
      }
    };

    const loadComponents = async () => {
      componentLoading.value = true;
      try {
        components.value = (await getComponentListApi({ moduleId, page: 1, pageSize: 100 })).list;
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        componentLoading.value = false;
      }
    };

    const loadVariables = async () => {
      variableLoading.value = true;
      try {
        variables.value = (await getVariableListApi({ moduleIds: [moduleId], page: 1, pageSize: 100 })).list;
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        variableLoading.value = false;
      }
    };

    const styleSetMap = computed(() => new Map(styleSets.value.map((styleSet) => [String(styleSet.id), styleSet])));
    /** 保持模块保存的原始顺序；目录里查不到的 id 仍保留，避免保存时被静默丢弃 */
    const linkedStyleSets = computed(() =>
      styleSetIds.value.map((id) => ({ id, styleSet: styleSetMap.value.get(id) })),
    );
    const availableStyleSets = computed(() =>
      styleSets.value.filter((styleSet) => !styleSetIds.value.includes(String(styleSet.id))),
    );

    const addStyleSet = () => {
      if (!pendingStyleSetId.value) return;
      if (!styleSetIds.value.includes(pendingStyleSetId.value)) styleSetIds.value.push(pendingStyleSetId.value);
      pendingStyleSetId.value = '';
    };

    const removeStyleSet = async (styleSetId: string) => {
      const targetLink = linkedStyleSets.value.find((link) => link.id === styleSetId);
      const ok = await confirmDelete(`确定移除样式集「${targetLink?.styleSet?.name || styleSetId}」吗？`);
      if (!ok) return;
      styleSetIds.value = styleSetIds.value.filter((styleSetIdValue) => styleSetIdValue !== styleSetId);
    };

    const moveStyleSet = (index: number, offset: number) => {
      const targetIndex = index + offset;
      if (targetIndex < 0 || targetIndex >= styleSetIds.value.length) return;
      const nextIds = [...styleSetIds.value];
      [nextIds[index], nextIds[targetIndex]] = [nextIds[targetIndex], nextIds[index]];
      styleSetIds.value = nextIds;
    };

    const saveStyleSets = async () => {
      styleSetSaving.value = true;
      try {
        const updated = await updateModuleApi(moduleId, { styleSetIds: styleSetIds.value });
        ElMessage.success('关联样式已保存');
        detail.value = { ...detail.value!, ...updated };
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        styleSetSaving.value = false;
      }
    };

    const saveBasic = async () => {
      if (!basicForm.name.trim()) {
        ElMessage.warning('请填写模块名称');
        return;
      }
      basicSaving.value = true;
      try {
        const updated = await updateModuleApi(moduleId, {
          name: basicForm.name.trim(),
          status: basicForm.status,
          description: basicForm.description.trim(),
          leader: basicForm.leader.trim() || undefined,
          icon: basicForm.icon.trim() || undefined,
        });
        ElMessage.success('基本信息已保存');
        detail.value = { ...detail.value!, ...updated };
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        basicSaving.value = false;
      }
    };

    const saveEnv = async () => {
      envSaving.value = true;
      try {
        const envs: ModuleItem['envs'] = {};
        ENV_KEYS.forEach((envKey) => {
          const env = envForm[envKey];
          const headers: Record<string, string> = {};
          env.headerRows.forEach((headerRow) => {
            if (headerRow.key.trim()) headers[headerRow.key.trim()] = headerRow.value;
          });
          const block: ModuleItem['envs'][EnvKey] = {
            apiPrefix: env.apiPrefix.trim(),
            baseUrl: env.baseUrl.trim(),
            timeout: env.timeout ?? undefined,
            headers,
          };
          envs[envKey] = block;
        });
        const updated = await updateModuleApi(moduleId, { envs });
        ElMessage.success('环境配置已保存');
        detail.value = { ...detail.value!, ...updated };
      } finally {
        envSaving.value = false;
      }
    };

    /** 模块级 L1 拦截器：与 env 分区解耦，只提交顶层 interceptors */
    const saveInterceptors = async () => {
      interceptorSaving.value = true;
      try {
        // 清空时送 `{}` 而不是 null：`null` 可能被后端当成「不修改」，清不掉已有配置。
        const updated = await updateModuleApi(moduleId, { interceptors: interceptorDraft.value ?? {} });
        ElMessage.success('请求拦截器已保存');
        detail.value = { ...detail.value!, ...updated };
      } finally {
        interceptorSaving.value = false;
      }
    };

    const dictColumns: ITableColumn[] = [
      { field: 'dictType', title: '字典类型', width: 180 },
      { field: 'dictTypeName', title: '字典名称', width: 180 },
      { field: 'items', title: '条目数', width: 90, slots: { default: 'items' } },
      { field: 'remark', title: '备注', minWidth: 160, align: 'left', slots: { default: 'remark' } },
      { field: 'updatedAt', title: '更新时间', width: 175 },
    ];

    const sourceTypeLabel: Record<string, string> = {
      api: 'HTTP 接口',
      static: '静态数据',
      expression: '自定义表达式',
      database: 'SQL 数据库',
    };

    const dataSourceColumns: ITableColumn[] = [
      { field: 'code', title: '编码', width: 150 },
      { field: 'name', title: '名称', width: 160 },
      { field: 'sourceType', title: '类型', width: 130, slots: { default: 'sourceType' } },
      { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
      { field: 'description', title: '描述', minWidth: 180, align: 'left', slots: { default: 'description' } },
      { field: 'updatedAt', title: '更新时间', width: 175 },
    ];

    const componentStatusLabel: Record<string, string> = {
      draft: '草稿',
      published: '已发布',
      offline: '已下线',
      deprecated: '已废弃',
    };
    const componentVisibilityLabel: Record<string, string> = {
      platform: '平台内置',
      shared: '团队共享',
      module: '模块私有',
    };

    const componentColumns: ITableColumn[] = [
      { field: 'code', title: '编码', width: 150 },
      { field: 'name', title: '名称', width: 160 },
      { field: 'visibility', title: '可见性', width: 100, slots: { default: 'visibility' } },
      { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
      { field: 'version', title: '版本', width: 70, align: 'center' },
      { field: 'updatedAt', title: '更新时间', width: 175 },
    ];

    const variableValueTypeLabel: Record<string, string> = {
      string: '字符串',
      number: '数字',
      boolean: '布尔',
      object: '对象',
    };
    const variableStatusLabel: Record<string, string> = { enabled: '启用', disabled: '停用' };

    const variableColumns: ITableColumn[] = [
      { field: 'code', title: '编码', width: 150 },
      { field: 'name', title: '名称', width: 160 },
      { field: 'valueType', title: '值类型', width: 100, slots: { default: 'valueType' } },
      { field: 'value', title: '默认值', minWidth: 160, align: 'left', slots: { default: 'value' } },
      { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
      { field: 'updatedAt', title: '更新时间', width: 175 },
    ];

    const sections = computed<SectionDef[]>(() => [
      {
        key: 'basic',
        label: '基本信息',
        icon: InfoFilled,
        description: '模块的基础信息，将展示在模块列表与选择器中。',
      },
      { key: 'env', label: '环境配置', icon: SetUp, description: '按环境配置接口前缀、请求头与超时。' },
      {
        key: 'interceptors',
        label: '请求拦截器',
        icon: Connection,
        description: '模块级 L1 请求拦截器，对该模块的 reference 数据源生效，不区分环境。',
      },
      {
        key: 'dicts',
        label: '关联字典',
        icon: Collection,
        count: dictList.value.length,
        description: '模块可使用的字典类型。',
      },
      {
        key: 'stylesets',
        label: '关联样式',
        icon: Brush,
        count: styleSetIds.value.length,
        description: '按顺序叠加样式集，越靠后优先级越高；页面可在此基础上有选择地覆盖。',
      },
      {
        key: 'datasources',
        label: '数据源',
        icon: Coin,
        count: dataSources.value.length,
        description: '模块级数据源，编辑器中的页面接口可直接引用。',
      },
      {
        key: 'variables',
        label: '变量',
        icon: DataLine,
        count: variables.value.length,
        description: '模块级变量，可在页面表达式与事件中引用。',
      },
      {
        key: 'components',
        label: '组件',
        icon: Box,
        count: components.value.length,
        description: '模块私有的组合组件，仅在本模块的编辑器中可用。',
      },
    ]);

    /** 模块图标：支持 "ep:box" 这类 iconify 名称（也接受 "ep/box" 写法），否则退回首字 */
    const renderModuleIcon = () => {
      const iconName = (basicForm.icon || '').trim().replace('/', ':');
      if (/^[a-z0-9-]+:[a-z0-9-]+$/i.test(iconName)) return <Icon icon={iconName} />;
      const displayName = (detail.value?.name || '模').trim();
      return <span>{displayName.slice(0, 1)}</span>;
    };

    const renderFooter = () => {
      if (activeTab.value === 'basic') {
        return (
          <div class={footerClass}>
            <ElButton type="primary" loading={basicSaving.value} onClick={saveBasic}>
              保存基本信息
            </ElButton>
          </div>
        );
      }
      if (activeTab.value === 'env') {
        return (
          <div class={footerClass}>
            <ElButton type="primary" loading={envSaving.value} onClick={saveEnv}>
              保存环境配置
            </ElButton>
          </div>
        );
      }
      if (activeTab.value === 'interceptors') {
        return (
          <div class={footerClass}>
            <ElButton type="primary" loading={interceptorSaving.value} onClick={saveInterceptors}>
              保存请求拦截器
            </ElButton>
          </div>
        );
      }
      if (activeTab.value === 'stylesets') {
        return (
          <div class={footerClass}>
            <ElButton type="primary" loading={styleSetSaving.value} onClick={saveStyleSets}>
              保存关联样式
            </ElButton>
          </div>
        );
      }
      return null;
    };

    const renderBasic = () => (
      <div class={formBodyClass}>
        <ElForm labelWidth="96px" class={formGridClass}>
          <ElFormItem label="模块编码" class="col-span-full">
            <ElInput modelValue={detail.value?.code || ''} disabled />
          </ElFormItem>
          <ElFormItem label="模块名称" required>
            <ElInput v-model={basicForm.name} placeholder="如 山西新能源" maxlength={50} />
          </ElFormItem>
          <ElFormItem label="状态">
            <ElSelect v-model={basicForm.status} style={{ width: '100%' }}>
              <ElOption label="启用" value="enabled" />
              <ElOption label="停用" value="disabled" />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="负责人">
            <ElInput v-model={basicForm.leader} placeholder="负责人姓名" maxlength={50} />
          </ElFormItem>
          <ElFormItem label="图标">
            <IconPicker
              v-model={basicForm.icon}
              prefix="ep"
              icons={OFFLINE_ICON_NAMES}
              placeholder="图标名（可选，如 ep:box）"
              clearable
            />
          </ElFormItem>
          <ElFormItem label="描述" class="col-span-full">
            <ElInput
              v-model={basicForm.description}
              type="textarea"
              rows={4}
              placeholder="模块描述"
              maxlength={200}
              showWordLimit
            />
          </ElFormItem>
        </ElForm>
      </div>
    );

    const renderEnv = () => (
      <div class={formBodyClass}>
        <ElForm labelWidth="110px" class="max-w-180">
          <ElFormItem label="API 前缀">
            <ElInput v-model={envForm[activeEnv.value].apiPrefix} placeholder="/api" maxlength={100} />
          </ElFormItem>
          <ElFormItem label="Base URL">
            <ElInput v-model={envForm[activeEnv.value].baseUrl} placeholder="https://api.example.com" maxlength={200} />
          </ElFormItem>
          <ElFormItem label="超时(ms)">
            <ElInputNumber v-model={envForm[activeEnv.value].timeout} min={0} step={1000} style={{ width: '240px' }} />
          </ElFormItem>
          <ElFormItem label="请求头">
            <div style={{ width: '100%' }}>
              {envForm[activeEnv.value].headerRows.map((headerRow, index) => (
                <div key={index} class={headerRowClass}>
                  <ElInput v-model={headerRow.key} placeholder="Header 名" style={{ width: '38%' }} />
                  <ElInput v-model={headerRow.value} placeholder="值" style={{ flex: 1 }} />
                  <ElButton
                    icon={Delete}
                    text
                    type="danger"
                    onClick={async () => {
                      const targetHeader = envForm[activeEnv.value].headerRows[index];
                      if (!targetHeader) return;
                      const ok = await confirmDelete(
                        `确定删除请求头「${targetHeader.key || `第 ${index + 1} 项`}」吗？`,
                      );
                      if (!ok) return;
                      envForm[activeEnv.value].headerRows.splice(index, 1);
                    }}
                  />
                </div>
              ))}
              <ElButton
                size="small"
                plain
                icon={Plus}
                onClick={() => envForm[activeEnv.value].headerRows.push({ key: '', value: '' })}
              >
                添加请求头
              </ElButton>
            </div>
          </ElFormItem>
        </ElForm>
      </div>
    );

    const renderInterceptors = () => (
      <div class={formBodyClass}>
        <div class="flex max-w-180 flex-col gap-3">
          <div class="space-y-1 text-xs leading-4.5 text-foreground-secondary">
            <div>模块级 L1 拦截器，对引用本模块数据源（reference）的页面生效，所有环境共用一套。</div>
            <div>运行时按「L1 模块 → L2 页面 → L3 接口」顺序执行，后置拦截反向折返。</div>
          </div>
          <InterceptorConfigEntry
            caption="L1 模块级"
            modelValue={interceptorDraft.value}
            onUpdate:modelValue={(value: RequestInterceptors | null) => {
              interceptorDraft.value = value;
            }}
          />
        </div>
      </div>
    );

    /** 表格类分区共用同一外壳：撑满剩余高度 + 空数据引导 */
    const renderGrid = (
      columns: ITableColumn[],
      data: Record<string, any>[],
      loading: boolean,
      slots: Record<string, (params: any) => any>,
      hint: string,
    ) => (
      <div class={tableBodyClass}>
        {data.length === 0 && !loading ? (
          <div class={emptyStateClass}>
            <ElEmpty description={hint} imageSize={72} />
          </div>
        ) : (
          <div class={tableWrapClass}>
            <VxeGridWrap
              columns={columns}
              data={data}
              loading={loading}
              autoHeight
              options={{ height: '100%', minHeight: 0 }}
            >
              {{
                default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
                  <TableGrid
                    columns={dynamicColumns}
                    tableData={dynamicData}
                    gridOptions={dynamicOptions}
                    v-slots={slots}
                  />
                ),
              }}
            </VxeGridWrap>
          </div>
        )}
      </div>
    );

    const renderStyleSets = () => (
      <div class={formBodyClass}>
        <div class="max-w-190">
          {linkedStyleSets.value.length > 0 ? (
            <div class="flex flex-col gap-2">
              {linkedStyleSets.value.map((link, index) => (
                <div key={link.id} class={styleSetRowClass}>
                  <span class={styleSetPriorityClass}>{index + 1}</span>
                  <div class={styleSetMainClass}>
                    <div class={styleSetTitleRowClass}>
                      <span class={styleSetNameClass}>{link.styleSet?.name || link.id}</span>
                      {link.styleSet && <span class={cn(codeChipClass, 'shrink-0')}>{link.styleSet.code}</span>}
                      {link.styleSet ? (
                        <ElTag
                          size="small"
                          class="shrink-0"
                          type={readStyleSetMode(link.styleSet.tokens) === 'both' ? 'info' : 'warning'}
                        >
                          {STYLE_SET_MODE_LABELS[readStyleSetMode(link.styleSet.tokens)]}
                        </ElTag>
                      ) : (
                        <ElTag size="small" type="danger" class="shrink-0">
                          已失效
                        </ElTag>
                      )}
                    </div>
                    <div class={styleSetMetaClass}>
                      {link.styleSet ? (
                        <>
                          <span class="shrink-0">
                            {Object.keys(sanitizeStyleSetTokens(link.styleSet.tokens)).length} 项
                          </span>
                          <span class="shrink-0 text-foreground-disabled">·</span>
                          <span class={styleSetDescClass}>{link.styleSet.description || '—'}</span>
                        </>
                      ) : (
                        <span>样式集不存在，请移除</span>
                      )}
                    </div>
                  </div>
                  <div class={styleSetActionsClass}>
                    <ElTooltip content="上移（降低优先级）" placement="top">
                      <ElButton
                        size="small"
                        text
                        icon={ArrowUp}
                        disabled={index === 0}
                        onClick={() => moveStyleSet(index, -1)}
                      />
                    </ElTooltip>
                    <ElTooltip content="下移（提高优先级）" placement="top">
                      <ElButton
                        size="small"
                        text
                        icon={ArrowDown}
                        disabled={index === linkedStyleSets.value.length - 1}
                        onClick={() => moveStyleSet(index, 1)}
                      />
                    </ElTooltip>
                    <ElTooltip content="移除" placement="top">
                      <ElButton size="small" text type="danger" icon={Delete} onClick={() => removeStyleSet(link.id)} />
                    </ElTooltip>
                  </div>
                </div>
              ))}
            </div>
          ) : styleSets.value.length > 0 ? (
            <div class={styleSetPlaceholderClass}>还没有关联样式集，从下方选择后点击「添加」</div>
          ) : null}
          {styleSets.value.length === 0 && !styleSetLoading.value && (
            <ElEmpty description="暂无样式集，请先在「样式集管理」中创建" imageSize={72} />
          )}
          {styleSets.value.length > 0 && (
            <div class={styleSetToolbarClass}>
              <ElSelect
                v-model={pendingStyleSetId.value}
                placeholder={availableStyleSets.value.length ? '选择要关联的样式集' : '全部样式集已关联'}
                clearable
                disabled={availableStyleSets.value.length === 0}
                class={styleSetSelectClass}
              >
                {availableStyleSets.value.map((styleSet) => (
                  <ElOption key={styleSet.id} label={`${styleSet.name}（${styleSet.code}）`} value={styleSet.id} />
                ))}
              </ElSelect>
              <ElButton type="primary" plain icon={Plus} disabled={!pendingStyleSetId.value} onClick={addStyleSet}>
                添加
              </ElButton>
              <span class="text-xs text-foreground-secondary">
                {availableStyleSets.value.length ? '新添加的样式集排在末尾，优先级更高' : '已关联全部可用样式集'}
              </span>
            </div>
          )}
        </div>
      </div>
    );

    const renderBody = () => {
      switch (activeTab.value) {
        case 'basic':
          return renderBasic();
        case 'env':
          return renderEnv();
        case 'interceptors':
          return renderInterceptors();
        case 'dicts':
          return renderGrid(
            dictColumns,
            dictList.value,
            dictLoading.value,
            {
              items: ({ row }: any) => row.items?.length ?? 0,
              remark: ({ row }: any) => <span class="text-left">{row.remark || '—'}</span>,
            },
            '暂无关联字典，请先在「字典管理」中创建并绑定本模块',
          );
        case 'stylesets':
          return renderStyleSets();
        case 'datasources':
          return renderGrid(
            dataSourceColumns,
            dataSources.value,
            dataSourceLoading.value,
            {
              sourceType: ({ row }: any) => (
                <ElTag size="small">{sourceTypeLabel[row.sourceType] || row.sourceType}</ElTag>
              ),
              status: ({ row }: any) => (
                <ElTag size="small" type={row.status === 'enabled' ? 'success' : 'info'}>
                  {row.status === 'enabled' ? '启用' : '停用'}
                </ElTag>
              ),
              description: ({ row }: any) => <span class="text-left">{row.description || '—'}</span>,
            },
            '暂无数据源，请先在「数据源管理」中创建',
          );
        case 'variables':
          return renderGrid(
            variableColumns,
            variables.value,
            variableLoading.value,
            {
              valueType: ({ row }: any) => (
                <ElTag size="small" type="info">
                  {variableValueTypeLabel[row.valueType] || row.valueType}
                </ElTag>
              ),
              value: ({ row }: any) => (
                <span class="font-mono text-xs">
                  {row.value == null || row.value === ''
                    ? '—'
                    : typeof row.value === 'object'
                      ? JSON.stringify(row.value)
                      : String(row.value)}
                </span>
              ),
              status: ({ row }: any) => (
                <ElTag size="small" type={row.status === 'enabled' ? 'success' : 'info'}>
                  {variableStatusLabel[row.status] || row.status}
                </ElTag>
              ),
            },
            '暂无模块变量，请先在「变量管理」中创建',
          );
        case 'components':
          return renderGrid(
            componentColumns,
            components.value,
            componentLoading.value,
            {
              visibility: ({ row }: any) => (
                <ElTag size="small" type="primary">
                  {componentVisibilityLabel[row.visibility] || row.visibility}
                </ElTag>
              ),
              status: ({ row }: any) => (
                <ElTag
                  size="small"
                  type={
                    row.status === 'published'
                      ? 'success'
                      : row.status === 'draft'
                        ? 'warning'
                        : row.status === 'offline'
                          ? 'info'
                          : 'danger'
                  }
                >
                  {componentStatusLabel[row.status] || row.status}
                </ElTag>
              ),
            },
            '暂无组合组件，请在编辑器中选中元素后「存为组合组件」',
          );
        default:
          return null;
      }
    };

    onMounted(() => {
      load();
      loadDicts();
      loadStyleSets();
      loadDataSources();
      loadComponents();
      loadVariables();
    });

    return () => {
      const activeSection = sections.value.find((section) => section.key === activeTab.value) || sections.value[0];
      return (
        <Page
          v-slots={{
            header: () => (
              <Card padding="16px 20px" class={surfaceCardClass}>
                <div class={moduleHeaderClass}>
                  <ElButton
                    text
                    icon={ArrowLeft}
                    class={moduleBackButtonClass}
                    onClick={() => router.push('/admin/modules')}
                  >
                    返回列表
                  </ElButton>
                  <div class={moduleIconClass}>{renderModuleIcon()}</div>
                  <div class="flex min-w-0 flex-col gap-1.5">
                    <div class="flex flex-wrap items-center gap-2.5">
                      <span class="text-[19px] font-semibold leading-6.5 text-foreground-emphasis">
                        {detail.value?.name || '模块详情'}
                      </span>
                      {detail.value && (
                        <ElTag size="small" type={detail.value.status === 'enabled' ? 'success' : 'info'}>
                          {detail.value.status === 'enabled' ? '启用' : '停用'}
                        </ElTag>
                      )}
                    </div>
                    <div class={moduleMetaClass}>
                      {detail.value?.code && <span class={codeChipClass}>{detail.value.code}</span>}
                      <span>负责人：{detail.value?.leader || '—'}</span>
                      <span>更新于 {detail.value?.updatedAt || '—'}</span>
                    </div>
                  </div>
                </div>
              </Card>
            ),
            default: () => (
              <div class={layoutClass}>
                <Card padding="8px" class={cn(surfaceCardClass, 'w-52 shrink-0')}>
                  <nav class={sectionNavClass}>
                    {sections.value.map((section) => (
                      <button
                        type="button"
                        key={section.key}
                        class={cn(
                          sectionNavItemClass,
                          activeTab.value === section.key ? sectionNavItemActiveClass : sectionNavItemIdleClass,
                        )}
                        onClick={() => (activeTab.value = section.key)}
                      >
                        <span class={sectionNavIconClass}>{h(section.icon)}</span>
                        <span>{section.label}</span>
                        {section.count !== undefined && (
                          <span
                            class={cn(
                              sectionNavCountClass,
                              activeTab.value === section.key ? sectionNavCountActiveClass : sectionNavCountIdleClass,
                            )}
                          >
                            {section.count}
                          </span>
                        )}
                      </button>
                    ))}
                  </nav>
                </Card>

                <Card padding="0" class={cn(surfaceCardClass, 'flex-1 min-w-0')}>
                  <div class={panelClass}>
                    <div class={sectionHeaderClass}>
                      <div>
                        <div class={sectionTitleClass}>{activeSection.label}</div>
                        <div class={sectionDescClass}>
                          {activeTab.value === 'env'
                            ? `按环境配置接口前缀、请求头与拦截器；当前编辑「${ENV_LABEL[activeEnv.value]}」。`
                            : activeSection.description}
                        </div>
                      </div>
                      {activeTab.value === 'env' && (
                        <div class={envSwitchClass}>
                          {ENV_KEYS.map((envKey) => (
                            <button
                              type="button"
                              key={envKey}
                              class={cn(
                                envSwitchItemClass,
                                activeEnv.value === envKey ? envSwitchItemActiveClass : envSwitchItemIdleClass,
                              )}
                              onClick={() => (activeEnv.value = envKey)}
                            >
                              {ENV_SHORT[envKey]}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    {renderBody()}
                    {renderFooter()}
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
