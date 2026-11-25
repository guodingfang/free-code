/** 指标编码：后端按同一规则校验，A-Z / 0-9 / _ / -，长度 1–64 */
export const METRIC_CODE_PATTERN = /^[A-Z0-9_-]{1,64}$/;

const CODE_SUFFIX_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * 随机指标编码（M + 6 位大写字母数字）：只保证格式合法，唯一性由后端在创建时判定。
 */
export function createRandomMetricCode(): string {
  let suffix = '';
  for (let index = 0; index < 6; index += 1) {
    suffix += CODE_SUFFIX_ALPHABET[Math.floor(Math.random() * CODE_SUFFIX_ALPHABET.length)];
  }
  return `M${suffix}`;
}
