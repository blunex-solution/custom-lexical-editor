import { createLinkMatcherWithRegExp } from '@lexical/link';

const URL_REG =
  /((https?:\/\/(www\.)?)|(www\.))[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_+.~#?&//=]*)/;

export const EDITOR_URL_MATCHER = createLinkMatcherWithRegExp(URL_REG, (text) =>
  text.startsWith('http') ? text : `https://${text}`,
);
