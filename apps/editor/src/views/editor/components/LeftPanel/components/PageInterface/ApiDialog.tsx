import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElButton } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { Dialog } from '@free-code/ui';
import { FormList } from '@free-code/ui/Form';
import type { FormSchemaItem } from '@free-code/ui/Form';
import { CodeEditor } from '@free-code/ui/src/CodeEditor';
import { usePageStore } from '@free-code/store';
import { createId } from '@free-code/utils';
import type { ApiDefinition, ApiSourceType } from '@free-code/types';

const SOURCE_TYPES: { value: ApiSourceType; label: string }[] = [
  { value: 'api', label: '接口 (api)' },
  { value: 'static', label: '静态数据 (static)' },
  { value: 'expression', label: '表达式 (expression)' },
  { value: 'database', label: '数据库 (database)' },
];

const METHODS = ['GET', 'POST', 'PUT', 'DELETE'];

interface ApiForm {
  id: string;
  name: string;
  description: string;
  sourceType: ApiSourceType;
  autoLoad: boolean;
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  sourceField: string;
  params: string;
  resultCode: string;
  resultCodeValue: string;
  resultData: string;
  resultMsg: string;
  data: string;
  expression: string;
  connection: string;
  sql: string;
}

const createEmptyForm = (): ApiForm => ({
  id: '',
  name: '',
  description: '',
  sourceType: 'api',
  autoLoad: false,
  url: '',
  method: 'GET',
  sourceField: '',
  params: '',
  resultCode: 'code',
  resultCodeValue: '0',
  resultData: 'data',
  resultMsg: 'msg',
  data: '',
  expression: '',
  connection: '',
  sql: '',
});

/**
 * 数据源新增/编辑弹框。
 * - modelValue 控制显隐；data 为 null 时是「新增」，否则是「编辑」
 * - 表单由 FormList（schema 驱动）+ Dialog 封装，name/url 必填校验
 * - schema 随 sourceType 动态生成；params/data/expression/sql 用 CodeEditor 插槽渲染
 * - 保存逻辑（类型转换 / upsertApi）内聚在组件内
 */
