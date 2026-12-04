import type enUS from './en-US';
type MessageTree<T> = { [K in keyof T]: T[K] extends string ? string : MessageTree<T[K]> };
/** Require every locale to translate all nested interface messages. */
export type Messages = MessageTree<typeof enUS>;
