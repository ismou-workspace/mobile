import { type ItemContent, parseTotp, siteTitle } from '@ismou-workspace/pass-contracts/items';

export interface FormErrors {
  title?: 'required';
  expiryMonth?: 'month';
  expiryYear?: 'year';
  totp?: 'key';
  /** The custom fields holding a setup key that doesn't work, by id. */
  fields?: string[];
}

/** The content as it is saved: empty sites left out, a login without a title takes its site's name. */
export function finished(content: ItemContent): ItemContent {
  if (content.type !== 'login') return { ...content, title: content.title.trim() };
  const urls = content.urls.map((url) => url.trim()).filter(Boolean);
  const title = content.title.trim() || (urls[0] ? siteTitle(urls[0]) : '');
  return { ...content, title, urls };
}

/** What stops a finished content from being saved. */
export function formErrors(content: ItemContent): FormErrors {
  const errors: FormErrors = {};
  if (!content.title) errors.title = 'required';
  if (content.type === 'card') {
    if (content.expiryMonth && !/^(0[1-9]|1[0-2])$/.test(content.expiryMonth)) {
      errors.expiryMonth = 'month';
    }
    if (content.expiryYear && !/^\d{4}$/.test(content.expiryYear)) errors.expiryYear = 'year';
  }
  if (content.type === 'login' && content.totp && !parseTotp(content.totp)) errors.totp = 'key';
  const broken = content.fields.filter(
    (field) => field.kind === 'totp' && field.value && !parseTotp(field.value),
  );
  if (broken.length) errors.fields = broken.map(({ id }) => id);
  return errors;
}
