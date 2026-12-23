import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { listApprovedPhotos } from '../../lib/photos';

/** Shows only admin-approved photos. Unapproved photos never reach this component. */
export function ApprovedPhotos({ routeId, stopId }: { routeId: string; stopId: string }) {
  const { t } = useTranslation();
  const [items, setItems] = useState<{ id: string; url: string }[]>([]);

  useEffect(() => {
    let alive = true;
    listApprovedPhotos(routeId, stopId)
      .then((r) => {
        if (alive) setItems(r);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [routeId, stopId]);

  if (items.length === 0) return null;
  return (
    <section className="grid grid-cols-2 gap-3">
      {items.map((i) => (
        <img
          key={i.id}
          src={i.url}
          alt={t('photoAlt')}
          loading="lazy"
          className="w-full rounded-xl border-2 border-brand-700 object-cover"
        />
      ))}
    </section>
  );
}
