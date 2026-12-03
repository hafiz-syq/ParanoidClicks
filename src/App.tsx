import { useEffect, useState } from 'react';
import Landing from './components/Landing';
import RoomView from './components/RoomView';

type Route = { room: string; isHost: boolean };

const readRoute = (): Route | null => {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const room = params.get('room');
  if (!room) return null;
  return { room: room.toUpperCase(), isHost: params.get('role') === 'host' };
};

export default function App() {
  const [route, setRoute] = useState<Route | null>(readRoute);

  useEffect(() => {
    const onHash = () => setRoute(readRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  if (!route) return <Landing />;
  return <RoomView key={`${route.room}-${route.isHost}`} room={route.room} isHost={route.isHost} />;
}
