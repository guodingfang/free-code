import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElButton, ElDialog, ElInput, ElOption, ElSelect, ElSwitch } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { usePageStore } from '@free-code/store';
import { createId } from '@free-code/utils';
import type { ApiDefinition, ApiSourceType } from '@free-code/types';
import { CodeEditor } from '@free-code/ui/src/CodeEditor';

const SOURCE_TYPES: { value: ApiSourceType; label: string }[] = [
  { value: 'api', label: '接口 (api)' },
  { value: 'static', label: '静态数据 (static)' },
  { value: 'expression', label: '表达式 (expression)' },
  { value: 'database', label: '数据库 (database)' },
];

interface ApiForm {
  id: string;
  name: string;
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
 * - 表单 + 按 sourceType 条件渲染 + 保存（upsertApi）逻辑内聚在组件内
 */
export default defineComponent({
  name: 'ApiDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    data: { type: Object as PropType<ApiDefinition | null>, default: null },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const pageStore = usePageStore();
    const isEdit = ref(false);
    const form = reactive<ApiForm>(createEmptyForm());

    const title = computed(() => (isEdit.value ? '编辑数据源' : '新增数据源'));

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

    const close = () => emit('update:modelValue', false);

    const save = () => {
      const def: ApiDefinition = {
        id: form.id,
        name: form.name || form.id,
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
      close();
    };

    return () => (
      <ElDialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(v: boolean) => emit('update:modelValue', v)}
        title={title.value}
        width="560px"
        align-center
      >
        <div class={css(cs.flex, cs.fd_c, cs.gap_x3)}>
          <ElInput v-model={form.name} placeholder="数据源名称" />
          <ElSelect v-model={form.sourceType} style={{ width: '100%' }}>
            {SOURCE_TYPES.map((t) => (
              <ElOption key={t.value} label={t.label} value={t.value} />
            ))}
          </ElSelect>
          <div class={css(cs.flex, cs.ai_c, cs.gap_x2)}>
            <span>自动加载</span>
            <ElSwitch v-model={form.autoLoad} />
          </div>

          {form.sourceType === 'api' && (
            <>
              <ElInput v-model={form.url} placeholder="接口地址 url" />
              <ElSelect v-model={form.method} style={{ width: '100%' }}>
                {['GET', 'POST', 'PUT', 'DELETE'].map((m) => (
                  <ElOption key={m} label={m} value={m} />
                ))}
              </ElSelect>
              <ElInput v-model={form.sourceField} placeholder="数据字段路径 sourceField（如 list）" />
              {/* <ElInput
                v-model={form.params}
                type="textarea"
                rows={3}
                placeholder='请求参数 params（JSON，如 {"page":1}）'
              /> */}

              <CodeEditor class={css(cs.wid_100, cs.h_x20)} modelValue={form.params} />
              <div class={css(cs.fs_12, cs.co_Grey2)}>响应包络映射 result</div>
              <ElInput v-model={form.resultCode} placeholder="状态码字段 code" />
              <ElInput v-model={form.resultCodeValue} placeholder="成功值 codeValue" />
              <ElInput v-model={form.resultData} placeholder="数据字段 data" />
              <ElInput v-model={form.resultMsg} placeholder="错误信息字段 msg" />
            </>
          )}

          {form.sourceType === 'static' && (
            // <ElInput v-model={form.data} type="textarea" rows={6} placeholder="静态数据 data（JSON）" />
            <CodeEditor class={css(cs.wid_100, cs.h_x20)} modelValue={form.data} />
          )}

          {form.sourceType === 'expression' && (
            // <ElInput v-model={form.expression} placeholder="表达式，如 {{ apis.a.data }}" />
            <CodeEditor class={css(cs.wid_100, cs.h_x20)} modelValue={form.expression} />
          )}

          {form.sourceType === 'database' && (
            <>
              <ElInput v-model={form.connection} placeholder="数据源连接名 connection" />
              {/* <ElInput v-model={form.sql} type="textarea" rows={3} placeholder="查询语句 sql" /> */}
              <CodeEditor class={css(cs.wid_100, cs.h_x20)} language="sql" modelValue={form.sql} />
            </>
          )}

          <div class={css(cs.flex, cs.jc_fe, cs.gap_x2, cs.mt_x1)}>
            <ElButton onClick={close}>取消</ElButton>
            <ElButton type="primary" onClick={save}>
              保存
            </ElButton>
          </div>
        </div>
      </ElDialog>
    );
  },
});
