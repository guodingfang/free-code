/** editor 侧 api 入口统一从这里取收敛工具；实现见 `@free-code/utils` 的 apiNormalize。 */
export {
  toComponentVisibility,
  toEnabledStatus,
  toEnabledStatusCode,
  toNumber,
  toStringArray,
  toStringId,
  toStringIds,
  withTotal,
} from '@free-code/utils/apiNormalize';
export type { WirePage } from '@free-code/utils/apiNormalize';
