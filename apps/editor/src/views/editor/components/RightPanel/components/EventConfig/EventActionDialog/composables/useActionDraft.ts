import { computed, reactive, ref, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import { ElMessage } from 'element-plus';
import { get } from 'lodash-es';
import type { FormSchemaItem } from '@free-code/ui/Form';
import { usePageStore, useVariableStore } from '@free-code/store';
import type { Action } from '@free-code/types';
import { apiArgDefaultMode, apiArgsToRows, hasApiArgs, rowsToApiArgs } from '@/components/ApiArgsEditor';
import type { ApiArgRow } from '@/components/ApiArgsEditor';
import { ACTION_TYPES, MSG_TYPES, setVariableSchemaItem, variableSchemaItem } from '../constants';
import { formatValue } from '../utils';

/** 动作草稿表单（弹框壳与类型字段区共用） */
export interface ActionDraftApi {
  form: {
    type: string;
    apiId: string;
    content: string;
    msgType: string;
    variablePaths: string[];
    variablePath: string;
    variableValue: string;
  };
  argsRows: Ref<ApiArgRow[]>;
  /** 当前所选接口的请求方法：决定参数行是否显示 query/body 归置 */
  currentMethod: ComputedRef<string>;
  schema: ComputedRef<FormSchemaItem[]>;
  /** 逐条写明这次动作会把哪个值恢复成什么 */
  resetPreviewLines: ComputedRef<string[]>;
  handleSave: () => void;
}

export interface ActionDraftOptions {
  modelValue: () => boolean;
  action: () => Action | null;
  onSaved: (payload: { type: string; params: Record<string, any> }) => void;
  onClose: () => void;
}

export function useActionDraft(options: ActionDraftOptions): ActionDraftApi {
  const pageStore = usePageStore();
  const varStore = useVariableStore();
  const apis = computed(() => pageStore.apis || {});

  // 本地编辑表单（与 action 隔离，取消不落库）
  const form = reactive<{
    type: string;
    apiId: string;
    content: string;
    msgType: string;
    variablePaths: string[];
    variablePath: string;
    variableValue: string;
    filename: string;
  }>({
    type: 'callApi',
    apiId: '',
    content: '',
    msgType: 'success',
    variablePaths: [],
    variablePath: '',
    variableValue: '',
    filename: '',
  });
  const argsRows = ref<ApiArgRow[]>([]);

  const initForm = () => {
    const action = options.action();
    const params = action?.params || {};
    form.type = action?.type || 'callApi';
    form.apiId = params.apiId || '';
    form.content = params.content || '';
    form.msgType = params.type || 'success';
    form.variablePaths = Array.isArray(params.paths)
      ? params.paths.map(String)
      : params.path
        ? [String(params.path)]
        : [];
    form.variablePath = Array.isArray(params.path) ? params.path.join('.') : String(params.path || '');
    form.variableValue =
      params.value === undefined || params.value === null
        ? ''
        : typeof params.value === 'string'
          ? params.value
          : JSON.stringify(params.value);
    form.filename = String(params.filename || '');
    argsRows.value = apiArgsToRows(
      { args: params.args, argModes: params.argModes, spreadArgs: params.spreadArgs },
      apiArgDefaultMode(apis.value[params.apiId]?.method),
    );
  };

  watch(
    () => [options.modelValue(), options.action()],
    () => {
      // 打开即初始化本地草稿；新增动作（action 为 null）得到空表单
      if (options.modelValue()) initForm();
    },
    { immediate: true },
  );

  const apiOptions = computed(() =>
    Object.keys(apis.value).map((id) => ({ value: id, label: (apis.value[id] as any)?.name || id })),
  );

  const currentMethod = computed(() => apis.value[form.apiId]?.method || 'GET');

  /** 按动作类型动态生成表单 Schema（args 字段只声明 label，用具名插槽覆盖） */
  const schema = computed<FormSchemaItem[]>(() => {
    const list: FormSchemaItem[] = [{ value: 'type', label: '动作类型', type: 'select', options: ACTION_TYPES }];
    if (form.type === 'callApi' || form.type === 'refresh' || form.type === 'download') {
      list.push({
        value: 'apiId',
        label: '数据源',
        type: 'select',
        options: apiOptions.value,
        props: { clearable: true },
      });
    }
    if (form.type === 'callApi' || form.type === 'download') {
      list.push({ value: 'args', label: '请求参数覆盖' });
    }
    if (form.type === 'download') {
      list.push({
        value: 'filename',
        label: '文件名',
        type: 'input',
        props: { placeholder: '留空则用响应头里的文件名' },
      });
    }
    if (form.type === 'message') {
      list.push(
        {
          value: 'msgType',
          label: '提示类型',
          type: 'select',
          options: MSG_TYPES.map((type) => ({ value: type, label: type })),
        },
        { value: 'content', label: '提示内容', type: 'input' },
      );
    }
    if (form.type === 'resetVariable') {
      // 控件用具名插槽覆盖为变量树（变量名为根、对象属性逐层展开，任一节点可选）
      list.push({ ...variableSchemaItem, required: true });
    }
    if (form.type === 'setVariable') {
      list.push(
        { ...setVariableSchemaItem, required: true },
        {
          value: 'variableValue',
          label: '变量值',
          type: 'input',
          props: { placeholder: 'true / false / 1 / 文本 / {{ vars.x }}' },
        },
      );
    }
    return list;
  });

  /**
   * 实际重置路径：去重 + 去掉被祖先覆盖的后代（与 resetPaths 同口径）。
   */
  const effectivePaths = computed<string[]>(() => {
    const list = Array.from(new Set(form.variablePaths.map((path) => String(path || '').trim()).filter(Boolean)));
    return list.filter((path) => !list.some((otherPath) => otherPath !== path && path.startsWith(`${otherPath}.`)));
  });

  /**
   * 重置预览：优先读重置基准 defaults，缺失才回退定义，避免预览跟着被改脏的定义说谎。
   */
  const resetPreviewLines = computed<string[]>(() =>
    effectivePaths.value.map((path) => {
      const [rootName, ...rest] = path.split('.').filter(Boolean);
      const definition = (pageStore.variables || []).find((variableItem) => variableItem.name === rootName);
      if (!definition) return `${path} → 变量已不存在，执行时会跳过`;
      const baseline = Object.prototype.hasOwnProperty.call(varStore.defaults, rootName)
        ? varStore.defaults[rootName]
        : definition.defaultValue;
      const defaultValue = rest.length ? get(baseline, rest) : baseline;
      const currentValue = rest.length ? get(varStore.values, [rootName, ...rest]) : varStore.values[rootName];
      const scope = rest.length ? '只重置该属性' : '重置整个变量';
      return `${path} → ${scope}，默认值 ${formatValue(defaultValue)}（当前 ${formatValue(currentValue)}）`;
    }),
  );

  const handleSave = () => {
    // 重置变量：只存完整路径数组，值由运行时从重置基准（定义默认值的独立快照）取
    if (form.type === 'resetVariable') {
      const paths = effectivePaths.value;
      if (!paths.length) {
        ElMessage.warning('请选择要重置的变量');
        return;
      }
      options.onSaved({ type: 'resetVariable', params: { paths } });
      options.onClose();
      return;
    }
    if (form.type === 'setVariable') {
      const path = form.variablePath.trim();
      if (!path) {
        ElMessage.warning('请选择要设置的变量');
        return;
      }
      options.onSaved({ type: 'setVariable', params: { path, value: form.variableValue } });
      options.onClose();
      return;
    }
    let params: Record<string, any>;
    if (form.type === 'message') {
      params = { content: form.content, type: form.msgType || 'success' };
    } else {
      params = { apiId: form.apiId };
      if (form.type === 'download') {
        const filename = form.filename.trim();
        if (filename) params.filename = filename;
        const overrides = rowsToApiArgs(argsRows.value, apiArgDefaultMode(currentMethod.value));
        if (hasApiArgs(overrides)) {
          params.args = overrides.args;
          params.argModes = overrides.argModes;
          if (overrides.spreadArgs) params.spreadArgs = overrides.spreadArgs;
        }
      }
      if (form.type === 'callApi') {
        // 只存覆盖项：没配就整段不写，运行时由接口级 requestArgs 兜底
        const overrides = rowsToApiArgs(argsRows.value, apiArgDefaultMode(currentMethod.value));
        if (hasApiArgs(overrides)) {
          params.args = overrides.args;
          params.argModes = overrides.argModes;
          if (overrides.spreadArgs) params.spreadArgs = overrides.spreadArgs;
        }
      }
    }
    options.onSaved({ type: form.type, params });
    options.onClose();
  };

  return { form, argsRows, currentMethod, schema, resetPreviewLines, handleSave };
}