export default defineComponent({
  name: 'ApiDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    data: { type: Object as PropType<ApiDefinition | null>, default: null },
    readonly: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const pageStore = usePageStore();
    const formRef = ref<{ validate: () => Promise<any> }>();
    const isEdit = ref(false);
    const form = reactive<ApiForm>(createEmptyForm());

    const title = computed(() => {
      if (props.readonly) return '查看数据源';
      return isEdit.value ? '编辑数据源' : '新增数据源';
    });

    /** 按 sourceType 动态生成表单 Schema（CodeEditor 字段只声明 label，用具名插槽覆盖） */
    const schema = computed<FormSchemaItem[]>(() => {
      const common: FormSchemaItem[] = [
        {
          value: 'name',
          label: '数据源名称',
          type: 'input',
          required: true,
          placeholder: '数据源名称',
          props: { disabled: props.readonly },
        },
        {
          value: 'description',
          label: '描述',
          type: 'input',
          placeholder: '描述信息（可选）',
          props: { disabled: props.readonly },
        },
        {
          value: 'sourceType',
          label: '类型',
          type: 'select',
          required: true,
          options: SOURCE_TYPES,
          props: { disabled: props.readonly },
        },
        {
          value: 'autoLoad',
          label: '自动加载',
          type: 'switch',
          options: [
            { value: true, label: '是' },
            { value: false, label: '否' },
          ],
          props: { disabled: props.readonly },
        },
      ];

      const ro = props.readonly;
      switch (form.sourceType) {
        case 'api':
          return [
            ...common,
            {
              value: 'url',
              label: '接口地址',
              type: 'input',
              required: true,
              placeholder: '接口地址 url',
              props: { disabled: ro },
            },
            {
              value: 'method',
              label: '请求方式',
              type: 'select',
              options: METHODS.map((m) => ({ value: m, label: m })),
              props: { disabled: ro },
            },
            {
              value: 'sourceField',
              label: '数据字段路径',
              type: 'input',
              placeholder: '数据字段路径 sourceField（如 list）',
              props: { disabled: ro },
            },
            { value: 'params', label: '请求参数', placeholder: '请求参数（JSON）' },
            { value: 'resultCode', label: '状态码字段 code', type: 'input', props: { disabled: ro } },
            { value: 'resultCodeValue', label: '成功值 codeValue', type: 'input', props: { disabled: ro } },
            { value: 'resultData', label: '数据字段 data', type: 'input', props: { disabled: ro } },
            { value: 'resultMsg', label: '错误信息字段 msg', type: 'input', props: { disabled: ro } },
          ];
        case 'static':
          return [...common, { value: 'data', label: '静态数据', placeholder: '静态数据（JSON）' }];
        case 'expression':
          return [...common, { value: 'expression', label: '表达式', placeholder: '表达式（如 {{ apis.a.data }}）' }];
        case 'database':
          return [
            ...common,
            {
              value: 'connection',
              label: '数据源连接',
              type: 'input',
              placeholder: '数据源连接名 connection',
              props: { disabled: ro },
            },
            { value: 'sql', label: '查询语句', placeholder: '查询语句 sql' },
          ];
        default:
          return common;
      }
    });

    const parseJson = (s: string): any => {
      if (!s.trim()) return undefined;
      try {
        return JSON.parse(s);
      } catch {
        return s;
      }
    };

    const init = () => {
      if (props.data) {
        Object.assign(form, createEmptyForm(), {
          id: props.data.id,
          name: props.data.name,
          description: props.data.description || '',
          sourceType: props.data.sourceType,
          autoLoad: props.data.autoLoad,
          url: props.data.url || '',
          method: props.data.method || 'GET',
          sourceField: props.data.sourceField || '',
          params: props.data.params ? JSON.stringify(props.data.params, null, 2) : '',
          resultCode: props.data.result?.code ?? 'code',
          resultCodeValue: String(props.data.result?.codeValue ?? 0),
          resultData: props.data.result?.data ?? 'data',
          resultMsg: props.data.result?.msg ?? 'msg',
          data: props.data.data != null ? JSON.stringify(props.data.data, null, 2) : '',
          expression: props.data.expression || '',
          connection: props.data.connection || '',
          sql: props.data.sql || '',
        });
        isEdit.value = true;
      } else {
        Object.assign(form, createEmptyForm(), { id: createId('api', 6) });
        isEdit.value = false;
      }
    };

    // 打开时初始化草稿
    watch(
      () => props.modelValue,
      (visible) => {
        if (visible) init();
      },
    );

    const handleClose = () => emit('update:modelValue', false);

    const handleSave = async () => {
      // 校验不通过时展示错误并停留在弹框
      try {
        await formRef.value?.validate();
      } catch {
        return;
      }
      const def: ApiDefinition = {
        id: form.id,
        name: form.name || form.id,
        description: form.description?.trim() || undefined,
        sourceType: form.sourceType,
        autoLoad: form.autoLoad,
      };
      if (form.sourceType === 'api') {
        def.url = form.url;
        def.method = form.method;
        def.sourceField = form.sourceField || undefined;
        def.params = parseJson(form.params);
        def.result = {
          code: form.resultCode || 'code',
          codeValue: Number(form.resultCodeValue) || 0,
          data: form.resultData || 'data',
          msg: form.resultMsg || 'msg',
        };
      } else if (form.sourceType === 'static') {
        def.data = parseJson(form.data);
      } else if (form.sourceType === 'expression') {
        def.expression = form.expression;
      } else if (form.sourceType === 'database') {
        def.connection = form.connection;
        def.sql = form.sql;
      }
      pageStore.upsertApi(def);
      handleClose();
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(v: boolean) => emit('update:modelValue', v)}
        title={title.value}
        width="560px"
        align-center
        v-slots={{
          footer: () =>
            props.readonly ? undefined : (
              <div class={css(cs.flex, cs.jc_fe, cs.gap_x2)}>
                <ElButton onClick={handleClose}>取消</ElButton>
                <ElButton type="primary" onClick={handleSave}>
                  保存
                </ElButton>
              </div>
            ),
        }}
      >
        <FormList
          ref={formRef}
          modelValue={form}
          schema={schema.value}
          v-slots={{
            params: () => <CodeEditor class={css(cs.wid_100, { height: '120px' })} v-model={form.params} />,
            data: () => <CodeEditor class={css(cs.wid_100, { height: '120px' })} v-model={form.data} />,
            expression: () => <CodeEditor class={css(cs.wid_100, { height: '120px' })} v-model={form.expression} />,
            sql: () => <CodeEditor class={css(cs.wid_100, { height: '120px' })} language="sql" v-model={form.sql} />,
          }}
        />
      </Dialog>
    );
  },
});
