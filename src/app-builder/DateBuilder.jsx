/**
 * © 2026 Senti. Все права защищены.
 * Конструктор приглашения вместе с черновиком: новый (/builder/:draftId)
 * и правка опубликованного (/builder/edit/:invitationId).
 */

import { useParams, useSearchParams } from 'react-router-dom';
import { BuilderProvider } from './builderStore.jsx';
import BuilderShell from './BuilderShell.jsx';

export default function DateBuilder({ edit = false }) {
  const { draftId, invitationId } = useParams();
  const [searchParams] = useSearchParams();
  const props = edit
    ? { draftId: `edit-${invitationId}`, editInvitationId: invitationId }
    : {
      draftId,
      initialTemplateId: searchParams.get('template'),
      replyTo: (searchParams.get('reply') || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || null,
      replyKind: searchParams.get('kind') === 'thanks' ? 'thanks' : 'card',
    };
  return <BuilderProvider {...props}><BuilderShell /></BuilderProvider>;
}
