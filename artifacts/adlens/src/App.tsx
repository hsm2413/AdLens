import { type FormEvent, type ReactNode, useEffect, useMemo, useState } from 'react';
import { ErrorBoundary } from '@/components/error-boundary';
import NotFound from '@/pages/not-found';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Calculator,
  Check,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Compass,
  FileInput,
  Gauge,
  Lightbulb,
  MousePointerClick,
  RotateCcw,
  Sparkles,
  Target,
  TrendingUp,
  WalletCards,
  Download,
  Info,
  Layers3,
  ChartNoAxesCombined,
  ShieldCheck,
  CircleHelp,
  Coins,
} from 'lucide-react';
import { Link, Route, Switch, Router as WouterRouter, useLocation } from 'wouter';

type CampaignDraft = {
  spend: string;
  impressions: string;
  clicks: string;
  conversions: string;
  revenue: string;
};

type CampaignData = {
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  revenue: number;
};

type MetricValue = number | null;

type PersistedCampaignState = {
  draft: CampaignDraft;
  campaign: CampaignData | null;
};

const emptyDraft: CampaignDraft = {
  spend: '',
  impressions: '',
  clicks: '',
  conversions: '',
  revenue: '',
};

const campaignStorageKey = 'adlens_campaign_data';
const fieldCopy: Record<keyof CampaignDraft, { label: string; hint: string; unit: string }> = {
  spend: { label: '광고비', hint: '캠페인에 사용한 총 비용', unit: '원' },
  impressions: { label: '노출수', hint: '광고가 화면에 표시된 횟수', unit: '회' },
  clicks: { label: '클릭수', hint: '광고를 클릭한 횟수', unit: '회' },
  conversions: { label: '전환수', hint: '목표 행동이 완료된 횟수', unit: '회' },
  revenue: { label: '매출', hint: '캠페인으로 발생한 총 매출', unit: '원' },
};

const numberFormat = new Intl.NumberFormat('ko-KR');
const debugStateKey = '__adlens_debug_installed__';
const debugPreviousUrlKey = '__adlens_debug_previous_url__';

function debugLog(event: string, details: Record<string, unknown> = {}) {
  if (typeof window === 'undefined' || !import.meta.env.DEV) return;
  const debugWindow = window as Window & { [debugPreviousUrlKey]?: string };
  const currentUrl = window.location.href;
  const entry = {
    time: new Date().toISOString(),
    event,
    previousUrl: debugWindow[debugPreviousUrlKey] ?? currentUrl,
    currentUrl,
    ...details,
  };
  console.debug(`[AdLens DEBUG] ${JSON.stringify(entry)}`);
  debugWindow[debugPreviousUrlKey] = currentUrl;
}

function installDebugDiagnostics() {
  if (typeof window === 'undefined' || (window as Window & { [debugStateKey]?: boolean })[debugStateKey]) return;
  (window as Window & { [debugStateKey]?: boolean })[debugStateKey] = true;

  const originalPushState = window.history.pushState;
  window.history.pushState = function pushState(...args) {
    debugLog('history.pushState', { nextUrl: String(args[2] ?? '') });
    return originalPushState.apply(this, args);
  };

  const originalReplaceState = window.history.replaceState;
  window.history.replaceState = function replaceState(...args) {
    debugLog('history.replaceState', { nextUrl: String(args[2] ?? '') });
    return originalReplaceState.apply(this, args);
  };

  window.addEventListener('popstate', () => debugLog('popstate'));
  window.addEventListener('hashchange', () => debugLog('hashchange'));
  const navigationApi = (window as Window & { navigation?: EventTarget }).navigation;
  navigationApi?.addEventListener('navigate', (event) => {
    const navigationEvent = event as Event & {
      destination?: { url?: string };
      navigationType?: string;
      canIntercept?: boolean;
    };
    debugLog('navigation.navigate', {
      nextUrl: navigationEvent.destination?.url,
      reason: navigationEvent.navigationType,
      canIntercept: navigationEvent.canIntercept,
    });
  });
  window.addEventListener('beforeunload', (event) => {
    debugLog('beforeunload', { persisted: event.defaultPrevented });
  });
  window.addEventListener('pagehide', (event) => debugLog('pagehide', { persisted: event.persisted }));
  window.addEventListener('pageshow', (event) => debugLog('pageshow', { persisted: event.persisted }));
  document.addEventListener('visibilitychange', () => debugLog('visibilitychange', { visibilityState: document.visibilityState }));

  const originalWebSocket = window.WebSocket;
  window.WebSocket = new Proxy(originalWebSocket, {
    construct(target, args) {
      const socket = Reflect.construct(target, args) as WebSocket;
      debugLog('websocket.created', { url: String(args[0] ?? '') });
      socket.addEventListener('open', () => debugLog('websocket.open', { url: socket.url }));
      socket.addEventListener('close', (event) => debugLog('websocket.close', { url: socket.url, code: event.code, reason: event.reason }));
      socket.addEventListener('error', () => debugLog('websocket.error', { url: socket.url }));
      return socket;
    },
  });

  debugLog('diagnostics.installed');
}

function debugSetLocation(setLocation: (path: string) => void, path: string, reason: string) {
  debugLog('setLocation', { nextUrl: path, reason });
  setLocation(path);
}

function useDebugLifecycle(component: string) {
  useEffect(() => {
    debugLog('component.mount', { component });
    return () => debugLog('component.unmount', { component });
  }, [component]);
}

function isValidDraftValue(value: unknown): value is string {
  return typeof value === 'string' && (value === '' || (Number.isFinite(Number(value)) && Number(value) >= 0));
}

function isCampaignDraft(value: unknown): value is CampaignDraft {
  if (!value || typeof value !== 'object') return false;
  const draft = value as Partial<Record<keyof CampaignDraft, unknown>>;
  return (Object.keys(fieldCopy) as (keyof CampaignDraft)[]).every((field) => isValidDraftValue(draft[field]));
}

function isCampaignData(value: unknown): value is CampaignData {
  if (!value || typeof value !== 'object') return false;
  const data = value as Partial<Record<keyof CampaignData, unknown>>;
  return (Object.keys(fieldCopy) as (keyof CampaignData)[]).every(
    (field) => typeof data[field] === 'number' && Number.isFinite(data[field]) && data[field] >= 0,
  );
}

function readPersistedCampaignState(): PersistedCampaignState {
  if (typeof window === 'undefined') return { draft: emptyDraft, campaign: null };

  try {
    const saved = window.localStorage.getItem(campaignStorageKey);
    if (!saved) return { draft: emptyDraft, campaign: null };

    const parsed: unknown = JSON.parse(saved);
    if (!parsed || typeof parsed !== 'object') return { draft: emptyDraft, campaign: null };

    const state = parsed as Partial<PersistedCampaignState>;
    return {
      draft: isCampaignDraft(state.draft) ? state.draft : emptyDraft,
      campaign: isCampaignData(state.campaign) ? state.campaign : null,
    };
  } catch {
    return { draft: emptyDraft, campaign: null };
  }
}

function parseDraft(draft: CampaignDraft): CampaignData {
  return {
    spend: Number(draft.spend),
    impressions: Number(draft.impressions),
    clicks: Number(draft.clicks),
    conversions: Number(draft.conversions),
    revenue: Number(draft.revenue),
  };
}

function formatNumber(value: number) {
  return Number.isFinite(value) ? numberFormat.format(Math.round(value)) : '—';
}

function formatWon(value: MetricValue) {
  if (value === null || !Number.isFinite(value)) return '—';
  return value < 0 ? `-₩${formatNumber(Math.abs(value))}` : `₩${formatNumber(value)}`;
}

function formatPercent(value: MetricValue, digits: number) {
  return value === null || !Number.isFinite(value) ? '—' : `${value.toFixed(digits)}%`;
}

