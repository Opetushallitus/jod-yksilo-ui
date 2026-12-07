import { LoaderFunction } from 'react-router';

import { useSearchStore } from '@/stores/useSearchStore';

const loader = (async ({ request }) => {
  const { search, query } = useSearchStore.getState();
  const searchParams = new URL(request.url).searchParams;
  const q = searchParams.get('q') ?? '';
  const trimmedQ = q.trim();
  const isTooShort = trimmedQ.length < 3;

  // Invalid queries clear previous results without requesting opportunities.
  if (isTooShort || trimmedQ !== query) {
    await search(trimmedQ);
  }

  return { query: trimmedQ, showMinLengthError: searchParams.has('q') && isTooShort };
}) satisfies LoaderFunction<{}>;

export type LoaderData = Awaited<ReturnType<typeof loader>>;
export default loader;
