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
} from 'element-plus';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Box,
  Brush,
  Coin,
  Collection,
  DataLine,
  Delete,
  InfoFilled,
  Plus,
  SetUp,
} from '@element-plus/icons-vue';
import { Icon } from '@iconify/vue';
import { css } from '@emotion/css';
import type {
  ComponentAsset,
  DataSource,
  DictItem,
  ModuleItem,
  ModuleStatus,
  ModuleVariable,
  RequestInterceptors,
  StyleSet,
} from '@free-code/types';
import { readStyleSetMode, sanitizeStyleSetTokens, STYLE_SET_MODE_LABELS } from '@free-code/types';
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
import { Card, Page, InterceptorConfigEntry } from '@free-code/ui';

type EnvKey = 'dev' | 'stg' | 'pre' | 'prd';
const ENV_KEYS: EnvKey[] = ['dev', 'stg', 'pre', 'prd'];
const ENV_LABEL: Record<EnvKey, string> = {
  dev: '开发环境',
  stg: '测试环境',
  pre: '预发布环境',
  prd: '生产环境',
};
const ENV_SHORT: Record<EnvKey, string> = { dev: '开发', stg: '测试', pre: '预发布', prd: '生产' };

interface EnvForm {
  apiPrefix: string;
  baseUrl: string;
  timeout: number | undefined;
  headerRows: { key: string; value: string }[];
  /** 模块级全局请求拦截器（L1；该模块 reference 数据源运行时按当前 env 生效） */
  interceptors: RequestInterceptors | null;
}

const clone = <T,>(value: T): T => (value == null ? value : JSON.parse(JSON.stringify(value)));
const emptyEnv = (): EnvForm => ({
  apiPrefix: '',
  baseUrl: '',
  timeout: undefined,
  headerRows: [],
  interceptors: null,
});

/* ======================== 样式 ======================== */

/** 模块信息头：返回、图标、标题、编码与元信息 */
const moduleHeaderClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '16px',
  minWidth: 0,
  '.el-button.is-text': {
    height: '32px',
    padding: '0 10px',
    color: 'var(--el-text-color-secondary)',
    '&:hover': {
      color: 'var(--el-text-color-primary)',
      background: 'var(--el-fill-color-light)',
    },
  },
});

const moduleIconClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  width: '48px',
  height: '48px',
  borderRadius: '12px',
  fontSize: '22px',
  fontWeight: 600,
  color: 'var(--el-color-primary)',
  background:
    'linear-gradient(135deg, color-mix(in srgb, var(--el-color-primary) 26%, transparent), color-mix(in srgb, var(--el-color-primary) 8%, transparent))',
  border: '1px solid color-mix(in srgb, var(--el-color-primary) 30%, transparent)',
});

const moduleMetaClass = css({
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '14px',
  fontSize: '12px',
  color: 'var(--el-text-color-secondary)',
});

const codeChipClass = css({
  padding: '1px 8px',
  border: '1px solid var(--el-border-color-lighter)',
  borderRadius: '6px',
  background: 'var(--el-fill-color-light)',
  color: 'var(--el-text-color-secondary)',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  fontSize: '12px',
  lineHeight: '18px',
});

/** 左导航 + 右面板 */
const layoutClass = css({
  flex: '1 1 0',
  minHeight: 0,
  display: 'flex',
  gap: '12px',
});

const sectionNavClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '2px',
  '.section-nav-item': {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    width: '100%',
    height: '38px',
    padding: '0 10px',
    border: 'none',
    borderRadius: '7px',
    background: 'transparent',
    color: 'var(--el-text-color-regular)',
    fontSize: '13px',
    textAlign: 'left',
    cursor: 'pointer',
    transition: 'background-color 0.2s, color 0.2s',
    '&:hover': {
      background: 'var(--el-fill-color-light)',
      color: 'var(--el-text-color-primary)',
    },
    '&.is-active': {
      background: 'color-mix(in srgb, var(--el-color-primary) 14%, transparent)',
      color: 'var(--el-color-primary)',
      fontWeight: 600,
    },
    '.nav-icon': {
      display: 'flex',
      fontSize: '16px',
      // Element Plus 图标组件只输出 <svg>，尺寸靠外层 .el-icon 提供；这里直接给 svg 定尺寸
      svg: {
        width: '16px',
        height: '16px',
      },
    },
    '.nav-count': {
      minWidth: '20px',
      height: '18px',
      marginLeft: 'auto',
      padding: '0 6px',
      borderRadius: '9px',
      background: 'var(--el-fill-color)',
      color: 'var(--el-text-color-secondary)',
      fontSize: '11px',
      fontWeight: 500,
      lineHeight: '18px',
      textAlign: 'center',
    },
    '&.is-active .nav-count': {
      background: 'color-mix(in srgb, var(--el-color-primary) 18%, transparent)',
      color: 'var(--el-color-primary)',
    },
  },
});

/** Card 的 card-content 是块级容器，这一层负责把「标题 / 内容 / 页脚」撑成三段式 */
const panelClass = css({
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
  minHeight: 0,
});

const sectionHeaderClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  flexShrink: 0,
  gap: '16px',
  padding: '14px 24px',
  borderBottom: '1px solid var(--el-border-color-lighter)',
});

const sectionTitleClass = css({
  fontSize: '15px',
  fontWeight: 600,
  lineHeight: '22px',
  color: 'var(--el-text-color-primary)',
});

const sectionDescClass = css({
  marginTop: '2px',
  fontSize: '12px',
  lineHeight: '18px',
  color: 'var(--el-text-color-secondary)',
});

const footerClass = css({
  display: 'flex',
  justifyContent: 'flex-end',
  gap: '10px',
  flexShrink: 0,
  padding: '12px 24px',
  borderTop: '1px solid var(--el-border-color-lighter)',
});

const formBodyClass = css({
  flex: '1 1 0',
  minHeight: 0,
  overflow: 'auto',
  padding: '20px 24px',
});

/** 基本信息两列栅格：短字段并排，长文本跨两列 */
const formGridClass = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  columnGap: '20px',
  maxWidth: '760px',
  '.span-2': {
    gridColumn: '1 / -1',
  },
});

const tableBodyClass = css({
  flex: '1 1 0',
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  padding: '16px 24px 20px',
});

const tableWrapClass = css({
  flex: '1 1 0',
  minHeight: 0,
});

/** 空数据直接铺一个居中的空状态，比「200px 表格 + 页脚提示」更完整 */
const emptyStateClass = css({
  flex: '1 1 0',
  minHeight: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
});

/** 环境切换：分段控件，比嵌套 card 页签更轻 */
const envSwitchClass = css({
  display: 'inline-flex',
  gap: '2px',
  flexShrink: 0,
  padding: '3px',
  background: 'var(--el-fill-color-light)',
  border: '1px solid var(--el-border-color-lighter)',
  borderRadius: '8px',
  '.env-switch-item': {
    padding: '5px 14px',
    border: 'none',
    borderRadius: '6px',
    background: 'transparent',
    color: 'var(--el-text-color-regular)',
    fontSize: '13px',
    cursor: 'pointer',
    transition: 'background-color 0.18s, color 0.18s',
    '&:hover': {
      color: 'var(--el-text-color-primary)',
    },
    '&.is-active': {
      background: 'color-mix(in srgb, var(--el-color-primary) 16%, var(--el-bg-color))',
      color: 'var(--el-color-primary)',
      fontWeight: 600,
    },
  },
});

const headerRowClass = css({
  display: 'flex',
  gap: '8px',
  marginBottom: '8px',
});