function formatSignedPercent(value: MetricValue, digits: number) {
  if (value === null || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(digits)}%`;
}

function calculateMetrics(data: CampaignData) {
  return {
    ctr: data.impressions > 0 ? (data.clicks / data.impressions) * 100 : null,
    cpc: data.clicks > 0 ? data.spend / data.clicks : null,
    cvr: data.clicks > 0 ? (data.conversions / data.clicks) * 100 : null,
    cpa: data.conversions > 0 ? data.spend / data.conversions : null,
    roas: data.spend > 0 ? (data.revenue / data.spend) * 100 : null,
  };
}



// Secondary indicators use the same input values and do not infer profitability.
function calculateExtendedMetrics(data: CampaignData) {
  return {
    ...calculateMetrics(data),
    cpm: data.impressions > 0 ? data.spend / data.impressions * 1000 : null,
    rpc: data.clicks > 0 ? data.revenue / data.clicks : null,
    rpm: data.impressions > 0 ? data.revenue / data.impressions * 1000 : null,
    aov: data.conversions > 0 ? data.revenue / data.conversions : null,
    acos: data.revenue > 0 ? data.spend / data.revenue * 100 : null,
    afterAdSpend: data.revenue - data.spend,
  };
}

function downloadCampaignCsv(data: CampaignData) {
  const metrics = calculateExtendedMetrics(data);
  const entries = [
    ['항목', '값', '단위'],
    ['광고비', data.spend, '원'],
    ['노출수', data.impressions, '회'],
    ['클릭수', data.clicks, '회'],
    ['전환수', data.conversions, '건'],
    ['매출', data.revenue, '원'],
    ['CTR', metrics.ctr, '%'],
    ['CPC', metrics.cpc, '원'],
    ['CPM', metrics.cpm, '원'],
    ['RPC', metrics.rpc, '원'],
    ['RPM', metrics.rpm, '원'],
    ['CVR', metrics.cvr, '%'],
    ['CPA', metrics.cpa, '원'],
    ['AOV', metrics.aov, '원'],
    ['ROAS', metrics.roas, '%'],
    ['ACOS', metrics.acos, '%'],
    ['광고비 차감액 (기타 비용 미반영)', metrics.afterAdSpend, '원'],
  ];
  const quote = (value: string | number | null) => `"${String(value ?? '계산 불가').replace(/"/g, '""')}"`;
  const csv = '\uFEFF' + entries.map(row => row.map(quote).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'AdLens_campaign_report.csv';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Shell({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  useEffect(() => {
    debugLog('route.change', { nextUrl: location, component: 'Shell' });
  }, [location]);
  const steps = [
    { path: '/input', label: '데이터 입력', num: '01' },
    { path: '/dashboard', label: '성과 분석', num: '02' },
    { path: '/diagnosis', label: '성과 진단', num: '03' },
    { path: '/simulation', label: '예산 시뮬레이션', num: '04' },
  ];
  return (
    <div className="app-grid min-h-[100dvh] bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-5 px-5 py-3.5 lg:px-8">
          <Link href="/" data-testid="link-logo-home" className="group flex shrink-0 items-center gap-2.5 no-underline">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-primary text-primary-foreground"><BarChart3 size={20} strokeWidth={2.4} /></span>
            <span className="display-font text-[21px] font-bold tracking-[-0.065em] text-foreground">AdLens<span className="text-primary">.</span></span>
            <span className="ml-2 hidden rounded-md bg-muted px-2 py-1 text-[10px] font-bold tracking-wide text-muted-foreground lg:inline">MARKETING LAB</span>
          </Link>
          <nav aria-label="주요 메뉴" className="hidden items-center gap-1 md:flex">
            {steps.map((step) => (
              <Link key={step.path} href={step.path} data-testid={`link-nav-${step.path.slice(1)}`}
                className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-[13px] font-semibold no-underline transition-colors ${location === step.path ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}>
                {step.label}
              </Link>
            ))}
          </nav>
          <Link href="/input" className="hidden items-center gap-2 rounded-lg border border-primary/20 px-3 py-2 text-xs font-bold text-primary no-underline transition-colors hover:bg-primary/5 sm:flex">
            <Calculator size={15} /> 계산기 열기 <ArrowRight size={14}/>
          </Link>
        </div>
        <nav aria-label="모바일 주요 메뉴" className="scrollbar-hide mx-auto flex max-w-7xl gap-1 overflow-x-auto border-t border-border/70 px-4 py-1.5 md:hidden">
          {steps.map((step) => (
            <Link key={step.path} href={step.path} data-testid={`link-mobile-${step.path.slice(1)}`}
              className={`whitespace-nowrap rounded-md px-3 py-2 text-[12px] font-semibold no-underline ${location === step.path ? 'bg-primary/10 text-primary' : 'text-muted-foreground'}`}>
              {step.num} {step.label}
            </Link>
          ))}
        </nav>
      </header>
      <main>{children}</main>
      <footer className="mx-auto mt-8 flex max-w-7xl flex-col gap-2 border-t border-border px-5 pb-9 pt-6 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between lg:px-8">
        <span className="display-font font-bold tracking-[-0.02em] text-foreground">AdLens <span className="font-medium text-muted-foreground">© Marketing performance toolkit</span></span>
        <span>입력 데이터는 현재 브라우저에 보관되며 서버로 전송하지 않습니다.</span>
      </footer>
    </div>
  );
}

function PrimaryButton({
  children, onClick, type = 'button', testId, disabled = false, variant = 'primary',
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  testId: string;
  disabled?: boolean;
  variant?: 'primary' | 'quiet';
}) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} data-testid={testId}
      className={`group inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-[13px] font-bold transition-all hover:-translate-y-px active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 ${variant === 'primary' ? 'bg-primary text-primary-foreground shadow-[0_5px_14px_hsl(217_86%_55%_/_0.19)] hover:bg-primary/90' : 'border border-border bg-white text-foreground hover:border-primary/30 hover:bg-primary/5'}`}>
      {children}
    </button>
  );
}

function SectionKicker({ number, children }: { number: string; children: ReactNode }) {
  return (
    <div className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
      <span className="display-font text-primary/75">{number}</span>
      <span className="h-px w-5 bg-primary/40" />
      <span>{children}</span>
    </div>
  );
}

