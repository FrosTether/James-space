export type ItemKind = "link" | "note" | "project";
export type ItemVisibility = "public" | "admin";

export type HostedItem = {
  id: string;
  title: string;
  url: string | null;
  body: string | null;
  kind: ItemKind;
  visibility: ItemVisibility;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type ItemInput = {
  title: string;
  url: string | null;
  body: string | null;
  kind: ItemKind;
  visibility: ItemVisibility;
};

export type ReleaseCheck = {
  id: number;
  text: string;
  done: boolean;
  updatedAt: string | null;
};

export type Session = {
  email: string;
  csrf: string;
  exp: number;
};

export type StoreKind = "d1" | "kv" | "memory";
