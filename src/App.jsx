/**
 * © 2026 Senti. Все права защищены (см. LICENSE в корне проекта).
 */

import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useParams, useSearchParams, useLocation } from 'react-router-dom';
import { trackPageView, initAnalytics } from './lib/analytics.js';
import { pixelPageView } from './lib/metaPixel.js';
import Privacy from './app-marketing/Privacy.jsx';
import { GiftBuy, GiftStatus } from './app-marketing/GiftPage.jsx';
import ReplyCardBuilder from './app-reply/ReplyCardBuilder.jsx';
import { initGuestClaim } from './lib/guestAccount.js';
import { initTelegramLink } from './lib/telegramAccountLink.js';
import { capturePromoFromUrl } from './lib/promo.js';
import { supabase } from './lib/supabaseClient.js';
import { attachReferralIfAny, trackReferralVisit } from './lib/referral.js';
import ReferralRedirect from './app-referral/ReferralRedirect.jsx';
import { BuilderProvider } from './app-builder/builderStore.jsx';
import BuilderShell from './app-builder/BuilderShell.jsx';
import InvitationRuntime from './app-recipient/InvitationRuntime.jsx';
import InvitationList from './app-dashboard/InvitationList.jsx';
import ResponseView from './app-dashboard/ResponseView.jsx';
import Landing from './app-marketing/Landing.jsx';
import Home, { Congrats } from './app-marketing/Home.jsx';
import NotFound from './components/ui/NotFound.jsx';
import PaymentStatus from './app-builder/PaymentStatus.jsx';
import { captureBoxKey, captureStartParam } from './lib/newyearBox.js';
import OccasionBuilder from './app-builder/OccasionBuilder.jsx';

// «Наш музей»: пока MUSEUM_PUBLIC = false, страницы видит только владелец (MuseumGate).
const MuseumBuilder = lazy(() => import('./app-museum/MuseumBuilder.jsx'));
// Админка грузится отдельным файлом только при заходе в неё — покупатели её не скачивают.
const AdminApp = lazy(() => import('./app-admin/AdminApp.jsx'));
// Кабинет блогера нужен единицам — тоже отдельным файлом.
const PartnerPanel = lazy(() => import('./app-referral/PartnerPanel.jsx'));
const MuseumDemo = lazy(() => import('./app-museum/MuseumDemo.jsx'));
const MuseumAbout = lazy(() => import('./app-museum/MuseumAbout.jsx'));
const MuseumGate = lazy(() => import('./app-museum/MuseumGate.jsx'));

// Новогодняя шкатулка писем. Ключ хозяина убираем из адреса до первой отправки аналитики.
const BoxPage = lazy(() => import('./app-box/BoxPage.jsx').then((m) => ({ default: m.BoxPage })));
const shop = (name) => lazy(() => import('./app-box/ShopPages.jsx').then((m) => ({ default: m[name] })));
const SurprisePage = shop('SurprisePage');
const SurpriseHost = shop('SurpriseHost');
const KitPage = shop('KitPage');
const BuyStatus = shop('BuyStatus');
const GroupPage = lazy(() => import('./app-box/GroupPage.jsx').then((m) => ({ default: m.GroupPage })));
const BoxCreatePage = lazy(() => import('./app-box/BoxPage.jsx').then((m) => ({ default: m.BoxCreatePage })));
captureStartParam();
captureBoxKey();

function Lazy({ children }) {
  return <Suspense fallback={<div style={{ minHeight: '100dvh', background: '#2b1320' }} />}>{children}</Suspense>;
}

// Адрес админки нарочно не угадываемый и не в публичных ссылках сайта —
// /admin слишком легко найти перебором ботов. Поменять адрес, если он
// когда-нибудь «утечёт», можно только здесь.
const ADMIN_PATH = '/xujayin';

/**
 * Один счётчик просмотров на всё приложение. Висит внутри роутера, поэтому
 * ловит и первый заход, и любую навигацию по SPA (обычный счётчик страниц
 * здесь бы не сработал: перезагрузки документа при переходах нет).
 */
function PageViewTracker() {
  const location = useLocation();
  useEffect(() => {
    initAnalytics();
    initGuestClaim();
    initTelegramLink();
    capturePromoFromUrl();
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
    trackPageView(location.pathname);
    pixelPageView(location.pathname);
  }, [location.pathname]);
  return null;
}

/**
 * Привязка покупателя к блогеру живёт здесь, а не в AuthGate: войти можно с
 * нескольких экранов, а привязать партнёра надо ровно один раз и независимо
 * от того, через какой. RPC идемпотентна, лишний вызов безвреден.
 */
