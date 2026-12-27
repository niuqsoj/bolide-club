import { t, type TranslationKey } from './index';

/**
 * Apply the static UI translations to markup carrying:
 * - `data-i18n`: plain textContent
 * - `data-i18n-html`: trusted local catalog markup (for inline <kbd>)
 * - `data-i18n-aria`: aria-label
 * - `data-i18n-title`: title tooltip
 * - `data-i18n-content`: meta content
 */
export function applyStaticTranslations(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n as TranslationKey);
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-html]').forEach((el) => {
    el.innerHTML = t(el.dataset.i18nHtml as TranslationKey);
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach((el) => {
    el.setAttribute('aria-label', t(el.dataset.i18nAria as TranslationKey));
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach((el) => {
    el.title = t(el.dataset.i18nTitle as TranslationKey);
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-content]').forEach((el) => {
    el.setAttribute('content', t(el.dataset.i18nContent as TranslationKey));
  });
}
