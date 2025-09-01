// src/lib/queries.ts
export const urlsQuery = `*[_type == "Url"]{
  _id,
  title,
  description,
  "tags": tags[]->{
    _id,
    name
  },
  url,
  publishedAt
} | order(publishedAt desc)`;