/** 关联样式：有序列表，越靠后优先级越高 */
const styleSetRowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
  padding: '10px 14px',
  border: '1px solid var(--el-border-color-lighter)',
  borderRadius: '8px',
  background: 'var(--el-bg-color)',
  '& + &': {
    marginTop: '8px',
  },
  '.style-set-priority': {
    flexShrink: 0,
    width: '22px',
    height: '22px',
    borderRadius: '50%',
    background: 'var(--el-fill-color)',
    color: 'var(--el-text-color-secondary)',
    fontSize: '12px',
    lineHeight: '22px',
    textAlign: 'center',
  },
  '.style-set-main': {
    flex: '1 1 0',
    minWidth: 0,
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  '.style-set-desc': {
    overflow: 'hidden',
    color: 'var(--el-text-color-secondary)',
    fontSize: '12px',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  '.style-set-actions': {
    flexShrink: 0,
    display: 'flex',
    gap: '2px',
  },
});

const styleSetToolbarClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  marginTop: '16px',
  paddingTop: '16px',
  borderTop: '1px solid var(--el-border-color-lighter)',
  '.el-select': {
    width: '260px',
  },
});

/* ======================== 页面 ======================== */

type SectionKey = 'basic' | 'env' | 'dicts' | 'stylesets' | 'datasources' | 'variables' | 'components';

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
          envForm[envKey].interceptors = env?.interceptors ? clone(env.interceptors) : null;
        });
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    const loadDicts = async () => {
      dictLoading.value = true;
      try {
        const { list } = await getDictListApi({ moduleId, page: 1, pageSize: 100 });
        dictList.value = list.filter((dict) => dict.moduleId === moduleId);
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
        dataSources.value = (await getDataSourceListApi({ moduleId, page: 1, pageSize: 100 })).list;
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
        variables.value = (await getVariableListApi({ moduleId, page: 1, pageSize: 100 })).list;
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

    const removeStyleSet = (id: string) => {
      styleSetIds.value = styleSetIds.value.filter((styleSetId) => styleSetId !== id);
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
          // 拦截器清空则不带（避免残留旧值覆盖运行时）
          if (env.interceptors) block.interceptors = env.interceptors;
          envs[envKey] = block;
        });
        const updated = await updateModuleApi(moduleId, { envs });
        ElMessage.success('环境配置已保存');
        detail.value = { ...detail.value!, ...updated };
      } finally {
        envSaving.value = false;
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
      { key: 'env', label: '环境配置', icon: SetUp, description: '按环境配置接口前缀、请求头与拦截器。' },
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
          <ElFormItem label="模块编码" class="span-2">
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
            <ElInput v-model={basicForm.icon} placeholder="图标名（可选，如 ep/box）" maxlength={50} />
          </ElFormItem>
          <ElFormItem label="描述" class="span-2">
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
        <ElForm labelWidth="110px" class={css({ maxWidth: '720px' })}>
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
                    onClick={() => envForm[activeEnv.value].headerRows.splice(index, 1)}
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
          <ElFormItem label="请求拦截器">
            <InterceptorConfigEntry
              caption={`L1 模块级（${ENV_LABEL[activeEnv.value]}）`}
              modelValue={envForm[activeEnv.value].interceptors}
              onUpdate:modelValue={(value: RequestInterceptors | null) => {
                envForm[activeEnv.value].interceptors = value;
              }}
            />
          </ElFormItem>
        </ElForm>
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
        <div class={css({ maxWidth: '760px' })}>
          {linkedStyleSets.value.length > 0 ? (
            <div>
              {linkedStyleSets.value.map((link, index) => (
                <div key={link.id} class={styleSetRowClass}>
                  <span class="style-set-priority">{index + 1}</span>
                  <div class="style-set-main">
                    <span class={css({ fontWeight: 500 })}>{link.styleSet?.name || link.id}</span>
                    {link.styleSet && <span class={codeChipClass}>{link.styleSet.code}</span>}
                    {link.styleSet ? (
                      <ElTag size="small" type={readStyleSetMode(link.styleSet.tokens) === 'both' ? 'info' : 'warning'}>
                        {STYLE_SET_MODE_LABELS[readStyleSetMode(link.styleSet.tokens)]}
                      </ElTag>
                    ) : (
                      <ElTag size="small" type="danger">
                        已失效
                      </ElTag>
                    )}
                    <span class="style-set-desc">
                      {link.styleSet
                        ? `${Object.keys(sanitizeStyleSetTokens(link.styleSet.tokens)).length} 项 · ${link.styleSet.description || '—'}`
                        : '样式集不存在，请移除'}
                    </span>
                  </div>
                  <div class="style-set-actions">
                    <ElButton
                      size="small"
                      text
                      icon={ArrowUp}
                      disabled={index === 0}
                      onClick={() => moveStyleSet(index, -1)}
                    />
                    <ElButton
                      size="small"
                      text
                      icon={ArrowDown}
                      disabled={index === linkedStyleSets.value.length - 1}
                      onClick={() => moveStyleSet(index, 1)}
                    />
                    <ElButton size="small" text type="danger" icon={Delete} onClick={() => removeStyleSet(link.id)} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <ElEmpty description="暂未关联样式集" imageSize={72} />
          )}
          {availableStyleSets.value.length > 0 && (
            <div class={styleSetToolbarClass}>
              <ElSelect v-model={pendingStyleSetId.value} placeholder="选择要关联的样式集" clearable>
                {availableStyleSets.value.map((styleSet) => (
                  <ElOption key={styleSet.id} label={`${styleSet.name}（${styleSet.code}）`} value={styleSet.id} />
                ))}
              </ElSelect>
              <ElButton type="primary" plain icon={Plus} disabled={!pendingStyleSetId.value} onClick={addStyleSet}>
                添加
              </ElButton>
              <span class={css({ fontSize: '12px', color: 'var(--el-text-color-secondary)' })}>
                新添加的样式集排在末尾，优先级更高
              </span>
            </div>
          )}
          {styleSets.value.length === 0 && !styleSetLoading.value && (
            <ElEmpty description="暂无样式集，请先在「样式集管理」中创建" imageSize={72} />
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
        case 'dicts':
          return renderGrid(
            dictColumns,
            dictList.value,
            dictLoading.value,
            {
              items: ({ row }: any) => row.items?.length ?? 0,
              remark: ({ row }: any) => <span class={css({ textAlign: 'left' })}>{row.remark || '—'}</span>,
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
              description: ({ row }: any) => <span class={css({ textAlign: 'left' })}>{row.description || '—'}</span>,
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
                <span class={css({ fontFamily: 'monospace', fontSize: '12px' })}>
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
              <Card padding="16px 20px">
                <div class={moduleHeaderClass}>
                  <ElButton text icon={ArrowLeft} onClick={() => router.push('/admin/modules')}>
                    返回列表
                  </ElButton>
                  <div class={moduleIconClass}>{renderModuleIcon()}</div>
                  <div class={css({ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0 })}>
                    <div class={css({ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px' })}>
                      <span
                        class={css({
                          fontSize: '19px',
                          fontWeight: 600,
                          lineHeight: '26px',
                          color: 'var(--el-text-color-primary)',
                        })}
                      >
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
                <Card padding="8px" class={css({ width: '208px', flexShrink: 0 })}>
                  <nav class={sectionNavClass}>
                    {sections.value.map((section) => (
                      <button
                        type="button"
                        key={section.key}
                        class={['section-nav-item', activeTab.value === section.key ? 'is-active' : '']}
                        onClick={() => (activeTab.value = section.key)}
                      >
                        <span class="nav-icon">{h(section.icon)}</span>
                        <span>{section.label}</span>
                        {section.count !== undefined && <span class="nav-count">{section.count}</span>}
                      </button>
                    ))}
                  </nav>
                </Card>

                <Card padding="0" class={css({ flex: '1 1 0', minWidth: 0 })}>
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
                              class={['env-switch-item', activeEnv.value === envKey ? 'is-active' : '']}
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
