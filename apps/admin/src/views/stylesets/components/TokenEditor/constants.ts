import {
  Brush,
  Coin,
  Crop,
  EditPen,
  Grid,
  MagicStick,
  MoonNight,
  Picture,
  Reading,
  Search,
  Setting,
  Timer,
  Warning,
} from '@element-plus/icons-vue';
import type { StyleSetTokenKey } from '@free-code/types';
import type { TokenGroupId } from '@free-code/ui';

export const GROUP_ICONS: Record<TokenGroupId, typeof Search> = {
  brand: Brush,
  text: EditPen,
  background: Picture,
  border: Crop,
  feedback: Warning,
  typography: Reading,
  spacing: Grid,
  radius: Coin,
  shadow: MoonNight,
  motion: Timer,
  effect: MagicStick,
  control: Setting,
};

export interface TokenSection {
  id: TokenGroupId;
  label: string;
  keys: StyleSetTokenKey[];
  /** 当前展示的 keys 里被覆盖的数量 */
  modified: number;
}
