import { useTranslation } from 'react-i18next';
import { useNav } from '../app/nav';

export default function BottomNav() {
  const { t } = useTranslation();
  const { screen, push } = useNav();
  const items = [
    ['home', t('appName')],
    ['check', t('checkBuses')],
    ['live', t('liveBus')],
    ['add', t('addBus')],
  ] as const;
  return (
    <nav className="glass bottom-nav">
      {items.map(([name, label]) => (
        <button key={name} type="button" aria-current={screen.name === name ? 'page' : undefined} onClick={() => screen.name !== name && push({ name })}>
          {label}
        </button>
      ))}
    </nav>
  );
}