function HomePage() {
  const [, setLocation] = useLocation();
  useDebugLifecycle('HomePage');
  const demo = { spend: 500000, impressions: 100000, clicks: 2500, conversions: 100, revenue: 2000000 };
  const metrics = calculateExtendedMetrics(demo);
  return (
    <div className="mx-auto max-w-7xl px-5 pb-10 pt-10 lg:px-8 lg:pb-20 lg:pt-16">
      <section className="grid items-center gap-8 lg:grid-cols-[1.05fr_.95fr] lg:gap-12">
        <div className="animate-rise-in">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-3 py-1.5 text-[11px] font-bold text-primary"><span className="h-1.5 w-1.5 rounded-full bg-accent"/> FREE MARKETING ANALYTICS TOOL</span>
          <h1 className="mt-6 text-[clamp(2.4rem,5.3vw,4.45rem)] font-extrabold leading-[1.15] tracking-[-0.075em] text-foreground">
            복잡한 광고 성과,<br/><span className="text-primary">한눈에 분석하세요.</span>
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-7 text-muted-foreground sm:text-base">광고비부터 매출까지 5가지 데이터만 입력하면 핵심 KPI를 즉시 계산하고, 캠페인의 성과와 다음 액션까지 확인할 수 있어요.</p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <PrimaryButton onClick={() => debugSetLocation(setLocation, '/input', 'home CTA click')} testId="button-start-analysis">무료로 성과 계산하기 <ArrowRight size={17}/></PrimaryButton>
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck size={15} className="text-accent"/> 회원가입 없이 · 브라우저 내 계산</span>
          </div>
          <div className="mt-8 flex flex-wrap gap-3 text-[11px] font-semibold text-muted-foreground">
            {['실시간 KPI 계산', '성과 진단', '예산 시뮬레이션'].map(item => <span key={item} className="flex items-center gap-1.5"><Check size={14} className="text-primary"/>{item}</span>)}
          </div>
        </div>
        <div className="animate-rise-in-delay-2 overflow-hidden rounded-[20px] border border-border bg-white shadow-[0_22px_65px_hsl(216_48%_31%_/_0.09)]">
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            <div><p className="text-xs font-bold text-foreground">캠페인 성과 미리보기</p><p className="mt-0.5 text-[11px] text-muted-foreground">실제 입력 전 확인하는 샘플 데이터입니다.</p></div>
            <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold text-primary">SAMPLE DATA</span>
          </div>
          <div className="grid grid-cols-2 gap-3 p-5 sm:p-6">
            <div className="col-span-2 rounded-xl bg-[#f0f6ff] p-5">
              <div className="flex items-center justify-between"><span className="text-xs font-semibold text-muted-foreground">광고 수익률 · ROAS</span><ChartNoAxesCombined size={19} className="text-primary"/></div>
              <div className="display-font mt-2 text-[44px] font-bold leading-none tracking-[-0.06em] text-primary">{formatPercent(metrics.roas, 0)}</div>
              <p className="mt-2 text-[11px] text-muted-foreground">광고비 {formatWon(demo.spend)} · 매출 {formatWon(demo.revenue)}</p>
            </div>
            {[['CTR', formatPercent(metrics.ctr, 2), '클릭률'], ['CPC', formatWon(metrics.cpc), '클릭당 비용'], ['CVR', formatPercent(metrics.cvr, 2), '전환율'], ['CPA', formatWon(metrics.cpa), '전환당 비용']].map(([key, value, label]) => (
              <div key={key} className="rounded-xl border border-border bg-white p-4"><p className="text-[11px] text-muted-foreground">{label} <span className="font-bold text-primary">{key}</span></p><p className="display-font mt-2 text-[23px] font-bold tracking-tight text-foreground">{value}</p></div>
            ))}
          </div>
          <div className="flex items-center justify-between border-t border-border bg-muted/40 px-6 py-3 text-[11px] text-muted-foreground"><span>데이터 입력부터 개선 전략까지</span><span className="flex items-center gap-1 font-bold text-primary">AdLens Analysis <ArrowRight size={13}/></span></div>
        </div>
      </section>
      <section className="mt-14 grid gap-4 border-t border-border pt-9 sm:grid-cols-3 lg:mt-20">
        {[
          { icon: Calculator, n: '01', title: '실시간 계산', body: '광고 데이터 5개만 입력하면 핵심 지표와 세부 계산값을 확인합니다.' },
          { icon: Gauge, n: '02', title: '성과 분석 · 진단', body: '효율성·전환·재무 관점으로 지표를 나누어 보고 개선 후보를 살펴봅니다.' },
          { icon: Compass, n: '03', title: '예산 시뮬레이션', body: '현재 효율이 유지된다는 가정 아래 예산 변화에 따른 예상 성과를 비교합니다.' },
        ].map(({ icon: Icon, n, title, body }) => (
          <div key={n} className="rounded-xl border border-border bg-white p-6 shadow-sm" data-testid={`card-how-${n}`}>
            <div className="mb-5 flex items-center justify-between"><span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon size={19}/></span><span className="display-font text-sm font-bold text-border">{n}</span></div>
            <h2 className="text-[15px] font-bold">{title}</h2><p className="mt-2 text-xs leading-6 text-muted-foreground">{body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}

function InputPage({ draft, setDraft, setCampaign }: {
  draft: CampaignDraft;
  setDraft: (next: CampaignDraft) => void;
  setCampaign: (next: CampaignData) => void;
}) {
  const [, setLocation] = useLocation();
  useDebugLifecycle('InputPage');
  const [errors, setErrors] = useState<Partial<Record<keyof CampaignDraft, string>>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const fields = Object.keys(fieldCopy) as (keyof CampaignDraft)[];
  const isPreviewReady = fields.every(field => draft[field].trim() !== '' && isValidDraftValue(draft[field]))
    && Number(draft.clicks) <= Number(draft.impressions)
    && Number(draft.conversions) <= Number(draft.clicks);
  const preview = isPreviewReady ? calculateExtendedMetrics(parseDraft(draft)) : null;
  const updateField = (field: keyof CampaignDraft, value: string) => {
    if (!isValidDraftValue(value)) return;
    setDraft({ ...draft, [field]: value });
    setErrors(current => {
      const next = { ...current }; delete next[field];
      if (field === 'impressions' || field === 'clicks') { delete next.impressions; delete next.clicks; }
      if (field === 'conversions') delete next.conversions;
      return next;
    });
  };
  const validate = () => {
    const next: Partial<Record<keyof CampaignDraft, string>> = {};
    fields.forEach(field => {
      if (draft[field].trim() === '') next[field] = '필수 입력 항목입니다.';
      else if (!Number.isFinite(Number(draft[field])) || Number(draft[field]) < 0) next[field] = '0 이상의 숫자를 입력하세요.';
    });
    if (!next.impressions && !next.clicks && Number(draft.clicks) > Number(draft.impressions)) next.clicks = '클릭수는 노출수보다 클 수 없습니다.';
    if (!next.clicks && !next.conversions && Number(draft.conversions) > Number(draft.clicks)) next.conversions = '전환수는 클릭수보다 클 수 없습니다.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitAttempted(true);
    if (!validate()) return;
    setCampaign(parseDraft(draft));
    debugSetLocation(setLocation, '/dashboard', 'campaign form submit');
  };
  const sample = () => { setDraft({ spend: '500000', impressions: '100000', clicks: '2500', conversions: '100', revenue: '2000000' }); setErrors({}); setSubmitAttempted(false); };
  const quickMetrics = [
    { label: '클릭률', code: 'CTR', value: preview ? formatPercent(preview.ctr, 2) : '—' },
    { label: '클릭당 비용', code: 'CPC', value: preview ? formatWon(preview.cpc) : '—' },
    { label: '전환율', code: 'CVR', value: preview ? formatPercent(preview.cvr, 2) : '—' },
    { label: '전환당 비용', code: 'CPA', value: preview ? formatWon(preview.cpa) : '—' },
    { label: '광고 수익률', code: 'ROAS', value: preview ? formatPercent(preview.roas, 0) : '—' },
  ];
  return (
    <div className="mx-auto max-w-7xl px-5 pb-10 pt-9 lg:px-8 lg:pb-20 lg:pt-12">
      <div className="mb-7 animate-rise-in">
        <SectionKicker number="01 / CALCULATOR">ad performance calculator</SectionKicker>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div><h1 className="text-[clamp(1.95rem,4vw,2.75rem)] font-extrabold tracking-[-0.06em]">광고 성과 계산기</h1><p className="mt-2 text-sm leading-6 text-muted-foreground">데이터를 입력하면 주요 지표가 자동으로 계산됩니다.</p></div>
          <span className="flex items-center gap-1.5 self-start rounded-full border border-accent/30 bg-accent/10 px-3 py-1.5 text-[11px] font-bold text-primary"><span className="h-1.5 w-1.5 rounded-full bg-accent"/> LIVE CALCULATION</span>
        </div>
      </div>
      <form onSubmit={submit} noValidate data-testid="form-campaign-data" className="animate-rise-in-delay-1">
        <section className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-7">
            <div className="flex items-center gap-2.5"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><FileInput size={18}/></span><div><h2 className="text-sm font-bold">캠페인 데이터 입력</h2><p className="mt-0.5 text-[11px] text-muted-foreground">동일한 기간·캠페인의 데이터를 입력해 주세요.</p></div></div>
            <button type="button" onClick={sample} className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-2 text-xs font-bold text-primary hover:bg-primary/5" data-testid="button-fill-sample"><Sparkles size={14}/> 예시 데이터 채우기</button>
          </div>
          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-7 lg:grid-cols-5 lg:gap-3">
            {fields.map(field => {
              const copy = fieldCopy[field], error = errors[field];
              return (
                <label key={field} className="block" data-testid={`field-${field}`}>
                  <span className="mb-2 flex items-center gap-1.5 text-[13px] font-bold text-foreground">{copy.label}<span className="text-[10px] font-semibold text-primary">*</span></span>
                  <span className="relative block">
                    <input type="number" min="0" step={field === 'spend' || field === 'revenue' ? 'any' : '1'}
                      inputMode={field === 'spend' || field === 'revenue' ? 'decimal' : 'numeric'}
                      value={draft[field]} onChange={event => updateField(field, event.target.value)}
                      onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }}
                      aria-invalid={Boolean(error)} aria-describedby={error ? `error-${field}` : undefined}
                      data-testid={`input-${field === 'spend' ? 'ad-spend' : field}`}
                      className={`display-font h-12 w-full rounded-lg border bg-white px-3 pr-8 text-[18px] font-semibold tracking-tight outline-none transition-all placeholder:text-muted-foreground/35 focus:ring-2 focus:ring-primary/10 ${error ? 'border-destructive' : 'border-border focus:border-primary'}`} placeholder="0"/>
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-muted-foreground">{copy.unit}</span>
                  </span>
                  <span className="mt-2 block min-h-4 text-[10px] leading-4 text-muted-foreground">{copy.hint}</span>
                  {error && <span id={`error-${field}`} role="alert" data-testid={`error-${field === 'spend' ? 'ad-spend' : field}`} className="mt-1 flex items-start gap-1 text-[11px] font-semibold text-destructive"><CircleAlert size={13}/>{error}</span>}
                </label>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-[#f8faff] px-5 py-4 sm:px-7">
            <span className="flex items-center gap-2 text-[11px] text-muted-foreground"><ShieldCheck size={16} className="text-primary"/> 입력한 데이터는 현재 브라우저에만 저장됩니다.</span>
            <PrimaryButton type="submit" testId="button-submit-analysis">상세 성과 분석하기 <ArrowRight size={16}/></PrimaryButton>
          </div>
        </section>
        {submitAttempted && Object.keys(errors).length > 0 && <p role="alert" data-testid="status-validation-error" className="mt-3 text-right text-xs font-semibold text-destructive">입력값을 확인하고 다시 시도하세요.</p>}
      </form>
      <section className="mt-6 animate-rise-in-delay-2" aria-label="실시간 주요 계산 결과">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-extrabold tracking-tight">주요 계산 결과 <span className="display-font ml-1 text-[11px] font-semibold tracking-normal text-muted-foreground">KEY METRICS</span></h2><p className="mt-1 text-xs text-muted-foreground">입력값을 수정하면 아래 지표가 즉시 바뀝니다.</p></div>{preview ? <span className="flex items-center gap-1.5 text-[11px] font-bold text-accent"><CircleCheck size={14}/> 계산 완료</span> : <span className="text-[11px] text-muted-foreground">5개 항목을 모두 입력해 주세요</span>}</div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {quickMetrics.map(({ label, code, value }) => <div key={code} data-testid={`preview-${code.toLowerCase()}`} className={`rounded-xl border bg-white p-4 shadow-sm sm:p-5 ${code === 'ROAS' ? 'border-primary/35 bg-[#f0f6ff]' : 'border-border'}`}><div className="flex items-center justify-between"><p className="text-xs text-muted-foreground">{label}</p><span className="display-font text-[10px] font-bold text-primary">{code}</span></div><p className={`display-font mt-5 text-[24px] font-bold tracking-[-0.045em] sm:text-[28px] ${code === 'ROAS' ? 'text-primary' : 'text-foreground'}`}>{value}</p></div>)}
        </div>
        <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-5 text-muted-foreground"><Info size={14} className="mt-0.5 shrink-0"/> 지표는 입력한 수치의 산술 결과입니다. 광고 수익성 판단에는 상품 원가·운영비 등 추가 정보가 필요합니다.</p>
      </section>
    </div>
  );
}

type MetricDisplay = {
  code: string;
  title: string;
  value: string;
  formula: string;
  description: string;
  testId: string;
};

function DetailedMetricCard({ metric, featured = false }: { metric: MetricDisplay; featured?: boolean }) {
  return (
    <article className={`metric-detail-card rounded-xl border bg-white p-5 transition-colors hover:border-primary/35 ${featured ? 'border-primary/30' : 'border-border'}`} data-testid={metric.testId}>
      <div className="flex items-start justify-between gap-2"><div><span className="text-[13px] font-bold text-foreground">{metric.title}</span><span className="display-font ml-1.5 text-[11px] font-bold text-primary">{metric.code}</span></div><span title={metric.description} aria-label={metric.description} className="rounded-full bg-muted p-1 text-muted-foreground"><CircleHelp size={13}/></span></div>
      <div className={`display-font mt-5 text-[31px] font-bold leading-tight tracking-[-0.06em] ${featured ? 'text-primary' : 'text-foreground'}`}>{metric.value}</div>
      <div className="mt-5 border-t border-border pt-3"><p className="text-[10px] font-bold text-muted-foreground">계산 공식</p><p className="mt-1.5 break-keep text-[11px] leading-5 text-foreground">{metric.formula}</p></div>
      <p className="mt-2 text-[11px] leading-5 text-muted-foreground">{metric.description}</p>
    </article>
  );
}

function MetricGroup({ title, english, subtitle, icon: Icon, metrics }: { title: string; english: string; subtitle: string; icon: typeof Gauge; metrics: MetricDisplay[] }) {
  return (
    <section className="mt-9" aria-label={title}>
      <div className="mb-4 flex items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon size={19}/></span><div><h2 className="text-[17px] font-extrabold tracking-tight">{title} <span className="display-font ml-1 text-[11px] font-semibold tracking-normal text-muted-foreground">{english}</span></h2><p className="mt-1 text-xs text-muted-foreground">{subtitle}</p></div></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{metrics.map(metric => <DetailedMetricCard key={metric.code} metric={metric} featured={['CTR','CVR','ROAS'].includes(metric.code)}/>)}</div>
    </section>
  );
}

function Funnel({ data }: { data: CampaignData }) {
  const metrics = calculateMetrics(data);
  const max = Math.max(data.impressions, 1);
  const steps = [
    { label: '노출', value: data.impressions, color: 'bg-primary', icon: Target, transition: null, transitionLabel: null },
    { label: '클릭', value: data.clicks, color: 'bg-accent', icon: MousePointerClick, transition: metrics.ctr, transitionLabel: 'CTR' },
    { label: '전환', value: data.conversions, color: 'bg-secondary', icon: TrendingUp, transition: metrics.cvr, transitionLabel: 'CVR' },
  ];
  return (
    <div className="rounded-2xl border border-border bg-card p-5 sm:p-7" data-testid="card-conversion-funnel">
      <div className="mb-7 flex items-start justify-between">
        <div>
          <h2 className="text-base font-bold">전환 퍼널</h2>
          <p className="mt-1 text-xs text-muted-foreground">유입부터 목표 행동까지</p>
        </div>
        <BarChart3 size={18} className="text-primary" />
      </div>
      <div className="space-y-5">
        {steps.map(({ label, value, color, icon: Icon, transition, transitionLabel }) => (
          <div key={label}>
            <div data-testid={`funnel-step-${label}`}>
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 font-semibold"><Icon size={14} className="text-muted-foreground" />{label}</span>
                <span className="display-font font-bold">{formatNumber(value)}</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-muted">
                <div className={`h-full rounded-full ${color} transition-all duration-700`} style={{ width: `${Math.max((value / max) * 100, value > 0 ? 3 : 0)}%` }} />
              </div>
            </div>
            {transitionLabel && (
              <div className="flex items-center gap-3 py-3 pl-1 text-[11px] text-muted-foreground" data-testid={`funnel-transition-${transitionLabel.toLowerCase()}`}>
                <span className="h-5 w-px bg-border" />
                <span className="display-font font-bold text-primary">↓ {transitionLabel} {formatPercent(transition, 2)}</span>
                <span>다음 단계 전환율</span>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-7 flex items-center gap-2 border-t border-border pt-4 text-[11px] text-muted-foreground">
        <span className="animate-pulse-line h-1.5 w-1.5 rounded-full bg-accent" />
        실제 입력값 기준으로 계산됨
      </div>
    </div>
  );
}

function SummaryCard({ data }: { data: CampaignData }) {
  const rows = [
    ['광고비', formatWon(data.spend), 'ad-spend'],
    ['노출', formatNumber(data.impressions), 'impressions'],
    ['클릭', formatNumber(data.clicks), 'clicks'],
    ['전환', formatNumber(data.conversions), 'conversions'],
    ['매출', formatWon(data.revenue), 'revenue'],
  ];
  return (
    <div className="rounded-2xl border border-border bg-card p-5 sm:p-7" data-testid="card-campaign-summary">
      <div className="mb-7 flex items-start justify-between">
        <div><h2 className="text-base font-bold">캠페인 요약</h2><p className="mt-1 text-xs text-muted-foreground">입력한 원본 데이터</p></div>
        <WalletCards size={18} className="text-primary" />
      </div>
      <dl className="divide-y divide-border">
        {rows.map(([label, value, id]) => (
          <div key={label} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="display-font text-sm font-bold" data-testid={`summary-${id}`}>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function DashboardPage({ data }: { data: CampaignData | null }) {
  const [, setLocation] = useLocation();
  useDebugLifecycle('DashboardPage');
  const metrics = useMemo(() => (data ? calculateExtendedMetrics(data) : null), [data]);
  if (!data || !metrics) return <EmptyAnalysis onStart={() => debugSetLocation(setLocation, '/input', 'empty dashboard CTA click')} title="먼저 캠페인 데이터를 입력하세요." body="입력한 숫자를 바탕으로 성과 계산서가 만들어집니다." />;
  const efficiency: MetricDisplay[] = [
    { code:'CTR', title:'클릭률', value:formatPercent(metrics.ctr,2), formula:'(클릭수 ÷ 노출수) × 100', description:'노출 중 클릭이 발생한 비율입니다. 소재·타겟팅 검토에 활용합니다.', testId:'metric-ctr' },
    { code:'CPC', title:'클릭당 비용', value:formatWon(metrics.cpc), formula:'광고비 ÷ 클릭수', description:'광고 클릭 1회를 얻는 데 사용한 평균 광고비입니다.', testId:'metric-cpc' },
    { code:'CPM', title:'1,000회 노출당 비용', value:formatWon(metrics.cpm), formula:'(광고비 ÷ 노출수) × 1,000', description:'광고가 1,000회 노출되는 데 들어간 평균 비용입니다.', testId:'metric-cpm' },
    { code:'RPC', title:'클릭당 매출', value:formatWon(metrics.rpc), formula:'매출 ÷ 클릭수', description:'클릭 1회당 귀속된 평균 매출액입니다. 순이익은 아닙니다.', testId:'metric-rpc' },
    { code:'RPM', title:'1,000회 노출당 매출', value:formatWon(metrics.rpm), formula:'(매출 ÷ 노출수) × 1,000', description:'노출 1,000회당 귀속된 평균 매출을 환산한 값입니다.', testId:'metric-rpm' },
  ];
  const conversion: MetricDisplay[] = [
    { code:'CVR', title:'전환율', value:formatPercent(metrics.cvr,2), formula:'(전환수 ÷ 클릭수) × 100', description:'클릭 중 설정한 목표 행동이 완료된 비율입니다.', testId:'metric-cvr' },
    { code:'CPA', title:'전환당 비용', value:formatWon(metrics.cpa), formula:'광고비 ÷ 전환수', description:'전환 1건을 얻는 데 사용한 평균 광고비입니다.', testId:'metric-cpa' },
    { code:'AOV', title:'전환당 매출', value:formatWon(metrics.aov), formula:'매출 ÷ 전환수', description:'전환 1건당 평균 귀속 매출입니다. 구매 전환인 경우 객단가로 활용할 수 있습니다.', testId:'metric-aov' },
  ];
  const financial: MetricDisplay[] = [
    { code:'ROAS', title:'광고 수익률', value:formatPercent(metrics.roas,0), formula:'(매출 ÷ 광고비) × 100', description:'광고비 대비 귀속 매출 비율입니다. 광고 외 비용을 반영한 이익률이 아닙니다.', testId:'metric-roas' },
    { code:'ACOS', title:'매출 대비 광고비 비중', value:formatPercent(metrics.acos,2), formula:'(광고비 ÷ 매출) × 100', description:'귀속 매출 중 광고비가 차지하는 비율입니다. 매출이 0이면 계산하지 않습니다.', testId:'metric-acos' },
    { code:'AFTER AD', title:'광고비 차감 잔여액', value:formatWon(metrics.afterAdSpend), formula:'매출 − 광고비', description:'상품 원가, 배송비, 인건비 등 기타 비용을 차감하기 전의 단순 차액입니다.', testId:'metric-ad-balance' },
  ];
  return (
    <div className="mx-auto max-w-7xl px-5 pb-10 pt-9 lg:px-8 lg:pb-20 lg:pt-12">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 animate-rise-in">
        <div><SectionKicker number="02 / RESULTS">performance report</SectionKicker><h1 className="text-[clamp(1.95rem,4vw,2.75rem)] font-extrabold tracking-[-0.06em]">광고 성과 분석 결과</h1><p className="mt-2 text-sm leading-6 text-muted-foreground">효율성, 전환, 재무 관점으로 성과를 살펴보세요.</p></div>
        <div className="flex items-center gap-2"><Link href="/input" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-white px-3.5 text-xs font-bold text-foreground no-underline hover:bg-muted"><FileInput size={15}/> 데이터 수정</Link><button type="button" onClick={() => downloadCampaignCsv(data)} data-testid="button-download-results" className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-3.5 text-xs font-bold text-white hover:bg-primary/90"><Download size={15}/> CSV 다운로드</button></div>
      </div>
      <section className="animate-rise-in-delay-1 overflow-hidden rounded-xl border border-primary/15 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-[#f8faff] px-5 py-4"><h2 className="flex items-center gap-2 text-sm font-bold"><Layers3 size={17} className="text-primary"/> 이번 캠페인 요약</h2><span className="text-[11px] text-muted-foreground">입력값 기준 · 자동 계산</span></div>
        <div className="grid grid-cols-2 divide-y divide-border sm:grid-cols-5 sm:divide-y-0">
          {[
            ['광고비',formatWon(data.spend)],['노출수',formatNumber(data.impressions)],['클릭수',formatNumber(data.clicks)],['전환수',formatNumber(data.conversions)],['총 매출',formatWon(data.revenue)],
          ].map(([label,value],i) => <div key={label} className={`px-5 py-5 ${i>0?'sm:border-l sm:border-border':''}`}><p className="text-[11px] text-muted-foreground">{label}</p><p className="display-font mt-2 text-[21px] font-bold tracking-[-0.045em]">{value}</p></div>)}
        </div>
      </section>
      <div className="animate-rise-in-delay-2">
        <MetricGroup title="효율성 지표" english="Efficiency" subtitle="광고의 도달·클릭 및 비용 구조를 살펴봅니다." icon={Gauge} metrics={efficiency}/>
        <MetricGroup title="전환 지표" english="Conversion" subtitle="클릭 이후의 목표 행동과 획득 비용을 확인합니다." icon={Target} metrics={conversion}/>
        <MetricGroup title="재무 지표" english="Financial" subtitle="광고비와 귀속 매출의 관계를 확인합니다. 순이익을 의미하지 않습니다." icon={Coins} metrics={financial}/>
      </div>
      <div className="mt-9 grid gap-4 lg:grid-cols-[1.15fr_.85fr] animate-rise-in-delay-3"><Funnel data={data}/><SummaryCard data={data}/></div>
      <section className="mt-4 overflow-hidden rounded-xl border border-border bg-white p-5 sm:p-7" data-testid="card-revenue-breakdown">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-base font-bold">매출 · 광고비 구조</h2><p className="mt-1 text-xs text-muted-foreground">광고비와 매출의 단순 관계를 시각화했습니다.</p></div><ChartNoAxesCombined size={19} className="text-primary"/></div>
        {data.revenue > 0 ? <div className="flex h-5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{width:`${Math.min(data.spend/data.revenue*100,100)}%`}}/><div className="h-full flex-1 bg-accent/50"/></div> : <div className="h-5 rounded-full bg-muted"/>}
        <div className="mt-4 flex flex-wrap justify-between gap-3 text-xs"><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-primary"/> 광고비 {formatWon(data.spend)}</span><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-accent/50"/> 광고비 차감 잔여액 {formatWon(metrics.afterAdSpend)}</span></div>
        <p className="mt-3 text-[11px] leading-5 text-muted-foreground"><Info size={13} className="mr-1 inline"/>광고비가 매출을 초과하는 경우 파란색 막대가 100%가 됩니다. 기타 비용은 미반영이며, 잔여액은 순이익이 아닙니다.</p>
      </section>
      <div className="mt-5 flex flex-col items-start justify-between gap-4 rounded-xl border border-primary/15 bg-[#f0f6ff] p-5 sm:flex-row sm:items-center sm:p-6">
        <div><p className="text-sm font-bold">다음 분석 단계도 확인해 보세요.</p><p className="mt-1 text-xs text-muted-foreground">현재 데이터의 진단과 예산 변화 시나리오를 볼 수 있습니다.</p></div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row"><PrimaryButton onClick={() => debugSetLocation(setLocation, '/diagnosis', 'dashboard diagnosis CTA click')} testId="button-view-diagnosis">캠페인 진단 <ChevronRight size={16}/></PrimaryButton><PrimaryButton onClick={() => debugSetLocation(setLocation, '/simulation', 'dashboard simulation CTA click')} testId="button-view-simulation" variant="quiet">예산 시뮬레이션 <Calculator size={16}/></PrimaryButton></div>
      </div>
    </div>
  );
}

function EmptyAnalysis({ onStart, title, body }: { onStart: () => void; title: string; body: string }) {
  return (
    <div className="mx-auto flex min-h-[65dvh] max-w-xl flex-col items-center justify-center px-5 py-16 text-center">
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-white shadow-[0_8px_22px_hsl(217_86%_55%_/_0.14)]"><BarChart3 size={27} /></div>
      <h1 className="text-2xl font-bold tracking-[-0.05em]">{title}</h1>
      <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">{body}</p>
      <div className="mt-7"><PrimaryButton onClick={onStart} testId="button-empty-start">캠페인 분석 시작 <ArrowRight size={17} /></PrimaryButton></div>
    </div>
  );
}

function getDiagnosis(data: CampaignData) {
  const metrics = calculateMetrics(data);
  const strengths: string[] = [];
  const improvements: string[] = [];
  const actions: string[] = [];

  const revenuePerConversion = data.conversions > 0 ? data.revenue / data.conversions : null;

  if (data.impressions > 0 && data.clicks > 0) {
    strengths.push(`노출 ${formatNumber(data.impressions)}회에서 클릭 ${formatNumber(data.clicks)}건이 발생해 CTR ${formatPercent(metrics.ctr, 2)}로 노출→클릭 흐름을 확인할 수 있습니다.`);
  } else if (data.impressions === 0) {
    improvements.push('노출수가 0회라 CTR을 계산할 수 없습니다. 광고가 실제로 게재되고 있는지와 측정 설정을 먼저 확인하세요.');
    actions.push('게재 상태와 추적 설정에 문제가 없는지 확인해보고, 노출 데이터가 쌓인 기간을 기준으로 다시 분석하세요.');
  } else {
    improvements.push(`노출 ${formatNumber(data.impressions)}회가 있었지만 클릭은 0건이라 CTR은 —입니다. 현재 퍼널의 첫 병목은 노출 이후 클릭 구간에 있습니다.`);
    actions.push('클릭이 발생하지 않은 원인이 광고 소재의 메시지나 타겟팅 조건과 관련 있는지 검토해볼 수 있습니다.');
  }

  if (data.clicks > 0 && data.conversions > 0) {
    strengths.push(`클릭 ${formatNumber(data.clicks)}건 중 전환 ${formatNumber(data.conversions)}건이 발생해 CVR ${formatPercent(metrics.cvr, 2)}, CPA ${formatWon(metrics.cpa)}를 확인할 수 있습니다.`);
    if (data.conversions < data.clicks) {
      improvements.push(`클릭 ${formatNumber(data.clicks)}건 중 ${formatNumber(data.conversions)}건이 전환으로 이어져 CVR ${formatPercent(metrics.cvr, 2)}를 기록했습니다. 전환 효율 개선을 위해 랜딩 페이지, 오퍼, 전환 과정의 이탈 요인을 점검해볼 수 있습니다.`);
      actions.push('광고의 약속과 랜딩 페이지의 첫 화면이 일치하는지, 전환 과정의 어느 단계에서 개선 여지가 있는지 확인해볼 수 있습니다.');
    }
  } else if (data.clicks > 0) {
    improvements.push(`클릭 ${formatNumber(data.clicks)}건이 발생했지만 전환은 0건이라 CVR과 CPA를 계산할 수 없습니다. 클릭 이후 랜딩 페이지, 오퍼, 전환 흐름에 개선 여지가 있는지 확인해볼 수 있습니다.`);
    actions.push('광고에서 약속한 내용과 랜딩 페이지 첫 화면의 연결, 오퍼, 전환 과정이 전환에 영향을 주는지 검토해볼 수 있습니다.');
  }

  if (metrics.roas !== null && metrics.roas > 100) {
    strengths.push(`광고비 ${formatWon(data.spend)}으로 ${formatWon(data.revenue)}의 매출을 발생시켜 ROAS ${formatPercent(metrics.roas, 0)}를 기록했습니다. 귀속 매출이 광고비를 초과했다는 의미이며, 이 수치만으로 순이익을 확정할 수는 없습니다.`);
    actions.push(`현재 ROAS ${formatPercent(metrics.roas, 0)}가 유지되는지 확인하면서 예산을 단계적으로 확대하고, 확대 전후 CPC ${formatWon(metrics.cpc)}와 CPA ${formatWon(metrics.cpa)}를 함께 모니터링하세요.`);
  } else if (metrics.roas !== null && metrics.roas < 100) {
    improvements.push(`광고비 ${formatWon(data.spend)}보다 귀속 매출 ${formatWon(data.revenue)}이 작아 ROAS ${formatPercent(metrics.roas, 0)}입니다. 현재 입력값에서는 광고비가 귀속 매출을 초과합니다.`);
    actions.push('예산을 늘리기 전에 CPC, CPA, 전환당 매출을 함께 확인하고 비용 구조에 영향을 주는 소재·랜딩·오퍼 요인이 있는지 점검해볼 수 있습니다.');
  } else if (metrics.roas !== null) {
    improvements.push(`광고비 ${formatWon(data.spend)}과 귀속 매출 ${formatWon(data.revenue)}이 같아 ROAS ${formatPercent(metrics.roas, 0)}입니다. 광고비 외 비용은 이 계산에 포함되지 않습니다.`);
    actions.push('광고비 외 비용과 전환당 매출을 추가로 확인한 뒤, 동일한 기준으로 다음 기간의 ROAS 변화를 비교하세요.');
  } else {
    improvements.push('광고비가 0원이라 ROAS를 계산할 수 없습니다. 광고비가 기록된 캠페인 구간을 기준으로 매출 효율을 확인하세요.');
    actions.push('광고비와 매출의 집계 기간 및 귀속 기준을 맞춘 뒤 다시 분석하세요.');
  }

  if (revenuePerConversion !== null && metrics.cpa !== null) {
    if (revenuePerConversion > metrics.cpa) {
      strengths.push(`전환당 매출은 ${formatWon(revenuePerConversion)}, CPA는 ${formatWon(metrics.cpa)}입니다. 전환당 매출이 광고 획득 비용보다 크지만, 상품 원가와 운영비는 별도입니다.`);
    } else {
      improvements.push(`전환당 매출 ${formatWon(revenuePerConversion)}이 CPA ${formatWon(metrics.cpa)}보다 크지 않습니다. 광고비와 전환 결과의 비용 구조를 우선 점검하세요.`);
      actions.push('전환당 매출과 CPA가 개선되는지 같은 기간 단위로 추적하고, 전환 품질과 객단가를 함께 확인해볼 수 있습니다.');
    }
  }

  if (strengths.length === 0) strengths.push('현재 데이터에서 긍정적인 흐름을 특정하려면 노출·클릭·전환 중 더 많은 관측값이 필요합니다.');
  if (improvements.length === 0) improvements.push('현재 입력값에서 별도의 데이터 병목은 확인되지 않았습니다. 같은 기준으로 다음 기간의 변화를 비교해 보세요.');
  if (actions.length === 0) actions.push('다음 기간에도 같은 항목을 기록하고 CTR, CVR, CPC, CPA, ROAS의 변화를 함께 비교하세요.');

  let overall = `현재 캠페인의 ${formatNumber(data.impressions)}회 노출, ${formatNumber(data.clicks)}건 클릭, ${formatNumber(data.conversions)}건 전환 데이터를 기준으로 퍼널 관계를 정리했습니다.`;
  if (metrics.roas !== null && metrics.roas > 100) {
    overall = `광고비 ${formatWon(data.spend)}으로 매출 ${formatWon(data.revenue)}을 만들어 ROAS ${formatPercent(metrics.roas, 0)}를 기록했습니다. 귀속 매출이 광고비를 초과했지만, 순이익이나 지속 가능한 확장을 보장하는 수치는 아닙니다.`;
  } else if (metrics.roas !== null && metrics.roas < 100) {
    overall = `광고비 ${formatWon(data.spend)} 대비 매출 ${formatWon(data.revenue)}으로 ROAS ${formatPercent(metrics.roas, 0)}를 기록했습니다. 현재 입력값에서는 광고비가 귀속 매출보다 큽니다.`;
  } else if (data.impressions === 0 || data.clicks === 0) {
    overall = '노출 또는 클릭 데이터가 없어 광고 소재에서 전환까지의 퍼널 관계를 충분히 판단하기 어렵습니다.';
  }

  return { overall, strengths, improvements, actions };
}

function SimulationPage({
  data,
  simulationBudget,
  setSimulationBudget,
}: {
  data: CampaignData | null;
  simulationBudget: string;
  setSimulationBudget: (next: string) => void;
}) {
  const [, setLocation] = useLocation();
  useDebugLifecycle('SimulationPage');

  if (!data) {
    return <EmptyAnalysis onStart={() => debugSetLocation(setLocation, '/input', 'empty simulation CTA click')} title="먼저 캠페인 데이터를 입력하세요." body="예산 시뮬레이션은 입력한 캠페인의 실제 효율을 기준으로 계산합니다." />;
  }

  const budget = Number(simulationBudget);
  const hasBudget = simulationBudget.trim() !== '' && Number.isFinite(budget) && budget >= 0;
  const canEstimate = hasBudget && data.spend > 0;
  const multiplier = canEstimate ? budget / data.spend : null;
  const budgetChangePercent = canEstimate ? ((budget - data.spend) / data.spend) * 100 : null;
  const estimates = {
    clicks: multiplier === null ? null : data.clicks * multiplier,
    conversions: multiplier === null ? null : data.conversions * multiplier,
    revenue: multiplier === null ? null : data.revenue * multiplier,
  };

  const results = [
    { label: '예상 클릭', value: estimates.clicks === null ? '—' : formatNumber(estimates.clicks), note: '현재 클릭 효율 유지 가정', testId: 'simulation-clicks' },
    { label: '예상 전환', value: estimates.conversions === null ? '—' : formatNumber(estimates.conversions), note: '현재 전환 효율 유지 가정', testId: 'simulation-conversions' },
    { label: '예상 매출', value: estimates.revenue === null ? '—' : formatWon(estimates.revenue), note: '현재 매출 효율 유지 가정', testId: 'simulation-revenue' },
  ];

  return (
    <div className="mx-auto max-w-4xl px-5 pb-10 pt-12 lg:px-8 lg:pb-20 lg:pt-20">
      <div className="mb-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-end animate-rise-in">
        <div>
          <SectionKicker number="04 / SIMULATION">budget planning</SectionKicker>
          <h1 className="text-4xl font-extrabold tracking-[-0.07em] sm:text-5xl">예산을 바꿔보기 전에.</h1>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">현재 캠페인의 효율을 그대로 적용했을 때의 단순 추정값을 확인하세요.</p>
        </div>
        <div className="display-font text-xs font-bold text-muted-foreground">STEP <span className="text-primary">04</span> / 04</div>
      </div>

      <section className="rounded-2xl border border-border bg-card p-5 sm:p-7 animate-rise-in-delay-1" data-testid="card-simulation-input">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-bold">시뮬레이션 예산</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">현재 광고비 {formatWon(data.spend)}를 기준으로 계산합니다.</p>
          </div>
          <Calculator size={18} className="text-primary" />
        </div>
        <label className="relative block">
          <span className="sr-only">시뮬레이션 예산</span>
          <input
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={simulationBudget}
            onChange={(event) => setSimulationBudget(event.target.value)}
            data-testid="input-simulation-budget"
            className="display-font h-14 w-full rounded-xl border border-input bg-background px-4 pr-14 text-2xl font-semibold tracking-[-0.04em] outline-none transition-colors placeholder:text-muted-foreground/35 focus:border-primary focus:ring-2 focus:ring-primary/15"
            placeholder="예: 1000000"
          />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">원</span>
        </label>
        <p className="mt-3 text-xs font-semibold text-primary" data-testid="simulation-budget-change">
          현재 예산 대비 {canEstimate ? formatSignedPercent(budgetChangePercent, 0) : '—'}
        </p>
        {simulationBudget !== '' && !hasBudget && (
          <p role="alert" className="mt-2 flex items-center gap-1 text-xs font-medium text-destructive" data-testid="error-simulation-budget">
            <CircleAlert size={13} /> 0 이상의 숫자를 입력하세요.
          </p>
        )}
        {hasBudget && data.spend === 0 && (
          <p className="mt-3 text-xs leading-5 text-muted-foreground" data-testid="status-simulation-unavailable">
            현재 광고비가 0원이어서 예산 대비 효율을 계산할 수 없습니다. 광고비가 기록된 캠페인으로 다시 분석하세요.
          </p>
        )}
      </section>

      <section className="mt-4 grid gap-3 sm:grid-cols-3 animate-rise-in-delay-2" aria-label="예산 시뮬레이션 결과">
        {results.map((result, index) => (
          <div key={result.testId} className={`rounded-2xl border p-5 card-shadow ${index === 2 ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card'}`} data-testid={result.testId}>
            <div className={`mb-6 flex items-center justify-between text-xs font-bold ${index === 2 ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
              <span>{result.label}</span>
              <span className={`h-1.5 w-1.5 rounded-full ${index === 2 ? 'bg-secondary' : 'bg-accent'}`} />
            </div>
            <div className={`display-font text-2xl font-bold tracking-[-0.07em] ${index === 2 ? 'text-secondary' : 'text-foreground'}`}>{canEstimate ? result.value : '—'}</div>
            <div className={`mt-2 text-[11px] ${index === 2 ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>{result.note}</div>
          </div>
        ))}
      </section>

      <div className="mt-4 rounded-2xl border border-dashed border-border bg-muted/40 p-5 text-sm leading-6 text-muted-foreground" data-testid="simulation-disclaimer">
        <span className="font-bold text-foreground">참고:</span> 현재 캠페인의 효율이 동일하게 유지된다는 가정에 따른 단순 추정값입니다. 실제 결과를 보장하지 않으며, 예산이 커질수록 효율이 달라질 수 있습니다.
      </div>

      <div className="mt-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <button type="button" onClick={() => debugSetLocation(setLocation, '/diagnosis', 'simulation diagnosis CTA click')} data-testid="button-simulation-diagnosis" className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-bold text-muted-foreground transition-colors hover:text-primary">
          <ArrowLeft size={16} /> 진단으로
        </button>
        <PrimaryButton onClick={() => debugSetLocation(setLocation, '/dashboard', 'simulation dashboard CTA click')} testId="button-simulation-dashboard" variant="quiet">
          성과 대시보드로 <ArrowRight size={17} />
        </PrimaryButton>
      </div>
    </div>
  );
}

function InsightSection({ title, items, icon: Icon, tone, testId }: { title: string; items: string[]; icon: typeof Check; tone: 'good' | 'watch' | 'action'; testId: string }) {
  const toneClass = tone === 'good' ? 'bg-secondary/30 text-primary' : tone === 'watch' ? 'bg-accent/20 text-accent-foreground' : 'bg-primary/10 text-primary';
  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-7" data-testid={testId}>
      <div className="mb-6 flex items-center gap-3">
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${toneClass}`}><Icon size={17} /></span>
        <h2 className="text-base font-bold">{title}</h2>
      </div>
      <ul className="space-y-4">
        {items.map((item, index) => (
          <li key={item} className="flex gap-3 text-sm leading-6 text-muted-foreground" data-testid={`insight-${tone}-${index}`}>
            <span className="display-font mt-1 text-[11px] font-bold text-primary/65">0{index + 1}</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function DiagnosisPage({ data }: { data: CampaignData | null }) {
  const [, setLocation] = useLocation();
  useDebugLifecycle('DiagnosisPage');
  if (!data) return <EmptyAnalysis onStart={() => debugSetLocation(setLocation, '/input', 'empty diagnosis CTA click')} title="진단할 캠페인이 없습니다." body="캠페인 데이터를 입력하면 퍼널 관계를 기준으로 진단해 드립니다." />;
  const diagnosis = getDiagnosis(data);
  return (
    <div className="mx-auto max-w-4xl px-5 pb-10 pt-12 lg:px-8 lg:pb-20 lg:pt-20">
      <div className="mb-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-end animate-rise-in">
        <div>
          <SectionKicker number="03 / DIAGNOSIS">decision notes</SectionKicker>
          <h1 className="text-4xl font-extrabold tracking-[-0.07em] sm:text-5xl">다음 액션을 정리했습니다.</h1>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">업계 평균이 아니라, 입력한 캠페인 안의 관계만으로 읽었습니다.</p>
        </div>
         <div className="display-font text-xs font-bold text-muted-foreground">STEP <span className="text-primary">03</span> / 04</div>
      </div>

      <section className="mb-4 overflow-hidden rounded-2xl bg-primary p-6 text-primary-foreground sm:p-8 animate-rise-in-delay-1" data-testid="section-overall-diagnosis">
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-primary-foreground/70"><Lightbulb size={15} className="text-secondary" /> summary read</div>
          <span className="display-font text-xs text-primary-foreground/50">03.01</span>
        </div>
        <h2 className="mb-3 text-lg font-bold">종합 진단</h2>
        <p className="max-w-2xl text-xl font-medium leading-8 tracking-[-0.03em] text-white sm:text-2xl" data-testid="text-overall-diagnosis">{diagnosis.overall}</p>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 animate-rise-in-delay-2">
        <InsightSection title="잘하고 있는 점" items={diagnosis.strengths} icon={Check} tone="good" testId="section-strengths" />
        <InsightSection title="개선이 필요한 부분" items={diagnosis.improvements} icon={CircleAlert} tone="watch" testId="section-improvements" />
      </div>
      <div className="mt-4 animate-rise-in-delay-3">
        <InsightSection title="추천 액션" items={diagnosis.actions} icon={ArrowRight} tone="action" testId="section-actions" />
      </div>
      <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
         <button type="button" onClick={() => debugSetLocation(setLocation, '/input', 'diagnosis restart click')} data-testid="button-restart-analysis" className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-bold text-muted-foreground transition-colors hover:text-primary">
          <RotateCcw size={16} /> 다시 분석하기
        </button>
         <div className="flex flex-col gap-2 sm:flex-row">
           <Link href="/dashboard" data-testid="link-back-dashboard" className="inline-flex min-h-11 items-center gap-2 self-start rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground no-underline transition-colors hover:bg-muted">
             <ArrowLeft size={16} /> 성과 대시보드로
           </Link>
           <PrimaryButton onClick={() => debugSetLocation(setLocation, '/simulation', 'diagnosis simulation CTA click')} testId="button-diagnosis-simulation">
             예산 시뮬레이션 <Calculator size={17} />
           </PrimaryButton>
         </div>
      </div>
    </div>
  );
}

function Router({
  draft,
  setDraft,
  campaign,
  setCampaign,
  simulationBudget,
  setSimulationBudget,
}: {
  draft: CampaignDraft;
  setDraft: (next: CampaignDraft) => void;
  campaign: CampaignData | null;
  setCampaign: (next: CampaignData) => void;
  simulationBudget: string;
  setSimulationBudget: (next: string) => void;
}) {
  return (
    <Shell>
      <Switch>
        <Route path="/" component={HomePage} />
        <Route path="/input">
          <InputPage
            draft={draft}
            setDraft={setDraft}
            setCampaign={(next) => {
              setCampaign(next);
              setSimulationBudget(String(next.spend));
            }}
          />
        </Route>
        <Route path="/dashboard">
          <DashboardPage data={campaign} />
        </Route>
        <Route path="/diagnosis">
          <DiagnosisPage data={campaign} />
        </Route>
        <Route path="/simulation">
          <SimulationPage data={campaign} simulationBudget={simulationBudget} setSimulationBudget={setSimulationBudget} />
        </Route>
        <Route component={NotFound} />
      </Switch>
    </Shell>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  useEffect(() => { if (import.meta.env.DEV) installDebugDiagnostics(); }, []);
  useDebugLifecycle('App');
  const [initialState] = useState<PersistedCampaignState>(() => readPersistedCampaignState());
  const [draft, setDraft] = useState<CampaignDraft>(initialState.draft);
  const [campaign, setCampaign] = useState<CampaignData | null>(initialState.campaign);
  const [simulationBudget, setSimulationBudget] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(campaignStorageKey, JSON.stringify({ draft, campaign }));
    } catch {
      // Keep the current in-memory flow working if storage is unavailable.
    }
  }, [draft, campaign]);

  return (
    <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <RoutedErrorBoundary>
        <Router
          draft={draft}
          setDraft={setDraft}
          campaign={campaign}
          setCampaign={setCampaign}
          simulationBudget={simulationBudget}
          setSimulationBudget={setSimulationBudget}
        />
      </RoutedErrorBoundary>
    </WouterRouter>
  );
}

export default App;