import { Authenticator } from '@aws-amplify/ui-react';
import '@aws-amplify/ui-react/styles.css';
import { Route, Routes } from 'react-router-dom';
import Callback from './pages/Callback';
import Dashboard from './pages/Dashboard';

function App() {
  return (
    <Authenticator>
      {({ signOut, user }) => (
        <>
          <header className="site-header">
            <div className="brand">
              <h1>Win Yahoo Fantasy Football</h1>
              <p>Your league dashboard for standings, schedules, and roster planning.</p>
            </div>
            <div className="account">
              <span>{user?.signInDetails?.loginId}</span>
              <button type="button" onClick={signOut}>
                Sign out
              </button>
            </div>
          </header>

          <main>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/yahoo/callback" element={<Callback />} />
            </Routes>
          </main>
        </>
      )}
    </Authenticator>
  );
}

export default App;
