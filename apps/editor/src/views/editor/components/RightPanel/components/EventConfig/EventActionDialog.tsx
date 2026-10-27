import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElMessage } from 'element-plus';
import { get } from 'lodash-es';
import { Button, Dialog } from '@free-code/ui';
import { FormList } from '@free-code/ui/Form';
import type { FormSchemaItem } from '@free-code/ui/Form';
import { usePageStore, useVariableStore } from '@free-code/store';
import type { Action } from '@free-code/types';
import FieldNameSelect from '@/components/CustomRenderers/FieldNameSelect';
import ApiArgsEditor, { apiArgDefaultMode, apiArgsToRows, hasApiArgs, rowsToApiArgs } from '@/components/ApiArgsEditor';
import type { ApiArgRow } from '@/components/ApiArgsEditor';

const ACTION_TYPES = [
  { value: 'callApi', label: '调用接口' },
  { value: 'refresh', label: '刷新接口' },
  { value: 'message', label: '消息提示' },
  { value: 'resetVariable', label: '重置变量' },
];

const MSG_TYPES = ['success', 'info', 'error', 'warning'];

const hintClass = 'mt-2 text-[12px] leading-[18px] text-[var(--el-text-color-secondary)]';

/** 重置变量的选择器配置：多选树，只选已有变量/属性路径，不在这里新建变量 */
const variableSchemaItem = {
  value: 'variablePaths',
  label: '变量',
  name: ['variablePaths'],
  props: {
    valueMode: 'name',
    allowCreate: false,
    multiple: true,
    placeholder: '选择变量或对象属性（可多选）',
  },
} as any;

/** 提示里展示的默认值 / 当前值（超长截断，避免撑破弹窗） */
const formatValue = (value: any) => {
  if (value === undefined) return 'undefined';
  const text = typeof value === 'string' ? `"${value}"` : JSON.stringify(value);
  const result = text === undefined ? String(value) : text;
  return result.length > 80 ? `${result.slice(0, 80)}…` : result;
};

/**
 * 事件动作编辑弹框：单个动作的 type/apiId/args(message 的 type/content / 重置变量的 path) 编辑。
 * - modelValue 控制显隐；action 仅用于打开时初始化本地草稿，取消不落库
 * - 表单由 FormList（schema 驱动，随 type 动态变化）+ Dialog 封装
 * - 「调用接口」可额外配一组请求参数：**只覆盖本次事件调用**（同名参数优先），
 *   留空则完全使用页面接口弹窗「入参」Tab 里的接口级请求参数
 * - 「重置变量」用变量树多选：变量本身 = 重置整个变量，对象属性 = 只重置该属性，可一次选多项
 * - 保存重建 params 并通过 saved 事件回传父组件（由父组件写回 config.events）
 */
