import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import {
  Button,
  STORAGE_MODE_LABEL,
  STORAGE_MODE_OPTIONS,
  VALUE_SOURCE_LABEL,
  VALUE_SOURCE_PLACEHOLDER,
} from '@free-code/ui';
import type { StorageRef, ValueSource } from '@free-code/ui';
import {
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElMessage,
  ElOption,
  ElSelect,
  ElTooltip,
} from 'element-plus';
import { ChevronDown, CircleHelp } from '@free-code/icons';
import Delete from '~icons/lucide/trash-2';
import Plus from '~icons/lucide/plus';
import Download from '~icons/lucide/download';
import type { EnvKey } from '@free-code/types';
import { ENV_SHORT_LABELS } from '@free-code/types';
import { confirmAction, confirmDelete } from '@/utils/confirm';
import { importCommandLabel, importEnvForm, importSourcesOf, parseImportCommand } from '../../envImport';
import type { ImportScope } from '../../envImport';
import { blankHeaderRow, storageTextOf } from '../../headerRow';
import type { EnvHeaderRow } from '../../headerRow';
import type { EnvForm } from '../../types';
import { formBodyClass, headerRowClass } from '../../styles';

const SOURCE_OPTIONS = Object.keys(VALUE_SOURCE_LABEL) as ValueSource[];

/** 「请求头」字段说明：五个控件各自是什么、什么时候用 */
const HeaderFieldHelp = defineComponent({
  name: 'ModuleEnvHeaderFieldHelp',
  setup() {
    const rows: Array<[string, string]> = [
      ['Header 名', '要发的请求头名字，如 X-Tenant、Authorization'],
      ['值类型', '常量直接填；表达式在发请求时求值（如 {{ vars.token }}）；存储读浏览器存储里的值'],
      ['存储位置', 'sessionStorage 关掉标签页就没了；localStorage 一直保留'],
      ['存储的 key', '浏览器里那条数据的键名，比如平台登录态是 token'],
      ['读取方式', '自动：能解析成对象 / 数组就还原，其余按字符串；文本：始终字符串；JSON：强制按 JSON 解析'],
      ['数组拼接符', '仅自动可用。填 , 时把 JSON 数组发成 a,b,c；留空则发 JSON 数组文本'],
    ];
    return () => (
      <div class="flex w-80 flex-col gap-1.5 text-[12px] leading-4.5">
        {rows.map(([name, desc]) => (
          <div key={name} class="flex gap-2">
            <span class="shrink-0 font-medium text-foreground-emphasis">{name}</span>
            <span class="text-foreground-secondary">{desc}</span>
          </div>
        ))}
      </div>
    );
  },
});

