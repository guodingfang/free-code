import { defineComponent, type PropType } from 'vue';
import { ElFormItem, ElIcon, ElInput, ElOption, ElSelect } from 'element-plus';
import { ArrowDown, ArrowRight } from '@element-plus/icons-vue';
import { cx } from '@emotion/css';
import { ENV_KEYS, ENV_SHORT_LABELS, type EnvKey } from '@free-code/types';
import type { StorageRef, ValueSource } from '../../ruleMeta';
import { STORAGE_MODE_LABEL, STORAGE_MODE_OPTIONS, VALUE_SOURCE_LABEL } from '../constants';
import type { RuleDraftApi } from '../composables/useRuleDraft';
import type { EnvValuesApi } from '../composables/useEnvValues';
import {
  envFootnoteCss,
  envHeadCss,
  envHeadHintCss,
  envInputCss,
  envPanelCss,
  envResetCss,
  envRowCss,
  envRowsCss,
  envSourceCss,
  envStorageCss,
  envStorageKindCss,
  envStorageModeCss,
  envTagActiveCss,
  envTagCss,
  envToggleCss,
  formItemCss,
  monoCss,
} from '../styles';

/** 分环境取值面板：头部一行（状态说明 + 展开开关），展开后每个环境一行 */
export default defineComponent({
  name: 'RuleEnvValueEditor',
  props: {
    draft: { type: Object as PropType<RuleDraftApi>, required: true },
    env: { type: Object as PropType<EnvValuesApi>, required: true },
    readonly: { type: Boolean, default: false },
  },
  setup(props) {
    const renderEnvRow = (env: EnvKey) => {
      const { draft, env: envApi, readonly } = props;
      const entry = envApi.envDraft.value[env];
      // op 不允许存储（如 setTimeout）时按表达式展示，避免下拉出现选项外的值
      const source: ValueSource = draft.allowedSources.value.includes(entry.source) ? entry.source : 'expr';
      const overridden = draft.draft.value.valueByEnv[env] !== undefined;
      return (
        <div class={envRowCss} key={env}>
          <span class={cx(envTagCss, overridden ? envTagActiveCss : '')}>{ENV_SHORT_LABELS[env]}</span>
          <ElSelect
            class={envSourceCss}
            modelValue={source}
            disabled={readonly}
            onChange={(value: string) => envApi.setEnvSource(env, value as ValueSource)}
          >
            {draft.allowedSources.value.map((item) => (
              <ElOption key={item} value={item} label={VALUE_SOURCE_LABEL[item]} />
            ))}
          </ElSelect>
          {source === 'storage' ? (
            <div class={envStorageCss}>
              <ElSelect
                class={envStorageKindCss}
                modelValue={entry.storage.kind}
                disabled={readonly}
                onChange={(kind: string) => envApi.patchEnvStorage(env, { kind: kind as StorageRef['kind'] })}
              >
                <ElOption value="sessionStorage" label="sessionStorage" />
                <ElOption value="localStorage" label="localStorage" />
              </ElSelect>
              <ElInput
                class={cx(monoCss, envInputCss)}
                modelValue={entry.storage.key}
                placeholder="存储的 key"
                disabled={readonly}
                onUpdate:modelValue={(key: string) => envApi.patchEnvStorage(env, { key })}
              />
              <ElSelect
                class={envStorageModeCss}
                modelValue={entry.storage.mode}
                disabled={readonly}
                onChange={(mode: string) => envApi.patchEnvStorage(env, { mode: mode as StorageRef['mode'] })}
              >
                {STORAGE_MODE_OPTIONS.map((mode) => (
                  <ElOption key={mode} value={mode} label={STORAGE_MODE_LABEL[mode]} />
                ))}
              </ElSelect>
              {entry.storage.mode === 'list' ? (
                <ElInput
                  class={monoCss}
                  style={{ width: '96px', flex: 'none' }}
                  modelValue={entry.storage.join ?? ','}
                  placeholder="分隔符"
                  disabled={readonly}
                  onUpdate:modelValue={(join: string) => envApi.patchEnvStorage(env, { join })}
                />
              ) : null}
            </div>
          ) : (
            <ElInput
              class={cx(monoCss, envInputCss)}
              modelValue={draft.draft.value.valueByEnv[env] ?? ''}
              placeholder={source === 'expr' ? '如 {{ vars.token }}' : '继承默认值'}
              disabled={readonly}
              clearable
              onUpdate:modelValue={(text: string) => envApi.setEnvValue(env, text)}
            />
          )}
          <button
            type="button"
            class={envResetCss}
            style={{ visibility: overridden && !readonly ? 'visible' : 'hidden' }}
            title="清除该环境的值，回落到默认值"
            onClick={() => envApi.resetEnvValue(env)}
          >
            重置
          </button>
        </div>
      );
    };

    return () => {
      const { draft, env: envApi, readonly } = props;
      return (
        <ElFormItem label={draft.draft.value.op === 'fail' ? '分环境文案' : '分环境值'} class={formItemCss}>
          <div class={envPanelCss}>
            <div class={envHeadCss}>
              <span class={envHeadHintCss}>
                {envApi.envKeys.value.length
                  ? `已单独配置 ${envApi.envKeys.value.map((env) => ENV_SHORT_LABELS[env]).join('/')}，其余环境继承默认值`
                  : '全部环境均使用上方默认值'}
              </span>
              <button
                type="button"
                class={envToggleCss}
                aria-expanded={envApi.envExpanded.value}
                onClick={envApi.toggleEnvExpanded}
              >
                {envApi.envExpanded.value ? '收起' : '按环境配置'}
                <ElIcon size={12}>{envApi.envExpanded.value ? <ArrowDown /> : <ArrowRight />}</ElIcon>
              </button>
            </div>
            {envApi.envExpanded.value ? (
              <div class={envRowsCss}>
                {ENV_KEYS.map((env) => renderEnvRow(env))}
                <div class={envFootnoteCss}>
                  留空 = 继承默认值；支持常量 / JSON / {'{{ }}'} 表达式。显式空串写 ""，显式 null 写 null。
                </div>
              </div>
            ) : null}
          </div>
        </ElFormItem>
      );
    };
  },
});
