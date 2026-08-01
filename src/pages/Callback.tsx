import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { client } from '../lib/amplifyClient';

export default function Callback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const hasRun = useRef(false);

  useEffect(() => {
    if (hasRun.current) return;
    hasRun.current = true;

    const code = searchParams.get('code');
    const yahooError = searchParams.get('error');

    if (yahooError) {
      setError(`Yahoo declined the connection request: ${yahooError}`);
      return;
    }

    if (!code) {
      setError('No authorization code was returned by Yahoo.');
      return;
    }

    client.mutations
      .connectYahooAccount({
        code,
        redirectUri: import.meta.env.VITE_YAHOO_REDIRECT_URI,
      })
      .then(({ errors }) => {
        if (errors?.length) {
          setError(errors.map((e) => e.message).join(', '));
          return;
        }
        navigate('/', { replace: true });
      })
      .catch((err) => setError(err instanceof Error ? err.message : String(err)));
  }, [searchParams, navigate]);

  return (
    <section className="section-card">
      <h2>Connecting your Yahoo account…</h2>
      {error ? (
        <p className="error-text">{error}</p>
      ) : (
        <p>Hang tight while we finish linking your Yahoo Fantasy account.</p>
      )}
    </section>
  );
}
