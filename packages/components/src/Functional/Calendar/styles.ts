import { css } from '@emotion/css';

export const rootCss = css({
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  minHeight: 0,
  boxSizing: 'border-box',
});

export const calendarViewCss = css({
  flex: 1,
  minHeight: 0,
  overflow: 'auto',
  '.el-calendar': {
    backgroundColor: 'transparent',
    color: 'var(--foreground-color)',
  },
  '.el-calendar__header': {
    padding: '4px 4px 10px 10px',
    fontSize: '16px',
    borderBottom: 'none',
  },
  '.el-calendar__body': {
    padding: 0,
    borderBottom: 'none',
  },
  '.el-calendar-table': {
    width: '100%',
    tableLayout: 'fixed',
  },
  '.el-calendar-table th': {
    padding: '5px 0',
    fontSize: '12px',
    backgroundColor: 'var(--background-color-subtle)',
    border: '1px solid var(--border-color-light)',
    borderLeft: 'none',
    borderRight: 'none',
    color: 'var(--foreground-color-secondary)',
  },
  '.el-calendar-table:first-child': {
    borderLeft: '1px solid var(--border-color-light)',
  },
  '.el-calendar-table:last-child': {
    borderRight: '1px solid var(--border-color-light)',
  },
  '.el-calendar-table td': {
    borderColor: 'var(--border-color-light)',
  },
  '.el-calendar-table .el-calendar-day': {
    padding: '4px',
    height: 'auto',
    fontSize: '12px',
    border: '1px solid transparent',
    '&:hover': {
      background: 'none',
      border: '1px solid var(--primary-color)',
    },
  },
  '.el-calendar-table td.is-selected': {
    backgroundColor: 'color-mix(in srgb, var(--primary-color) 6%, transparent)',
    color: 'inherit',
  },
  '.el-calendar-table td.is-selected .el-calendar-day': {
    border: '1px solid color-mix(in srgb, var(--primary-color) 60%, transparent)',
  },
  '.el-calendar-table:not(.is-range) td.next, .el-calendar-table:not(.is-range) td.prev': {
    color: 'var(--foreground-color-secondary)',
    opacity: 0.6,
  },
});

export const headerCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  margin: '0 auto 10px',
});

export const headerTitleCss = css({
  minWidth: '110px',
  textAlign: 'center',
  fontSize: '16px',
  fontWeight: 500,
  color: 'var(--foreground-color-emphasis)',
});

export const dateBoxCss = css({
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  boxSizing: 'border-box',
});

export const dateRowCss = css({
  flex: 1,
  display: 'flex',
  justifyContent: 'flex-end',
  alignItems: 'flex-start',
});

export const dateNumberCss = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: '18px',
  height: '18px',
  fontSize: '12px',
  lineHeight: '18px',
});

export const tagListCss = css({
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'flex-end',
  width: '70%',
  height: '88px',
});

export const tagCss = css({
  marginBottom: '2px',
  padding: '0 4px',
  borderRadius: '2px',
  fontSize: '12px',
  lineHeight: '16px',
  textAlign: 'center',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
});
