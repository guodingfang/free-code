import { describe, expect, it } from 'vitest';
import {
  bumpPageVersion,
  cleanPageVersionInput,
  comparePageVersion,
  describePublishVersion,
  formatPageVersion,
  isSamePageVersion,
  isValidPageVersion,
  normalizePageVersion,
  planPageVersion,
} from '../../packages/utils/src/pageVersion';

describe('normalizePageVersion', () => {
  it('后端还是 int32 时把整数当补丁位', () => {
    expect(normalizePageVersion(14)).toBe('1.0.14');
    expect(normalizePageVersion(0)).toBe('1.0.0');
  });

  it('数字字符串同样按补丁位解析（publish 可能回 "15"）', () => {
    expect(normalizePageVersion('15')).toBe('1.0.15');
  });

  it('已经语义化时原样透传，补 y.z 的缺省段', () => {
    expect(normalizePageVersion('1.0.14')).toBe('1.0.14');
    expect(normalizePageVersion('v2.3.1')).toBe('2.3.1');
    expect(normalizePageVersion('2.3')).toBe('2.3.0');
  });

  it('带后缀的版本不猜段位，原样返回', () => {
    expect(normalizePageVersion('1.0.14-beta.1')).toBe('1.0.14-beta.1');
  });

  it('空值与非法数值返回 null', () => {
    expect(normalizePageVersion(null)).toBeNull();
    expect(normalizePageVersion(undefined)).toBeNull();
    expect(normalizePageVersion('')).toBeNull();
    expect(normalizePageVersion(Number.NaN)).toBeNull();
    expect(normalizePageVersion(1.5)).toBeNull();
  });
});

describe('bumpPageVersion', () => {
  it('默认补丁位 +1，整数与字符串口径一致', () => {
    expect(bumpPageVersion(14)).toBe('1.0.15');
    expect(bumpPageVersion('1.0.14')).toBe('1.0.15');
    expect(bumpPageVersion('1.10.0')).toBe('1.10.1');
  });

  it('次版本 / 主版本重置低位', () => {
    expect(bumpPageVersion('1.0.14', 'minor')).toBe('1.1.0');
    expect(bumpPageVersion('1.4.2', 'major')).toBe('2.0.0');
  });

  it('拿不到版本号时返回 null，交给调用方兜底', () => {
    expect(bumpPageVersion(null)).toBeNull();
    expect(bumpPageVersion('1.0.14-beta.1')).toBeNull();
  });
});

describe('formatPageVersion', () => {
  it('统一带 v 前缀，整数也能显示成 1.0.x', () => {
    expect(formatPageVersion(14)).toBe('v1.0.14');
    expect(formatPageVersion('1.0.15')).toBe('v1.0.15');
  });

  it('空值给占位符，可覆盖', () => {
    expect(formatPageVersion(null)).toBe('—');
    expect(formatPageVersion(undefined, '未用')).toBe('未用');
  });
});

describe('isSamePageVersion', () => {
  it('一边整数一边字符串也要判等', () => {
    expect(isSamePageVersion(14, '1.0.14')).toBe(true);
    expect(isSamePageVersion('1.0.14', '1.0.14')).toBe(true);
  });

  it('版本不同或缺一边时不等', () => {
    expect(isSamePageVersion(14, '1.0.15')).toBe(false);
    expect(isSamePageVersion(null, null)).toBe(false);
    expect(isSamePageVersion(14, null)).toBe(false);
  });
});

describe('planPageVersion', () => {
  it('没有当前版本（首次发布）也从 1.0.0 起步', () => {
    expect(planPageVersion(null)).toBe('1.0.0');
    expect(planPageVersion(null, 'minor')).toBe('1.0.0');
    expect(planPageVersion(undefined, 'major')).toBe('1.0.0');
  });

  it('有当前版本时按选中的档位推进', () => {
    expect(planPageVersion('1.0.14')).toBe('1.0.15');
    expect(planPageVersion('1.0.14', 'minor')).toBe('1.1.0');
    expect(planPageVersion('1.4.2', 'major')).toBe('2.0.0');
  });
});

describe('isValidPageVersion / cleanPageVersionInput', () => {
  it('只认三段数字，容忍 v 前缀与空格', () => {
    expect(isValidPageVersion('1.0.0')).toBe(true);
    expect(isValidPageVersion(' v2.3.14 ')).toBe(true);
    expect(isValidPageVersion('1.0')).toBe(false);
    expect(isValidPageVersion('1.0.0-beta')).toBe(false);
    expect(isValidPageVersion('')).toBe(false);
    expect(cleanPageVersionInput(' V1.0.0 ')).toBe('1.0.0');
  });
});

describe('comparePageVersion', () => {
  it('按段位比较，字符串序不等于版本序', () => {
    expect(comparePageVersion('1.9.0', '1.10.0')).toBeLessThan(0);
    expect(comparePageVersion('2.0.0', '1.99.99')).toBeGreaterThan(0);
    expect(comparePageVersion('1.0.14', 14)).toBe(0);
  });

  it('任一方不可解析时返回 null（调用方不做回退告警）', () => {
    expect(comparePageVersion('1.0.0', null)).toBeNull();
    expect(comparePageVersion('1.0.0-beta', '1.0.0')).toBeNull();
  });
});

describe('describePublishVersion', () => {
  it('后端按手填版本落库时是成功文案', () => {
    expect(describePublishVersion('2.0.0', '2.0.0', '生产')).toEqual({
      mismatch: false,
      text: '发布成功，v2.0.0 已部署到「生产」环境',
    });
  });

  it('后端没接受手填版本要明确告知实际版本，不能假装成功', () => {
    const notice = describePublishVersion('2.0.0', '1.0.16', '生产');
    expect(notice.mismatch).toBe(true);
    expect(notice.text).toContain('v1.0.16');
    expect(notice.text).toContain('v2.0.0');
  });

  it('响应没带版本号时走兜底文案', () => {
    expect(describePublishVersion('2.0.0', null, '测试')).toEqual({
      mismatch: false,
      text: '发布成功，已部署到「测试」环境',
    });
  });
});
