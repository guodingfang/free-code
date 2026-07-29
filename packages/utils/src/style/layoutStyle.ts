type flexDirection = 'row' | 'row-reverse' | 'column' | 'column-reverse';
type flexWrap = 'nowrap' | 'wrap' | 'wrap-reverse' | 'initial' | 'inherit';

const flexLayoutStyle = {
  flex: {
    display: 'flex',
  },
  flex_1: {
    flex: 1,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  fd_r: {
    flexDirection: 'row' as flexDirection,
  },
  fd_rr: {
    flexDirection: 'row-reverse' as flexDirection,
  },
  fd_c: {
    flexDirection: 'column' as flexDirection,
  },
  fd_cr: {
    flexDirection: 'column-reverse' as flexDirection,
  },
  fw_w: {
    flexWrap: 'wrap' as flexWrap,
  },
  ai_c: {
    alignItems: 'center',
  },
  ai_fs: {
    alignItems: 'flex-start',
  },
  ai_fe: {
    alignItems: 'flex-end',
  },
  ai_bl: {
    alignItems: 'baseline',
  },
  as_c: {
    alignSelf: 'center',
  },
  as_fs: {
    alignSelf: 'flex-start',
  },
  as_fe: {
    alignSelf: 'flex-end',
  },
  as_bl: {
    alignSelf: 'baseline',
  },
  ac_c: {
    alignContent: 'center',
  },
  ac_fs: {
    alignContent: 'flex-start',
  },
  ac_fe: {
    alignContent: 'flex-end',
  },
  ac_sa: {
    alignContent: 'space-around',
  },
  ac_sb: {
    alignContent: 'space-between',
  },
  ac_s: {
    alignContent: 'stretch',
  },
  jc_c: {
    justifyContent: 'center',
  },
  jc_sb: {
    justifyContent: 'space-between',
  },
  jc_sa: {
    justifyContent: 'space-around',
  },
  jc_fe: {
    justifyContent: 'flex-end',
  },
  jc_fs: {
    justifyContent: 'flex-start',
  },
};

export { flexLayoutStyle };
