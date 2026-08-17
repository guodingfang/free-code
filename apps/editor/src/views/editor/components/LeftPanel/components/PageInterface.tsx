import { computed, defineComponent, reactive, ref } from 'vue';
import { ElButton, ElDialog, ElInput, ElOption, ElSelect, ElSwitch, ElTag } from 'element-plus';
import { css } from '@emotion/css';
import { usePageStore } from '@free-code/store';
import { createId } from '@free-code/utils';
import type { ApiDefinition, ApiSourceType } from '@free-code/types';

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

const box = css({ padding: '12px', display: 'flex', flexDirection: 'column', gap: '12px' });
const row = css({ display: 'flex', alignItems: 'center', gap: '8px' });
const between = css({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' });
const hint = css({ fontSize: '12px', color: '#909399' });
const footer = css({ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' });

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const dialogVisible = ref(false);
    const isEdit = ref(false);
    const form = reactive<ApiForm>(createEmptyForm());

    const apis = computed(() => pageStore.apis || {});
    const dialogTitle = computed(() => (isEdit.value ? '编辑数据源' : '新增数据源'));

    const startCreate = () => {
      Object.assign(form, createEmptyForm(), { id: createId('api', 6) });
      isEdit.value = false;
      dialogVisible.value = true;
    };

    const startEdit = (api: ApiDefinition) => {
      Object.assign(form, createEmptyForm(), {
        id: api.id,
        name: api.name,
        sourceType: api.sourceType,
        autoLoad: api.autoLoad,
        url: api.url || '',
        method: api.method || 'GET',
        sourceField: api.sourceField || '',
        params: api.params ? JSON.stringify(api.params, null, 2) : '',
        resultCode: api.result?.code ?? 'code',
        resultCodeValue: String(api.result?.codeValue ?? 0),
        resultData: api.result?.data ?? 'data',
        resultMsg: api.result?.msg ?? 'msg',
        data: api.data != null ? JSON.stringify(api.data, null, 2) : '',
        expression: api.expression || '',
        connection: api.connection || '',
        sql: api.sql || '',
      });
      isEdit.value = true;
      dialogVisible.value = true;
    };

    const parseJson = (s: string): any => {
      if (!s.trim()) return undefined;
      try {
        return JSON.parse(s);
      } catch {
        return s;
      }
    };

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
      dialogVisible.value = false;
    };

    const remove = (id: string) => {
      pageStore.removeApi(id);
    };

    return () => {
      const list = Object.values(apis.value);
      return (
        <div class={box}>
          {list.length === 0 ? (
            <div class={hint}>暂无数据源，点击下方按钮新增</div>
          ) : (
            list.map((api) => (
              <div key={api.id} class={between}>
                <div class={row}>
                  <span>{api.name}</span>
                  <ElTag size="small" type="info">
                    {api.sourceType}
                  </ElTag>
                </div>
                <div class={row}>
                  <ElButton size="small" onClick={() => startEdit(api)}>
                    编辑
                  </ElButton>
                  <ElButton size="small" type="danger" onClick={() => remove(api.id)}>
                    删除
                  </ElButton>
                </div>
              </div>
            ))
          )}

          <ElButton size="small" type="primary" onClick={startCreate}>
            新增数据源
          </ElButton>

          <ElDialog v-model={dialogVisible.value} title={dialogTitle.value} width="560px" align-center>
            <div class={box}>
              <ElInput v-model={form.name} placeholder="数据源名称" />
              <ElSelect v-model={form.sourceType} style={{ width: '100%' }}>
                {SOURCE_TYPES.map((t) => (
                  <ElOption key={t.value} label={t.label} value={t.value} />
                ))}
              </ElSelect>
              <div class={row}>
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
                  <ElInput
                    v-model={form.params}
                    type="textarea"
                    rows={3}
                    placeholder='请求参数 params（JSON，如 {"page":1}）'
                  />
                  <div class={hint}>响应包络映射 result</div>
                  <ElInput v-model={form.resultCode} placeholder="状态码字段 code" />
                  <ElInput v-model={form.resultCodeValue} placeholder="成功值 codeValue" />
                  <ElInput v-model={form.resultData} placeholder="数据字段 data" />
                  <ElInput v-model={form.resultMsg} placeholder="错误信息字段 msg" />
                </>
              )}

              {form.sourceType === 'static' && (
                <ElInput v-model={form.data} type="textarea" rows={6} placeholder="静态数据 data（JSON）" />
              )}

              {form.sourceType === 'expression' && (
                <ElInput v-model={form.expression} placeholder="表达式，如 {{ apis.a.data }}" />
              )}

              {form.sourceType === 'database' && (
                <>
                  <ElInput v-model={form.connection} placeholder="数据源连接名 connection" />
                  <ElInput v-model={form.sql} type="textarea" rows={3} placeholder="查询语句 sql" />
                </>
              )}

              <div class={footer}>
                <ElButton size="small" onClick={() => (dialogVisible.value = false)}>
                  取消
                </ElButton>
                <ElButton size="small" type="primary" onClick={save}>
                  保存
                </ElButton>
              </div>
            </div>
          </ElDialog>
        </div>
      );
    };
  },
});
