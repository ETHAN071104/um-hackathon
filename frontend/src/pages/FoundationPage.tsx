import { useEffect, useState } from 'react';
import { getBackendOverview, type Category } from '../services/api';

type Connection =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'connected'; service: string; categories: Category[] };

export function FoundationPage() {
  const [connection, setConnection] = useState<Connection>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      setConnection({ status: 'error' });
    }, 5000);

    getBackendOverview(controller.signal)
      .then((overview) => {
        if (!controller.signal.aborted) setConnection({ status: 'connected', ...overview });
      })
      .catch(() => {
        if (!controller.signal.aborted) setConnection({ status: 'error' });
        controller.abort();
      })
      .finally(() => window.clearTimeout(timeout));

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt]);

  function retry() {
    setConnection({ status: 'loading' });
    setAttempt((previous) => previous + 1);
  }

  return (
    <main>
      <header>
        <h1>Retriever</h1>
        <p>Campus peer support at Universiti Malaya</p>
      </header>

      <section aria-labelledby="connection-heading">
        <h2 id="connection-heading">Backend connection</h2>
        <p role="status" className={`status ${connection.status}`}>
          {connection.status === 'loading' && 'Connecting to the Java backend…'}
          {connection.status === 'connected' && `Connected to ${connection.service}`}
          {connection.status === 'error' && 'Could not reach the Java backend. Check that it is running and try again.'}
        </p>
        {connection.status === 'error' && <button onClick={retry}>Retry connection</button>}
      </section>

      {connection.status === 'connected' && (
        <section aria-labelledby="categories-heading">
          <h2 id="categories-heading">Supported request categories</h2>
          <ul>
            {connection.categories.map((category) => (
              <li key={category.id}>
                <h3>{category.name}</h3>
                <p>{category.description}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <footer><a href="#home">Back to Retriever</a></footer>
    </main>
  );
}
