import { useEffect, useState } from 'react';
import Landing from './components/Landing.jsx';
import Studio from './components/Studio.jsx';
import { preloadAssets } from './lib/cardRender.js';

export default function App() {
  const [view, setView] = useState('landing');
  const [assets, setAssets] = useState({});

  // Wordmark, seal and the three webfonts — the card can't be measured correctly
  // until they're in, so this runs once up front for both views.
  useEffect(() => {
    let live = true;
    preloadAssets().then((a) => live && setAssets(a));
    return () => { live = false; };
  }, []);

  const go = (next) => {
    setView(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  // Keep the back button meaningful between the two views.
  useEffect(() => {
    const onPop = (e) => setView(e.state?.view === 'studio' ? 'studio' : 'landing');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const start = () => {
    window.history.pushState({ view: 'studio' }, '', '#studio');
    go('studio');
  };
  const home = () => {
    window.history.pushState({ view: 'landing' }, '', '#');
    go('landing');
  };

  return view === 'studio'
    ? <Studio assets={assets} onHome={home} />
    : <Landing assets={assets} onStart={start} />;
}
