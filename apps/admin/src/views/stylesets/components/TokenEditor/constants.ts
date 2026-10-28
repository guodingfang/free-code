import Brush from '~icons/lucide/palette';
import Coin from '~icons/lucide/coins';
import Crop from '~icons/lucide/crop';
import EditPen from '~icons/lucide/pencil';
import Grid from '~icons/lucide/layout-grid';
import MagicStick from '~icons/lucide/sparkles';
import MoonNight from '~icons/lucide/moon';
import Picture from '~icons/lucide/image';
import Reading from '~icons/lucide/type';
import Search from '~icons/lucide/search';
import Setting from '~icons/lucide/settings-2';
import Timer from '~icons/lucide/timer';
import Warning from '~icons/lucide/triangle-alert';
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