function useReferralAttachment() {
  useEffect(() => {
    // Блогер может дать и обычную ссылку senti.uz/?ref=<код> — засчитываем
    // её так же, как короткую /r/<код>.
    try {
      const ref = new URLSearchParams(window.location.search).get('ref');
      if (ref && !window.location.pathname.startsWith('/r/')) trackReferralVisit(ref);
    } catch { /* кривой адрес — просто без партнёра */ }

    supabase.auth.getSession().then(({ data }) => {
      if (data.session) attachReferralIfAny();
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && (event === 'SIGNED_IN' || event === 'USER_UPDATED')) {
        // Внутри колбэка нельзя ждать запросы Supabase — откладываем.
        setTimeout(() => attachReferralIfAny(), 0);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);
}

function newDraftId() {
  return `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function NewDraftRedirect() {
  const [searchParams] = useSearchParams();
  const query = searchParams.toString();
  // Хвост ?template=... должен пережить редирект, иначе выбор шаблона в галерее теряется
  return <Navigate to={`/builder/${newDraftId()}${query ? `?${query}` : ''}`} replace />;
}

function BuilderRoute() {
  const { draftId } = useParams();
  const [searchParams] = useSearchParams();
  return (
    <BuilderProvider
      draftId={draftId}
      initialTemplateId={searchParams.get('template')}
      replyTo={(searchParams.get('reply') || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || null}
      replyKind={searchParams.get('kind') === 'thanks' ? 'thanks' : 'card'}
    >
      <BuilderShell />
    </BuilderProvider>
  );
}

function EditBuilderRoute() {
  const { invitationId } = useParams();
  return (
    <BuilderProvider draftId={`edit-${invitationId}`} editInvitationId={invitationId}>
      <BuilderShell />
    </BuilderProvider>
  );
}

export default function App() {
  useReferralAttachment();

  return (
    <BrowserRouter>
      <PageViewTracker />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/date" element={<Landing />} />
        <Route path="/congrats" element={<Congrats />} />
        <Route path="/my" element={<Navigate to="/dashboard" replace />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/gift" element={<GiftBuy />} />
        <Route path="/gift/:giftId" element={<GiftStatus />} />
        <Route path="/reply/:slug" element={<ReplyCardBuilder />} />
        {/* Каждый новый черновик получает свой id — иначе второе приглашение
            перезаписало бы localStorage первого */}
        <Route path="/builder" element={<NewDraftRedirect />} />
        {/* Новые поводы — пока тест, страница открыта только владельцу (is_admin) */}
        <Route path="/builder/occasion" element={<OccasionBuilder />} />
        <Route path="/builder/edit/:invitationId" element={<EditBuilderRoute />} />
        <Route path="/builder/:draftId" element={<BuilderRoute />} />
        <Route path="/payment/:invitationId" element={<PaymentStatus />} />
        <Route path="/i/:slug" element={<InvitationRuntime />} />
        {/* Реферальные ссылки блогеров: senti.uz/r/<код>, кабинет — /partner */}
        <Route path="/box" element={<Lazy><BoxCreatePage /></Lazy>} />
        <Route path="/surprise" element={<Lazy><SurprisePage /></Lazy>} />
        <Route path="/surprise/:slug" element={<Lazy><SurpriseHost /></Lazy>} />
        <Route path="/kit/:slug" element={<Lazy><KitPage /></Lazy>} />
        <Route path="/buy/:giftId" element={<Lazy><BuyStatus /></Lazy>} />
        <Route path="/g/:slug" element={<Lazy><GroupPage /></Lazy>} />
        <Route path="/b/:slug" element={<Lazy><BoxPage /></Lazy>} />
        <Route path="/r/:code" element={<ReferralRedirect />} />
        <Route path="/partner" element={<Lazy><PartnerPanel /></Lazy>} />
        <Route path="/dashboard" element={<InvitationList />} />
        <Route path="/dashboard/response/:invitationId" element={<ResponseView />} />
        <Route path="/museum" element={<Lazy><MuseumGate><MuseumAbout /></MuseumGate></Lazy>} />
        <Route path="/museum/create" element={<Lazy><MuseumGate><MuseumBuilder /></MuseumGate></Lazy>} />
        <Route path="/museum/demo" element={<Lazy><MuseumGate><MuseumDemo /></MuseumGate></Lazy>} />
        <Route path="/museum/edit/:invitationId" element={<Lazy><MuseumGate><MuseumBuilder /></MuseumGate></Lazy>} />
        <Route path="/lab/museum" element={<Navigate to="/museum/create" replace />} />
        <Route path="/lab/museum/demo" element={<Navigate to="/museum/demo" replace />} />
        <Route
          path={`${ADMIN_PATH}/*`}
          element={(
            <Suspense fallback={<div style={{ minHeight: '100dvh', background: '#F6F5F3' }} />}>
              <AdminApp basePath={ADMIN_PATH} />
            </Suspense>
          )}
        />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
