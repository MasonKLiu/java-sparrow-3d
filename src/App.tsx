import { Toaster } from 'sonner';
import { CageScene } from './components/CageScene';
import { HUD } from './components/HUD';
import { useBirdStore } from './store/useBirdStore';

export default function App() {
  const ambience = useBirdStore((s) => s.ambience);

  return (
    <main className="app-root">
      <CageScene />
      <HUD />
      <Toaster
        position="bottom-center"
        offset={94}
        theme={ambience === 'night' ? 'dark' : 'light'}
        toastOptions={{
          style: {
            borderRadius: '14px',
            backdropFilter: 'blur(16px)',
            fontFamily: 'inherit',
          },
        }}
      />
    </main>
  );
}
