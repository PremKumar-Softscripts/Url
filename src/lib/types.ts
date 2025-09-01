export interface Tag {
  _id: string;
  _type: "tag";
  name: string;
}

export interface Url {
  _id: string;
  _type: "url";
  title: string;
  description: string;
  url: string;
  publishedAt: string;
  tags: Tag[];
}
