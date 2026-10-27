import { css } from '@emotion/css';
import { FLOW_COLORS, soft } from '../../utils/flowColors';

// 字段映射行专属（只在字段映射面板出现）
export const apiInfoBox = css({
  marginBottom: '8px',
  padding: '6px 8px',
  borderRadius: '6px',
  background: 'var(--background-color-subtle)',
  fontSize: '11.5px',
  lineHeight: '17px',
  color: 'var(--foreground-color-secondary)',
});
export const mapRow = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  marginBottom: '6px',
  padding: '6px 8px',
  border: '1px solid var(--border-color-light)',
  borderRadius: '7px',
  background: 'var(--background-color-white)',
});
export const mapLabel = css({
  flex: '1',
  minWidth: '0',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  fontSize: '12px',
  color: 'var(--foreground-color)',
  overflow: 'hidden',
});
export const mapLabelText = css({ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
export const missTag = css({
  flexShrink: '0',
  padding: '0 4px',
  borderRadius: '4px',
  background: FLOW_COLORS.dangerSoft,
  color: FLOW_COLORS.danger,
  fontSize: '10px',
  lineHeight: '15px',
  whiteSpace: 'nowrap',
});
export const mapSelect = css({ width: '96px', flexShrink: '0' });
export const unbindButton = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '24px',
  height: '24px',
  flexShrink: '0',
  padding: 0,
  border: '1px solid var(--border-color-light)',
  borderRadius: '6px',
  background: 'var(--background-color-white)',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color .15s, border-color .15s, color .15s',
  '&:hover': {
    background: FLOW_COLORS.dangerSoft,
    borderColor: soft(FLOW_COLORS.danger, 40),
    color: FLOW_COLORS.danger,
  },
  '&:focus-visible': { outline: '2px solid var(--border-color-focus)', outlineOffset: '1px' },
});
