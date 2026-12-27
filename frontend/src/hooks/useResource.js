import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../services/api';
export function useResource(loader, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision(n => n + 1), []);
  useEffect(() => {
    let current = true;
    setLoading(true); setError('');
    Promise.resolve().then(loader).then(result => { if (current) setData(result); })
      .catch(e => { if (current) { setData(null); setError(errorMessage(e)); } })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [...deps, revision]);
  return { data, loading, error, reload };
}
