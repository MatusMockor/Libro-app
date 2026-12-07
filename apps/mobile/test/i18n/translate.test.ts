import { describe, expect, it } from '@jest/globals';
import { t } from '../../src/i18n';

describe('translate', () => {
  it('fills the placeholders of a text', () => {
    expect(t('common.fieldWithError', { label: 'Heslo', error: 'Skontroluj heslo.' })).toBe(
      'Heslo, Skontroluj heslo.',
    );
  });

  it('keeps a placeholder without a value', () => {
    expect(t('common.fieldWithError', { label: 'Heslo' })).toBe('Heslo, {error}');
  });

  it('writes numbers into the placeholders', () => {
    expect(t('reading.session.page', { page: 41 })).toBe('Strana 41');
  });

  it('answers a text without placeholders unchanged', () => {
    expect(t('common.back')).toBe('Späť');
  });
});