/** 环境配置分区：当前环境的接口前缀、Base URL、超时与请求头 */
export default defineComponent({
  name: 'ModuleEnvPanel',
  props: {
    envForm: { type: Object as PropType<Record<EnvKey, EnvForm>>, required: true },
    activeEnv: { type: String as PropType<EnvKey>, required: true },
  },
  setup(props) {
    /** 存储模式的值由控件派生：切值类型 / 改控件后同步文本，切回常量或表达式时能看到成品表达式 */
    const syncStorageValue = (headerRow: EnvHeaderRow) => {
      if (headerRow.source === 'storage') headerRow.value = storageTextOf(headerRow.storage);
    };

    const setSource = (headerRow: EnvHeaderRow, source: ValueSource) => {
      headerRow.source = source;
      syncStorageValue(headerRow);
    };

    const setStorage = (headerRow: EnvHeaderRow, patch: Partial<StorageRef>) => {
      headerRow.storage = { ...headerRow.storage, ...patch };
      syncStorageValue(headerRow);
    };

    const renderValue = (headerRow: EnvHeaderRow) => {
      if (headerRow.source !== 'storage') {
        return (
          <ElInput
            v-model={headerRow.value}
            placeholder={VALUE_SOURCE_PLACEHOLDER[headerRow.source]}
            style={{ flex: 1 }}
          />
        );
      }
      return (
        <>
          <ElSelect
            modelValue={headerRow.storage.kind}
            style={{ width: '150px', flex: 'none' }}
            onChange={(kind: string) => setStorage(headerRow, { kind: kind as StorageRef['kind'] })}
          >
            <ElOption value="sessionStorage" label="sessionStorage" />
            <ElOption value="localStorage" label="localStorage" />
          </ElSelect>
          <ElInput
            modelValue={headerRow.storage.key}
            placeholder="存储的 key，如 token"
            style={{ flex: 1, minWidth: '120px' }}
            onUpdate:modelValue={(key: string) => setStorage(headerRow, { key })}
          />
          <ElSelect
            modelValue={headerRow.storage.mode}
            style={{ width: '150px', flex: 'none' }}
            onChange={(mode: string) => setStorage(headerRow, { mode: mode as StorageRef['mode'] })}
          >
            {STORAGE_MODE_OPTIONS.map((mode) => (
              <ElOption key={mode} value={mode} label={STORAGE_MODE_LABEL[mode]} />
            ))}
          </ElSelect>
          {headerRow.storage.mode === 'list' ? (
            <ElInput
              modelValue={headerRow.storage.join ?? ','}
              placeholder="分隔符"
              style={{ width: '96px', flex: 'none' }}
              onUpdate:modelValue={(join: string) => setStorage(headerRow, { join })}
            />
          ) : null}
        </>
      );
    };

    /**
     * 导入另一个环境的配置到**当前环境**。
     *
     * 会覆盖当前环境的请求头，先确认一次；改的只是本地草稿，仍要按「保存」才落库。
     */
    const runImport = async (command: string) => {
      const parsed = parseImportCommand(command);
      if (!parsed) return;
      const target = props.envForm[props.activeEnv];
      const source = props.envForm[parsed.source];
      if (!target || !source) return;
      const scope: ImportScope = parsed.scope;
      const targetLabel = ENV_SHORT_LABELS[props.activeEnv];
      const sourceLabel = ENV_SHORT_LABELS[parsed.source];
      const count = source.headerRows.length;
      const message =
        scope === 'all'
          ? `将用「${sourceLabel}」的地址配置与 ${count} 个请求头覆盖「${targetLabel}」的当前配置，确定？`
          : `将用「${sourceLabel}」的 ${count} 个请求头覆盖「${targetLabel}」当前 ${target.headerRows.length} 个请求头，确定？`;
      const ok = await confirmAction(message, { title: '导入配置', confirmText: '导入' });
      if (!ok) return;
      const changed = importEnvForm(target, source, scope);
      if (changed) ElMessage.success(`已从「${sourceLabel}」导入，记得点「保存」`);
      else ElMessage.info('两个环境的配置一致，没有需要导入的内容');
    };

    const renderImportMenu = () => {
      const sources = importSourcesOf(props.activeEnv);
      return (
        <ElDropdown trigger="click" onCommand={(command: string) => void runImport(command)}>
          {{
            default: () => (
              <Button size="small" plain icon={Download} title="用另一个环境的配置覆盖当前环境">
                导入其他环境
                <ChevronDown size={12} class="ml-0.5" />
              </Button>
            ),
            dropdown: () => (
              <ElDropdownMenu>
                {sources.map((source) => (
                  <ElDropdownItem key={`headers:${source}`} command={`headers:${source}`}>
                    {importCommandLabel(source, 'headers')}
                  </ElDropdownItem>
                ))}
                {sources.map((source) => (
                  <ElDropdownItem key={`all:${source}`} command={`all:${source}`} divided={source === sources[0]}>
                    {importCommandLabel(source, 'all')}
                  </ElDropdownItem>
                ))}
              </ElDropdownMenu>
            ),
          }}
        </ElDropdown>
      );
    };

    return () => (
      <div class={formBodyClass}>
        <ElForm labelWidth="110px" class="max-w-260">
          <ElFormItem label="API 前缀">
            <ElInput v-model={props.envForm[props.activeEnv].apiPrefix} placeholder="/api" maxlength={100} />
          </ElFormItem>
          <ElFormItem label="Base URL">
            <ElInput
              v-model={props.envForm[props.activeEnv].baseUrl}
              placeholder="https://api.example.com"
              maxlength={200}
            />
          </ElFormItem>
          <ElFormItem label="超时(ms)">
            <ElInputNumber
              v-model={props.envForm[props.activeEnv].timeout}
              min={0}
              step={1000}
              style={{ width: '240px' }}
            />
          </ElFormItem>
          <ElFormItem
            v-slots={{
              label: () => (
                <span class="inline-flex items-center">
                  <span>请求头</span>
                  <ElTooltip placement="top" showAfter={150}>
                    {{
                      default: () => (
                        <span class="ml-1 inline-flex cursor-help items-center text-foreground-secondary">
                          <CircleHelp size={12} />
                        </span>
                      ),
                      content: () => <HeaderFieldHelp />,
                    }}
                  </ElTooltip>
                </span>
              ),
            }}
          >
            <div style={{ width: '100%' }}>
              {props.envForm[props.activeEnv].headerRows.map((headerRow, index) => (
                <div key={index} class={headerRowClass}>
                  <ElInput v-model={headerRow.key} placeholder="Header 名" style={{ width: '180px', flex: 'none' }} />
                  <ElSelect
                    modelValue={headerRow.source}
                    style={{ width: '96px', flex: 'none' }}
                    onChange={(source: string) => setSource(headerRow, source as ValueSource)}
                  >
                    {SOURCE_OPTIONS.map((source) => (
                      <ElOption key={source} value={source} label={VALUE_SOURCE_LABEL[source]} />
                    ))}
                  </ElSelect>
                  {renderValue(headerRow)}
                  <Button
                    icon={Delete}
                    text
                    type="danger"
                    onClick={async () => {
                      const targetHeader = props.envForm[props.activeEnv].headerRows[index];
                      if (!targetHeader) return;
                      const ok = await confirmDelete(
                        `确定删除请求头「${targetHeader.key || `第 ${index + 1} 项`}」吗？`,
                      );
                      if (!ok) return;
                      props.envForm[props.activeEnv].headerRows.splice(index, 1);
                    }}
                  />
                </div>
              ))}
              <div class="flex items-center gap-2">
                <Button
                  size="small"
                  plain
                  icon={Plus}
                  onClick={() => props.envForm[props.activeEnv].headerRows.push(blankHeaderRow())}
                >
                  添加请求头
                </Button>
                {renderImportMenu()}
              </div>
              <div class="mt-2 flex flex-col gap-0.5 text-xs leading-4.5 text-foreground-secondary">
                <div>值类型：常量原样发出 · 表达式发请求时求值 · 存储读浏览器存储，key 不存在时为空。</div>
                <div>读取方式见下拉标签；选「数组拼接」时，右侧填分隔符（默认 ,），存的不是数组则原样发出。</div>
              </div>
            </div>
          </ElFormItem>
        </ElForm>
      </div>
    );
  },
});
