import MyBuses from './MyBuses';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../app/auth';
import { useNav } from '../../app/nav';
import { Button, LanguageSwitch, Screen, TextSizeToggle } from '../../components/ui';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { user, isAdmin, signOut } = useAuth();
  const { back, push } = useNav();
  return (
    <Screen title={user?.displayName ?? ''} onBack={back}>
      <div className="flex items-center gap-4">
        {user?.photoURL && <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="h-16 w-16 rounded-full" />}
        <div className="min-w-0">
          <p className="text-xl font-bold text-brand-900">{user?.displayName}</p>
          <p className="break-all text-base text-slate-600">{user?.email}</p>
        </div>
      </div>
      <MyBuses />
      <LanguageSwitch />
      <div className="rounded-2xl bg-brand-800 p-3 text-white">
        <TextSizeToggle />
      </div>
      {isAdmin && <Button onClick={() => push({ name: 'admin' })}>{t('admin')}</Button>}
      <Button variant="secondary" onClick={() => void signOut()}>
        {t('signOut')}
      </Button>
    </Screen>
  );
}