export default defineComponent({
  name: 'EventActionDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    eventName: { type: String, default: '' },
    action: { type: Object as PropType<Action | null>, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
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
    }>({
      type: 'callApi',
      apiId: '',
      content: '',
      msgType: 'success',
      variablePaths: [],
    });
    const argsRows = ref<ApiArgRow[]>([]);

    /** 打开/切换动作时，从 action.params 回填本地草稿 */
    const initForm = () => {
      const action = props.action;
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
      argsRows.value = apiArgsToRows(
        { args: params.args, argModes: params.argModes, spreadArgs: params.spreadArgs },
        apiArgDefaultMode(apis.value[params.apiId]?.method),
      );
    };

    watch(
      () => [props.modelValue, props.action],
      () => {
        // 打开即初始化本地草稿；新增动作（action 为 null）得到空表单，取消不落库
        if (props.modelValue) initForm();
      },
      { immediate: true },
    );

    const apiOptions = computed(() =>
      Object.keys(apis.value).map((id) => ({ value: id, label: (apis.value[id] as any)?.name || id })),
    );

    /** 当前所选接口的请求方法：决定参数行是否显示 query/body 归置 */
    const currentMethod = computed(() => apis.value[form.apiId]?.method || 'GET');

    /** 按动作类型动态生成表单 Schema（args 字段只声明 label，用具名插槽覆盖） */
    const schema = computed<FormSchemaItem[]>(() => {
      const list: FormSchemaItem[] = [{ value: 'type', label: '动作类型', type: 'select', options: ACTION_TYPES }];
      if (form.type === 'callApi' || form.type === 'refresh') {
        list.push({
          value: 'apiId',
          label: '数据源',
          type: 'select',
          options: apiOptions.value,
          props: { clearable: true },
        });
      }
      if (form.type === 'callApi') list.push({ value: 'args', label: '请求参数覆盖' });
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
      return list;
    });

    /**
     * 实际会重置的路径：去重 + 去掉被祖先覆盖的后代（与运行时 resetPaths 同口径）。
     * 选了 `searchParams` 之后 `searchParams.size` 是多余的，预览与保存都不再带上它。
     */
    const effectivePaths = computed<string[]>(() => {
      const list = Array.from(new Set(form.variablePaths.map((path) => String(path || '').trim()).filter(Boolean)));
      return list.filter((path) => !list.some((otherPath) => otherPath !== path && path.startsWith(`${otherPath}.`)));
    });

    /**
     * 重置结果预览：逐条写明这次动作会把哪个值恢复成什么。
     * 默认值优先读重置基准（`varStore.defaults`，与运行时 reset 同一份数据），
     * 基准缺失时才回退页面变量定义；这样定义被某条运行时路径改脏时，预览也不会跟着说谎。
     * 选到属性级时只取默认值里的同名属性；变量已删除时提示运行时会跳过。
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
        emit('saved', { type: 'resetVariable', params: { paths } });
        emit('update:modelValue', false);
        return;
      }
      let params: Record<string, any>;
      if (form.type === 'message') {
        params = { content: form.content, type: form.msgType || 'success' };
      } else {
        params = { apiId: form.apiId };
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
      emit('saved', { type: form.type, params });
      emit('update:modelValue', false);
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title={props.eventName ? `编辑动作 · ${props.eventName}` : '编辑动作'}
        width="640px"
        align-center
        v-slots={{
          default: () => (
            <div>
              <FormList
                modelValue={form}
                schema={schema.value}
                v-slots={{
                  args: () => (
                    <ApiArgsEditor
                      modelValue={argsRows.value}
                      method={currentMethod.value}
                      onUpdate:modelValue={(rows: ApiArgRow[]) => (argsRows.value = rows)}
                    />
                  ),
                  variablePaths: () => <FieldNameSelect formData={form} item={variableSchemaItem} inline />,
                }}
              />
              {form.type === 'callApi' ? (
                <div class={hintClass}>
                  留空 =
                  直接使用接口自身的请求参数；这里配置的同名参数只覆盖本次事件调用。接口的默认参数在页面接口弹窗的
                  「入参」Tab 配置。
                </div>
              ) : null}
              {form.type === 'resetVariable' ? (
                <div class={hintClass}>
                  <div>
                    可多选：选变量本身 = 重置整个变量（对象整体恢复默认值），展开后选属性 =
                    只重置该属性；同时选祖先与属性时以祖先为准。默认值在左侧页面变量面板配置。
                  </div>
                  {resetPreviewLines.value.slice(0, 6).map((line) => (
                    <div key={line} class="mt-1">
                      {line}
                    </div>
                  ))}
                  {resetPreviewLines.value.length > 6 ? (
                    <div class="mt-1">…共 {resetPreviewLines.value.length} 项</div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ),
          footer: () => (
            <div class="flex justify-end gap-2">
              <Button onClick={() => emit('update:modelValue', false)}>取消</Button>
              <Button type="primary" onClick={handleSave}>
                保存
              </Button>
            </div>
          ),
        }}
      />
    );
  },
});
