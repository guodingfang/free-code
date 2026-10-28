import { defineComponent, type PropType } from 'vue';
import { FormList } from '@free-code/ui/Form';
import ApiArgsEditor from '@/components/ApiArgsEditor';
import type { ApiArgRow } from '@/components/ApiArgsEditor';
import type { ApiDialogApi } from '../../types';
import { argsBlockClass, argsTitleClass, mockNoticeClass, panelFormClass, panelHintClass } from '../../styles';
import { LazyCodeEditor } from '../../lazyCodeEditor';
import PreviewCard from '../PreviewCard';

/** 入参：请求地址 / 方法、接口级请求参数、静态基础值（默认收起） */
export default defineComponent({
  name: 'ApiDialogRequestPanel',
  props: {
    api: { type: Object as PropType<ApiDialogApi>, required: true },
  },
  setup(props) {
    return () => {
      const api = props.api;
      return (
        <div style={{ display: api.activeTab.value === 'request' ? 'block' : 'none' }}>
          {api.form.useMock ? (
            <div class={mockNoticeClass}>
              已开启「Mock 数据」：运行时不会发送真实请求，下方入参不会生效。
              <button
                type="button"
                class="ml-1 cursor-pointer border-0 bg-transparent p-0 text-primary"
                onClick={() => api.setActiveTab('mock')}
              >
                去配置
              </button>
            </div>
          ) : null}
          <div class={panelFormClass}>
            <FormList
              ref={api.formRefRequest}
              modelValue={api.form}
              schema={api.apiRequestSchema.value}
              labelWidth="120px"
            />
          </div>

          {/* 接口是请求参数的默认来源：自动加载 / 组件绑定 / 事件「调用接口」共用这一份
              （事件动作里可以再配一组只覆盖该次调用的参数） */}
          <div class={argsBlockClass}>
            <div class={argsTitleClass}>请求参数</div>
            <div class={panelHintClass}>
              每次请求前求值后随请求发出（自动加载、组件绑定、事件「调用接口」共用）；值可引用页面变量 / 数据源（如{' '}
              {'{{ vars.xxx }}'}）。与下方「静态参数」同名时以这里为准；参数名留空 = 展开对象变量。
              事件动作里另配的参数只覆盖该次调用。
            </div>
            <ApiArgsEditor
              modelValue={api.form.requestArgs}
              method={api.form.method}
              readonly={api.readonly}
              onUpdate:modelValue={(rows: ApiArgRow[]) => api.setRequestArgs(rows)}
            />
          </div>

          {/* 旧 Query / Body JSON 退居为「静态参数」：请求模板的基础值，请求参数同名覆盖 */}
          <PreviewCard
            title="静态参数"
            hint={api.isBodyMethod() ? 'Query / Body 基础值' : 'Query 基础值'}
            open={api.staticArgsOpen.value}
            onToggle={() => (api.staticArgsOpen.value = !api.staticArgsOpen.value)}
            cardClass="mt-4"
          >
            <div class={panelHintClass}>
              每次请求都带着这些值发出，适合固定筛选条件或调试用的示例值；与「请求参数」同名时被覆盖。
            </div>
            <div class={panelFormClass}>
              <FormList
                modelValue={api.form}
                schema={api.staticArgsSchema.value}
                labelWidth="120px"
                v-slots={{
                  params: () => (
                    <LazyCodeEditor class="w-full" height="120px" v-model={api.form.params} readOnly={api.readonly} />
                  ),
                  body: () => (
                    <LazyCodeEditor class="w-full" height="160px" v-model={api.form.body} readOnly={api.readonly} />
                  ),
                }}
              />
            </div>
          </PreviewCard>
        </div>
      );
    };
  },
});
