import { computed, defineComponent, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { JsonViewer } from '@free-code/ui/JsonViewer';
import { RenderIcon } from '@free-code/icons';
import { FormType } from '@free-code/types';
import type { ComponentSlotDef, SchemaType } from '@free-code/types';
import { findComponent } from '@/catalog';
import { cloneConfig, getValue, toPropPath } from '@/utils/nestedModel';
import ComponentPreview from '@/components/ComponentPreview';
import PropsEditor from '@/components/PropsEditor';

const cardClass = 'rounded-xl border border-border-light bg-background overflow-hidden';
const cardHeaderClass =
  'flex items-center gap-2 h-11 px-4 border-b border-border-light bg-background-subtle text-[12.5px] font-medium text-foreground-emphasis';
const tableHeadClass =
  'text-left font-medium px-3 py-2 bg-background-subtle border-b border-border-light text-foreground-disabled whitespace-nowrap';
const tableCellClass = 'px-3 py-2 align-top border-b border-border-light';

interface ReferenceRow {
  key: string;
  section: boolean;
  label: string;
  path: string;
  control: string;
  defaultValue: string;
  help: string;
}

function formatValue(value: any): string {
  if (value === undefined) return '—';
  if (value === '') return '空字符串';
  if (value === null) return 'null';
  if (typeof value === 'object') {
    const text = JSON.stringify(value);
    return text.length > 64 ? `${text.slice(0, 64)}…` : text;
  }
  return String(value);
}

function controlLabel(type: FormType): string {
  return type === FormType.Function ? '编辑器控件' : String(type);
}

export default defineComponent({
  name: 'ComponentPage',
  props: {
    type: { type: String, required: true },
  },
  setup(props) {
    const component = computed(() => findComponent(props.type));
    const defaultConfig = computed<any>(() => cloneConfig(component.value?.schema?.config || {}));
    const config = ref<any>(cloneConfig(defaultConfig.value));

    // 路由复用同一个组件实例，切换组件时把配置换成新组件的默认值
    watch(
      () => component.value?.type,
      () => {
        config.value = cloneConfig(defaultConfig.value);
      },
    );

    const reset = () => {
      config.value = cloneConfig(defaultConfig.value);
    };

    const attrs = computed<SchemaType[]>(() => {
      const list = (component.value?.schema?.attrs || []) as SchemaType[];
      return list.filter(Boolean);
    });

    const rows = computed<ReferenceRow[]>(() => {
      const defaultProps = defaultConfig.value.props || {};
      return attrs.value.map((item, index) => {
        if (item.type === FormType.Title) {
          return {
            key: item.key || `section-${index}`,
            section: true,
            label: item.label,
            path: '',
            control: '',
            defaultValue: '',
            help: '',
          };
        }
        return {
          key: item.key || `attr-${index}`,
          section: false,
          label: item.label,
          path: item.name === undefined ? '' : toPropPath(item.name),
          control: controlLabel(item.type),
          defaultValue: formatValue(item.name === undefined ? undefined : getValue(defaultProps, item.name)),
          help: item.help || item.tooltip || '',
        };
      });
    });

    const events = computed<Array<{ value: string; name: string }>>(
      () => (component.value?.schema?.events || []) as Array<{ value: string; name: string }>,
    );

    const slots = computed<ComponentSlotDef[]>(() => (component.value?.schema?.slots || []) as ComponentSlotDef[]);

    const currentConfig = computed<any>(() => cloneConfig(config.value));

    /** 渲染器实际消费的最小页面片段：elements 树 + elementsMap 扁平表 */
    const usage = computed(() => {
      const componentType = props.type;
      const id = `demo-${componentType.toLowerCase()}`;
      return {
        elements: [{ id, type: componentType }],
        elementsMap: {
          [id]: {
            id,
            type: componentType,
            name: component.value?.title || componentType,
            config: cloneConfig(config.value),
            events: [],
            methods: [],
            api: {},
          },
        },
      };
    });

    const renderNotFound = () => (
      <div class="px-6 py-16 flex flex-col items-center gap-3 text-center">
        <span class="w-11 h-11 rounded-lg bg-background-subtle text-foreground-disabled flex-c">
          <RenderIcon icon="lucide:package-search" size={20} />
        </span>
        <div class="text-[14px] font-medium text-foreground-emphasis">没有找到组件「{props.type}」</div>
        <p class="max-w-[420px] text-[12px] leading-[1.8] text-foreground-disabled">
          只有同时具备 configRegistry 中的 Schema 与 componentRegistry 中的运行时组件的类型才会出现在手册里。
        </p>
        <RouterLink to="/" class="text-[12px] text-primary no-underline hover:underline">
          返回组件总览
        </RouterLink>
      </div>
    );

    return () => {
      const current = component.value;
      if (!current) return renderNotFound();

      return (
        <div class="px-6 lg:px-8 py-6 max-w-[1180px] mx-auto flex flex-col gap-5">
          <div class="flex items-start gap-3.5">
            <span class="w-11 h-11 rounded-lg bg-primary/10 text-primary flex-c shrink-0">
              <RenderIcon icon={current.icon} size={22} />
            </span>
            <div class="min-w-0">
              <h1 class="text-[20px] font-semibold text-foreground-emphasis">{current.title}</h1>
              <div class="mt-1 flex items-center gap-2 text-[11.5px] text-foreground-disabled">
                <span class="font-mono text-[11px] px-1.5 py-0.5 rounded bg-background-subtle text-foreground-secondary">
                  {current.type}
                </span>
                <span>{current.groupTitle}</span>
              </div>
            </div>
          </div>

          <section class={cardClass}>
            <div class={cardHeaderClass}>
              <span>预览</span>
              <span class="text-[11px] font-normal text-foreground-disabled">
                由 RendererRoot 实时渲染，修改下方配置会立即生效
              </span>
              <span class="flex-1" />
              <button
                type="button"
                class="inline-flex items-center gap-1 h-6 px-2 rounded-md border border-border-light bg-background text-[11.5px] text-foreground-secondary cursor-pointer transition-colors duration-150 hover:bg-background-hover hover:text-foreground-emphasis"
                onClick={reset}
              >
                <RenderIcon icon="lucide:rotate-ccw" size={12} />
                重置配置
              </button>
            </div>
            <div class="p-4 bg-background-emphasis">
              <ComponentPreview type={current.type} title={current.title} config={config.value} />
            </div>
          </section>

          <div class="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
            <section class={cardClass}>
              <div class={cardHeaderClass}>
                <span>属性配置</span>
                <span class="text-[11px] font-normal text-foreground-disabled">按 Schema.attrs 动态生成</span>
              </div>
              <div class="p-4">
                <PropsEditor attrs={attrs.value} config={config.value} />
              </div>
            </section>

            <section class={cardClass}>
              <div class={cardHeaderClass}>
                <span>当前配置</span>
                <span class="text-[11px] font-normal text-foreground-disabled">写入 elementsMap[id].config</span>
              </div>
              <div class="p-4">
                <JsonViewer value={currentConfig.value} expandDepth={2} copyable boxed height="360px" />
              </div>
            </section>
          </div>

          <section class={cardClass}>
            <div class={cardHeaderClass}>
              <span>属性说明</span>
              <span class="text-[11px] font-normal text-foreground-disabled">
                name 是相对 config.props 的路径，默认值取自 Schema.config
              </span>
            </div>
            {rows.value.length ? (
              <div class="overflow-x-auto">
                <table class="w-full text-[12px] border-collapse">
                  <thead>
                    <tr>
                      <th class={tableHeadClass}>属性</th>
                      <th class={tableHeadClass}>config.props 路径</th>
                      <th class={tableHeadClass}>控件</th>
                      <th class={tableHeadClass}>默认值</th>
                      <th class={tableHeadClass}>说明</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.value.map((row) =>
                      row.section ? (
                        <tr key={row.key}>
                          <td
                            colspan={5}
                            class="px-3 py-2 bg-background-subtle text-[12px] font-semibold text-foreground-emphasis"
                          >
                            {row.label}
                          </td>
                        </tr>
                      ) : (
                        <tr key={row.key}>
                          <td class={`${tableCellClass} text-foreground-emphasis whitespace-nowrap`}>{row.label}</td>
                          <td class={tableCellClass}>
                            <code class="font-mono text-[11px] text-foreground-secondary">
                              {row.path ? `config.props.${row.path}` : '—'}
                            </code>
                          </td>
                          <td class={`${tableCellClass} text-foreground-secondary whitespace-nowrap`}>{row.control}</td>
                          <td class={tableCellClass}>
                            <code class="font-mono text-[11px] text-foreground-secondary">{row.defaultValue}</code>
                          </td>
                          <td class={`${tableCellClass} text-foreground-disabled`}>{row.help || '—'}</td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div class="py-8 text-center text-[12px] text-foreground-disabled">该组件没有声明属性 Schema</div>
            )}
          </section>

          <div class="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
            <section class={cardClass}>
              <div class={cardHeaderClass}>
                <span>事件</span>
                <span class="text-[11px] font-normal text-foreground-disabled">Schema.events 声明</span>
              </div>
              {events.value.length ? (
                <div class="overflow-x-auto">
                  <table class="w-full text-[12px] border-collapse">
                    <thead>
                      <tr>
                        <th class={tableHeadClass}>事件</th>
                        <th class={tableHeadClass}>绑定值</th>
                      </tr>
                    </thead>
                    <tbody>
                      {events.value.map((event) => (
                        <tr key={event.value}>
                          <td class={`${tableCellClass} text-foreground-emphasis`}>{event.name}</td>
                          <td class={tableCellClass}>
                            <code class="font-mono text-[11px] text-foreground-secondary">{event.value}</code>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div class="py-8 text-center text-[12px] text-foreground-disabled">该组件没有声明事件</div>
              )}
            </section>

            <section class={cardClass}>
              <div class={cardHeaderClass}>
                <span>插槽</span>
                <span class="text-[11px] font-normal text-foreground-disabled">Schema.slots 声明</span>
              </div>
              <div class="overflow-x-auto">
                <table class="w-full text-[12px] border-collapse">
                  <thead>
                    <tr>
                      <th class={tableHeadClass}>名称</th>
                      <th class={tableHeadClass}>标签</th>
                      <th class={tableHeadClass}>限制</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td class={tableCellClass}>
                        <code class="font-mono text-[11px] text-foreground-secondary">default</code>
                      </td>
                      <td class={`${tableCellClass} text-foreground-emphasis`}>默认内容</td>
                      <td class={`${tableCellClass} text-foreground-disabled`}>—</td>
                    </tr>
                    {slots.value.map((slot) => (
                      <tr key={slot.name}>
                        <td class={tableCellClass}>
                          <code class="font-mono text-[11px] text-foreground-secondary">{slot.name}</code>
                        </td>
                        <td class={`${tableCellClass} text-foreground-emphasis`}>
                          {slot.label || slot.name}
                          {slot.required ? <span class="ml-1.5 text-[10.5px] text-danger">必填</span> : null}
                          {slot.virtual ? (
                            <span class="ml-1.5 text-[10.5px] text-foreground-disabled">虚拟</span>
                          ) : null}
                        </td>
                        <td class={`${tableCellClass} text-foreground-disabled`}>
                          {slot.allowedTypes && slot.allowedTypes.length ? slot.allowedTypes.join(' / ') : '不限'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <section class={cardClass}>
            <div class={cardHeaderClass}>
              <span>用法</span>
              <span class="text-[11px] font-normal text-foreground-disabled">
                组件树 + 扁平表的最小 Schema 片段，可直接喂给 RendererRoot
              </span>
            </div>
            <div class="p-4">
              <JsonViewer value={usage.value} expandDepth={3} copyable boxed height="320px" />
            </div>
          </section>
        </div>
      );
    };
  },
});
