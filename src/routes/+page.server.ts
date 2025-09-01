// src/routes/+page.ts
import type { PageLoad } from './$types';
import { sanityClient } from '$lib/sanity';
import { urlsQuery } from '$lib/queries';

export const load: PageLoad = async () => {
  const urls = await sanityClient.fetch(urlsQuery);
  return { urls };
};
