import { SeoMetadata } from './components/seo-metadata';
import { calculateMetrics, calculateExtendedMetrics } from './lib/metrics';
import { CampaignWorkspace } from './components/campaign-workspace';
import { formatNumericInput } from './lib/numeric-safety';
import { type FormEvent, type ReactNode, useEffect, useMemo, useState } from 'react';
import { ErrorBoundary } from '@/components/error-boundary';
import NotFound from '@/pages/not-found';
import PrivacyPage from '@/pages/privacy';
import publication from '../config/publication.json';
import { analyzeGoal, buildExperimentIdea, decisionSummary, type MediaChannel, type ConversionEvent } from '@/lib/decision-engine';
import { MAX_CAMPAIGN_VALUE, MAX_SIMULATION_MULTIPLIER, MAX_INPUT_DIGITS, limitNumericDigits, numericInputError, simulationBudgetError, percentInputError, isValidNumericInput, isSafeCampaignNumber, formatSafeCount, formatSafeMoney, formatSafePercent, formatFullMoney, formatFullCount, type CampaignNumberKind } from '@/lib/numeric-safety';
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
  FlaskConical,
  ClipboardCopy,
  TrendingDown,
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

const fieldNumberKind = (field: keyof CampaignDraft): CampaignNumberKind => field === 'spend' || field === 'revenue' ? 'money' : 'count';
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

function isValidDraftValue(value: unknown, field: keyof CampaignDraft): value is string {
  return isValidNumericInput(value, fieldNumberKind(field), true);
}

function isCampaignDraft(value: unknown): value is CampaignDraft {
  if (!value || typeof value !== 'object') return false;
  const draft = value as Partial<Record<keyof CampaignDraft, unknown>>;
  return (Object.keys(fieldCopy) as (keyof CampaignDraft)[]).every((field) => isValidDraftValue(draft[field], field));
}

function isCampaignData(value: unknown): value is CampaignData {
  if (!value || typeof value !== 'object') return false;
  const data = value as Partial<Record<keyof CampaignData, unknown>>;
  return (Object.keys(fieldCopy) as (keyof CampaignData)[]).every(
    (field) => isSafeCampaignNumber(data[field], fieldNumberKind(field)),
  ) && data.clicks! <= data.impressions! && data.conversions! <= data.clicks!;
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
  return formatSafeCount(value);
}

function readGroupedInput(input: HTMLInputElement): string {
  const raw = input.value;
  const beforeCaret = raw.slice(0, input.selectionStart ?? raw.length).replace(/,/g, '').length;
  const value = limitNumericDigits(raw.replace(/,/g, ''));
  const formatted = formatNumericInput(value);
  let caret = 0, characters = 0;
  while (caret < formatted.length && characters < Math.min(beforeCaret, value.length)) {
    if (formatted[caret] !== ',') characters++;
    caret++;
  }
  // Format and restore within this input event. React receives the same display
  // value, so no deferred callback can overwrite a later selection or keystroke.
  if (input.value !== formatted) input.value = formatted;
  input.setSelectionRange(caret, caret);
  return value;
}

function formatWon(value: MetricValue) {
  return formatSafeMoney(value);
}

function formatPercent(value: MetricValue, digits: number) {
  return formatSafePercent(value, digits);
}

function formatSignedPercent(value: MetricValue, digits: number) {
  return formatSafePercent(value, digits, true);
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
    ['클릭당 수익(RPC)', metrics.rpc, '원'],
    ['1,000회 노출당 수익 (RPM)', metrics.rpm, '원'],
    ['CVR', metrics.cvr, '%'],
    ['CPA', metrics.cpa, '원'],
    ['객단가 (AOV)', metrics.aov, '원'],
    ['ROAS', metrics.roas, '%'],
    ['광고비 비중(ACOS)', metrics.acos, '%'],
    ['광고비 차감 후 매출', metrics.afterAdSpend, '원'],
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
    { path: '/simulation', label: '광고 예산 계산기', num: '04' },
    { path: '/campaigns', label: '캠페인 관리', num: '05' },
    { path: '/compare', label: '캠페인 비교', num: '06' },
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
          <Link href="/input" className="hidden items-center gap-2 rounded-lg border border-primary/20 px-3 py-2 text-xs font-bold text-primary no-underline transition-colors hover:bg-primary/5 sm:flex">
            <Calculator size={15} /> 계산기 열기 <ArrowRight size={14}/>
          </Link>
        </div>
        <nav aria-label="주요 메뉴" className="mx-auto grid max-w-7xl grid-cols-2 gap-1 border-t border-border/70 px-4 py-1.5 sm:grid-cols-3 lg:flex lg:flex-wrap lg:px-8">
          {steps.map((step) => (
            <Link key={step.path} href={step.path} data-testid={`link-nav-${step.path.slice(1)}`} aria-current={location === step.path ? 'page' : undefined}
              className={`flex min-h-11 min-w-0 items-center rounded-lg px-3 py-2 text-[12px] font-semibold no-underline transition-colors hover:bg-primary/5 lg:text-[13px] ${location === step.path ? 'bg-primary/10 text-primary' : 'text-muted-foreground'}`}>
              {step.num} {step.label}
            </Link>
          ))}
        </nav>
      </header>
      <main>{children}</main>
      <footer className="mx-auto mt-8 flex max-w-7xl flex-col gap-4 border-t border-border px-5 pb-9 pt-6 text-xs text-muted-foreground lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="min-w-0 space-y-2">
          <p className="display-font font-bold tracking-[-0.02em] text-foreground">AdLens <span className="font-medium text-muted-foreground">© Marketing performance toolkit</span></p>
          <p className="leading-6">입력 데이터는 현재 브라우저에 보관되며 서버로 전송하지 않습니다.</p>
        </div>
        <nav aria-label="서비스 안내 및 문의" className="flex min-w-0 flex-col items-end gap-x-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end lg:shrink-0">
          <Link href="/privacy" data-testid="footer-privacy-link" className="inline-flex min-h-11 items-center rounded-sm font-semibold text-muted-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">개인정보처리방침</Link>
          {publication.contactEmail && <span className="inline-flex min-h-11 max-w-full items-center gap-1.5"><span>문의</span><a href={'mailto:' + publication.contactEmail} data-testid="footer-contact-link" className="min-w-0 break-all rounded-sm py-3 text-muted-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">{publication.contactEmail}</a></span>}
        </nav>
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
          <p className="mt-5 max-w-lg text-sm leading-7 text-muted-foreground sm:text-base">광고비부터 매출까지 5가지 데이터로 광고 성과를 계산하세요. 목표 ROAS를 정하면 필요한 개선 폭과 검증할 A/B 테스트까지 한 번에 연결해 줍니다.</p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <PrimaryButton onClick={() => debugSetLocation(setLocation, '/input', 'home CTA click')} testId="button-start-analysis">무료로 성과 계산하기 <ArrowRight size={17}/></PrimaryButton>
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck size={15} className="text-accent"/> 회원가입 없이 · 브라우저 내 계산</span>
          </div>
          <div className="mt-8 flex flex-wrap gap-3 text-[11px] font-semibold text-muted-foreground">
            {['실시간 KPI 계산', '목표 ROAS 역산', 'A/B 테스트 · 광고 예산 계산기'].map(item => <span key={item} className="flex items-center gap-1.5"><Check size={14} className="text-primary"/>{item}</span>)}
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
          <div className="flex items-center justify-between border-t border-border bg-muted/40 px-6 py-3 text-[11px] text-muted-foreground"><span>광고 성과 계산부터 개선 방향까지</span><span className="flex items-center gap-1 font-bold text-primary">AdLens Analysis <ArrowRight size={13}/></span></div>
        </div>
      </section>
      <section className="mt-14 grid gap-4 border-t border-border pt-9 sm:grid-cols-3 lg:mt-20">
        {[
          { icon: Calculator, n: '01', title: '실시간 계산', body: '광고 데이터 5개만 입력하면 핵심 지표와 세부 계산값을 확인합니다.' },
          { icon: Gauge, n: '02', title: '목표 기반 의사결정', body: '목표 ROAS 달성에 필요한 전환수·전환율·CPC를 역산합니다.' },
          { icon: Compass, n: '03', title: 'A/B 테스트 · 광고 예산 계산기', body: '가설과 성공 기준을 정한 뒤 예산을 변경했을 때의 예상 성과를 확인합니다.' },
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
  const isPreviewReady = fields.every(field => draft[field].trim() !== '' && isValidDraftValue(draft[field], field))
    && Number(draft.clicks) <= Number(draft.impressions)
    && Number(draft.conversions) <= Number(draft.clicks);
  const preview = isPreviewReady ? calculateExtendedMetrics(parseDraft(draft)) : null;
  const updateField = (field: keyof CampaignDraft, input: HTMLInputElement) => {
    // Keep an invalid value visible for correction rather than silently
    // accepting, rounding, or converting it to scientific notation.
    const value = readGroupedInput(input);
    setDraft({ ...draft, [field]: value });
    const inputError = numericInputError(value, fieldNumberKind(field));
    setErrors(current => {
      const next = { ...current };
      if (inputError) next[field] = inputError;
      else delete next[field];
      if (field === 'impressions' || field === 'clicks') {
        if (field !== 'impressions') delete next.impressions;
        if (field !== 'clicks') delete next.clicks;
      }
      return next;
    });
  };
  const validate = () => {
    const next: Partial<Record<keyof CampaignDraft, string>> = {};
    fields.forEach(field => {
      if (draft[field].trim() === '') next[field] = '필수 입력 항목입니다.';
      else { const error = numericInputError(draft[field], fieldNumberKind(field)); if (error) next[field] = error; }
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
                    <input type="text" autoComplete="off" maxLength={MAX_INPUT_DIGITS + 3 + (field === 'spend' || field === 'revenue' ? 1 : 0)}
                      inputMode={field === 'spend' || field === 'revenue' ? 'decimal' : 'numeric'}
                      value={formatNumericInput(draft[field])} onChange={event => updateField(field, event.currentTarget)}
                      onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }}
                      aria-invalid={Boolean(error)} aria-describedby={error ? `error-${field}` : undefined}
                      data-testid={`input-${field === 'spend' ? 'ad-spend' : field}`}
                      className={`display-font h-12 w-full min-w-0 rounded-lg border bg-white px-3 pr-8 text-[16px] font-semibold tracking-tight outline-none transition-all placeholder:text-muted-foreground/35 focus:ring-2 focus:ring-primary/10 ${error ? 'border-destructive' : 'border-border focus:border-primary'}`} placeholder="0"/>
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-muted-foreground">{copy.unit}</span>
                  </span>
                  <span className="mt-2 block min-h-4 text-[10px] leading-4 text-muted-foreground">{copy.hint} · 최대 {formatFullCount(MAX_CAMPAIGN_VALUE)}</span>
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
          {quickMetrics.map(({ label, code, value }) => <div key={code} data-testid={`preview-${code.toLowerCase()}`} className={`rounded-xl border bg-white p-4 shadow-sm sm:p-5 ${code === 'ROAS' ? 'border-primary/35 bg-[#f0f6ff]' : 'border-border'}`}><div className="flex items-center justify-between"><p className="text-xs text-muted-foreground">{label}</p><span className="display-font text-[10px] font-bold text-primary">{code}</span></div><p title={value} className={`display-font mt-5 min-w-0 break-all text-[clamp(1.15rem,2.6vw,1.75rem)] font-bold tracking-[-0.045em] ${code === 'ROAS' ? 'text-primary' : 'text-foreground'}`}>{value}</p></div>)}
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
      <div className="flex items-start justify-between gap-2"><div><span className="text-[13px] font-bold text-foreground">{metric.title}</span>{metric.code && <span className="display-font ml-1.5 text-[11px] font-bold text-primary">{metric.code}</span>}</div><span title={metric.description} aria-label={metric.description} className="rounded-full bg-muted p-1 text-muted-foreground"><CircleHelp size={13}/></span></div>
      <div title={metric.value} className={`display-font mt-5 min-w-0 break-all text-[clamp(1.4rem,2.3vw,1.94rem)] font-bold leading-tight tracking-[-0.06em] ${featured ? 'text-primary' : 'text-foreground'}`}>{metric.value}</div>
      <div className="mt-5 border-t border-border pt-3"><p className="text-[10px] font-bold text-muted-foreground">계산 공식</p><p className="mt-1.5 break-keep text-[11px] leading-5 text-foreground">{metric.formula}</p></div>
      <p className="mt-2 text-[11px] leading-5 text-muted-foreground">{metric.description}</p>
    </article>
  );
}

function MetricGroup({ title, english, subtitle, icon: Icon, metrics }: { title: string; english: string; subtitle: string; icon: typeof Gauge; metrics: MetricDisplay[] }) {
  return (
    <section className="mt-9" aria-label={title}>
      <div className="mb-4 flex items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon size={19}/></span><div><h2 className="text-[17px] font-extrabold tracking-tight">{title} <span className="display-font ml-1 text-[11px] font-semibold tracking-normal text-muted-foreground">{english}</span></h2><p className="mt-1 text-xs text-muted-foreground">{subtitle}</p></div></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{metrics.map(metric => <DetailedMetricCard key={metric.testId} metric={metric} featured={['CTR','CVR','ROAS'].includes(metric.code)}/>)}</div>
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
    { code:'', title:'클릭당 수익(RPC)', value:formatWon(metrics.rpc), formula:'매출 ÷ 클릭수', description:'클릭 1회당 귀속된 평균 매출액입니다. 순이익은 아닙니다.', testId:'metric-rpc' },
    { code:'', title:'1,000회 노출당 수익 (RPM)', value:formatWon(metrics.rpm), formula:'(매출 ÷ 노출수) × 1,000', description:'노출 1,000회당 귀속된 평균 매출을 환산한 값입니다.', testId:'metric-rpm' },
  ];
  const conversion: MetricDisplay[] = [
    { code:'CVR', title:'전환율', value:formatPercent(metrics.cvr,2), formula:'(전환수 ÷ 클릭수) × 100', description:'클릭 중 설정한 목표 행동이 완료된 비율입니다.', testId:'metric-cvr' },
    { code:'CPA', title:'전환당 비용', value:formatWon(metrics.cpa), formula:'광고비 ÷ 전환수', description:'전환 1건을 얻는 데 사용한 평균 광고비입니다.', testId:'metric-cpa' },
    { code:'', title:'객단가 (AOV)', value:formatWon(metrics.aov), formula:'매출 ÷ 전환수', description:'전환 1건당 평균 귀속 매출입니다. 구매 전환인 경우 객단가로 활용할 수 있습니다.', testId:'metric-aov' },
  ];
  const financial: MetricDisplay[] = [
    { code:'ROAS', title:'광고 수익률', value:formatPercent(metrics.roas,0), formula:'(매출 ÷ 광고비) × 100', description:'광고비 대비 매출 비율을 나타낸 값입니다.', testId:'metric-roas' },
    { code:'', title:'광고비 비중(ACOS)', value:formatPercent(metrics.acos,2), formula:'(광고비 ÷ 매출) × 100', description:'귀속 매출 중 광고비가 차지하는 비율입니다. 매출이 0이면 계산하지 않습니다.', testId:'metric-acos' },
    { code:'', title:'광고비 차감 후 매출', value:formatWon(metrics.afterAdSpend), formula:'매출 − 광고비', description:'상품 원가, 배송비, 인건비 등 기타 비용을 차감하기 전의 단순 차액입니다.', testId:'metric-ad-balance' },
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
          ].map(([label,value],i) => <div key={label} className={`px-5 py-5 ${i>0?'sm:border-l sm:border-border':''}`}><p className="text-[11px] text-muted-foreground">{label}</p><p title={value} className="display-font mt-2 min-w-0 break-all text-[clamp(1rem,1.9vw,1.3rem)] font-bold tracking-[-0.045em]">{value}</p></div>)}
        </div>
      </section>
      <div className="animate-rise-in-delay-2">
        <p className="mt-3 text-xs text-muted-foreground">큰 수치는 억·조 단위로 줄여 표시합니다. CSV 다운로드에는 원본 계산값이 저장됩니다.</p>
        <MetricGroup title="효율성 지표" english="Efficiency" subtitle="광고의 도달·클릭 및 비용 구조를 살펴봅니다." icon={Gauge} metrics={efficiency}/>
        <MetricGroup title="전환 지표" english="Conversion" subtitle="클릭 이후의 목표 행동과 획득 비용을 확인합니다." icon={Target} metrics={conversion}/>
        <MetricGroup title="재무 지표" english="Financial" subtitle="광고비와 귀속 매출의 관계를 확인합니다. 순이익을 의미하지 않습니다." icon={Coins} metrics={financial}/>
      </div>
      <div className="mt-9 grid gap-4 lg:grid-cols-[1.15fr_.85fr] animate-rise-in-delay-3"><Funnel data={data}/><SummaryCard data={data}/></div>
      <section className="mt-4 overflow-hidden rounded-xl border border-border bg-white p-5 sm:p-7" data-testid="card-revenue-breakdown">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-base font-bold">매출 · 광고비 구조</h2><p className="mt-1 text-xs text-muted-foreground">광고비와 매출의 단순 관계를 시각화했습니다.</p></div><ChartNoAxesCombined size={19} className="text-primary"/></div>
        {data.revenue > 0 ? <div className="flex h-5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{width:`${Math.min(data.spend/data.revenue*100,100)}%`}}/><div className="h-full flex-1 bg-accent/50"/></div> : <div className="h-5 rounded-full bg-muted"/>}
        <div className="mt-4 flex flex-wrap justify-between gap-3 text-xs"><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-primary"/> 광고비 {formatWon(data.spend)}</span><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-accent/50"/> 광고비 차감 후 매출 {formatWon(metrics.afterAdSpend)}</span></div>
        <p className="mt-3 text-[11px] leading-5 text-muted-foreground"><Info size={13} className="mr-1 inline"/>광고비가 매출을 초과하는 경우 파란색 막대가 100%가 됩니다. 기타 비용은 미반영이며, 잔여액은 순이익이 아닙니다.</p>
      </section>
      <div className="mt-5 flex flex-col items-start justify-between gap-4 rounded-xl border border-primary/15 bg-[#f0f6ff] p-5 sm:flex-row sm:items-center sm:p-6">
        <div><p className="text-sm font-bold">다음 분석 단계도 확인해 보세요.</p><p className="mt-1 text-xs text-muted-foreground">목표를 입력해 개선 경로를 계산하고, 실험 가설과 예산 시나리오를 함께 정하세요.</p></div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row"><PrimaryButton onClick={() => debugSetLocation(setLocation, '/diagnosis', 'dashboard diagnosis CTA click')} testId="button-view-diagnosis">목표 기반 진단 <ChevronRight size={16}/></PrimaryButton><PrimaryButton onClick={() => debugSetLocation(setLocation, '/simulation', 'dashboard simulation CTA click')} testId="button-view-simulation" variant="quiet">광고 예산 계산기 <Calculator size={16}/></PrimaryButton></div>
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
    return <EmptyAnalysis onStart={() => debugSetLocation(setLocation, '/input', 'empty simulation CTA click')} title="먼저 캠페인 데이터를 입력하세요." body="광고 예산 계산기는 입력한 캠페인의 실제 효율을 기준으로 계산합니다." />;
  }

  const budget = Number(simulationBudget);
  const budgetError = simulationBudgetError(simulationBudget, data.spend);
  const hasBudget = simulationBudget.trim() !== '' && budgetError === null;
  const canEstimate = hasBudget && data.spend > 0;
  const multiplier = canEstimate ? budget / data.spend : null;
  const budgetChangePercent = canEstimate ? ((budget - data.spend) / data.spend) * 100 : null;
  const estimates = {
    clicks: multiplier === null ? null : data.clicks * multiplier,
    conversions: multiplier === null ? null : data.conversions * multiplier,
    revenue: multiplier === null ? null : data.revenue * multiplier,
  };

  const results = [
    { label: '예상 클릭', value: estimates.clicks === null ? '—' : formatNumber(estimates.clicks), note: '', testId: 'simulation-clicks' },
    { label: '예상 전환', value: estimates.conversions === null ? '—' : formatNumber(estimates.conversions), note: '', testId: 'simulation-conversions' },
    { label: '예상 매출', value: estimates.revenue === null ? '—' : formatWon(estimates.revenue), note: '', testId: 'simulation-revenue' },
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
            <h2 className="text-base font-bold">광고 예산 계산기</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">현재 광고비 {formatWon(data.spend)}를 기준으로 계산합니다.</p>
          </div>
          <Calculator size={18} className="text-primary" />
        </div>
        <label className="relative block">
          <span className="sr-only">광고 예산 계산기</span>
          <input
            type="text"
            autoComplete="off"
            maxLength={MAX_INPUT_DIGITS + 4}
            inputMode="decimal"
            value={formatNumericInput(simulationBudget)}
            onChange={(event) => setSimulationBudget(readGroupedInput(event.currentTarget))}
            data-testid="input-simulation-budget"
            aria-invalid={Boolean(budgetError)}
            aria-describedby={budgetError ? 'error-simulation-budget' : undefined}
            className="display-font h-14 w-full min-w-0 rounded-xl border border-input bg-background px-4 pr-14 text-xl font-semibold tracking-[-0.04em] outline-none transition-colors placeholder:text-muted-foreground/35 focus:border-primary focus:ring-2 focus:ring-primary/15"
            placeholder="예: 1,000,000"
          />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">원</span>
        </label>
        <p className="mt-3 text-xs font-semibold text-primary" data-testid="simulation-budget-change">
          현재 예산 대비 {canEstimate ? formatSignedPercent(budgetChangePercent, 0) : '—'}
        </p>
        {budgetError && (
          <p id="error-simulation-budget" role="alert" className="mt-2 flex items-start gap-1 text-xs font-medium text-destructive" data-testid="error-simulation-budget">
            <CircleAlert size={13} className="mt-0.5 shrink-0" /> {budgetError}
          </p>
        )}
        <p className="mt-2 text-[11px] leading-5 text-muted-foreground">입력 한도: {formatFullMoney(MAX_CAMPAIGN_VALUE)} · 현재 광고비의 {MAX_SIMULATION_MULTIPLIER}배 이내</p>
        {hasBudget && data.spend === 0 && (
          <p className="mt-3 text-xs leading-5 text-muted-foreground" data-testid="status-simulation-unavailable">
            현재 광고비가 0원이어서 예산 대비 효율을 계산할 수 없습니다. 광고비가 기록된 캠페인으로 다시 분석하세요.
          </p>
        )}
      </section>

      <section className="mt-4 grid gap-3 sm:grid-cols-3 animate-rise-in-delay-2" aria-label="광고 예산 계산기 결과">
        {results.map((result, index) => (
          <div key={result.testId} className={`rounded-2xl border p-5 card-shadow ${index === 2 ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card'}`} data-testid={result.testId}>
            <div className={`mb-6 flex items-center justify-between text-xs font-bold ${index === 2 ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
              <span>{result.label}</span>
              <span className={`h-1.5 w-1.5 rounded-full ${index === 2 ? 'bg-secondary' : 'bg-accent'}`} />
            </div>
            <div className={`display-font min-w-0 break-all text-[clamp(1.12rem,2.4vw,1.5rem)] font-bold tracking-[-0.05em] ${index === 2 ? 'text-secondary' : 'text-foreground'}`}>{canEstimate ? result.value : '—'}</div>
            {result.note && <div className={`mt-2 text-[11px] ${index === 2 ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>{result.note}</div>}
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

type DecisionLever = 'conversion' | 'cpc';
type StoredDecisionSettings = {
  fingerprint: string;
  targetRoas: string;
  marginPercent: string;
  lever: DecisionLever;
  channel: MediaChannel;
  conversionEvent: ConversionEvent;
};

const decisionStorageKey = 'adlens_decision_settings_v2';

const channelLabels: Record<MediaChannel, string> = {
  google: 'Google', naver: '네이버', meta: 'Meta', tiktok: 'TikTok', kakao: '카카오',
  search: '검색광고', display: '디스플레이 광고', other: '매체 미지정',
};

// Legacy selections used category names, not specific platforms. Ask the user to re-select
// a specific platform rather than guessing which platform their old selection meant.
function normalizeMediaChannel(saved: unknown): MediaChannel {
  return saved === 'google' || saved === 'naver' || saved === 'meta' || saved === 'tiktok' || saved === 'kakao'
    ? saved : 'google';
}

function campaignFingerprint(data: CampaignData): string {
  return [data.spend, data.impressions, data.clicks, data.conversions, data.revenue].join('|');
}

function readDecisionSettings(data: CampaignData | null): StoredDecisionSettings {
  const fingerprint = data ? campaignFingerprint(data) : '';
  const currentRoas = data && data.spend > 0 ? data.revenue / data.spend * 100 : 0;
  // This is a user-editable starting *example*, never an industry benchmark.
  const suggestedRoas = currentRoas > 0 ? Math.min(100000, Math.max(10, Math.ceil(currentRoas * 1.2 / 10) * 10)) : 200;
  const defaults: StoredDecisionSettings = { fingerprint, targetRoas: String(suggestedRoas), marginPercent: '', lever: 'conversion', channel: 'google', conversionEvent: 'purchase' };
  if (typeof window === 'undefined') return defaults;
  try {
    const stored = JSON.parse(window.localStorage.getItem(decisionStorageKey) ?? 'null') as StoredDecisionSettings | null;
    if (!stored || stored.fingerprint !== fingerprint) return defaults;
    return {
      fingerprint,
      targetRoas: typeof stored.targetRoas === 'string' ? stored.targetRoas : defaults.targetRoas,
      marginPercent: typeof stored.marginPercent === 'string' ? stored.marginPercent : '',
      lever: stored.lever === 'cpc' ? 'cpc' : 'conversion',
      channel: normalizeMediaChannel(stored.channel),
      conversionEvent: stored.conversionEvent === 'lead' || stored.conversionEvent === 'other' ? stored.conversionEvent : 'purchase',
    };
  } catch {
    return defaults;
  }
}

function DiagnosisPage({ data }: { data: CampaignData | null }) {
  const [, setLocation] = useLocation();
  useDebugLifecycle('DiagnosisPage');
  const [settings, setSettings] = useState<StoredDecisionSettings>(() => readDecisionSettings(data));
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    try { window.localStorage.setItem(decisionStorageKey, JSON.stringify(settings)); } catch { /* storage optional */ }
  }, [settings]);

  if (!data) return <EmptyAnalysis onStart={() => debugSetLocation(setLocation, '/input', 'empty diagnosis CTA click')} title="진단할 캠페인이 없습니다." body="캠페인 데이터를 입력하면 목표 ROAS에 필요한 개선 폭을 역산할 수 있습니다." />;

  const current = calculateExtendedMetrics(data);
  const goalRaw = Number(settings.targetRoas);
  const goalError = percentInputError(settings.targetRoas, 0.01, 100000);
  const validGoal = goalError === null;
  const marginRaw = Number(settings.marginPercent);
  const marginError = percentInputError(settings.marginPercent, 0, 100, true);
  const validMargin = marginError === null;
  const margin = settings.marginPercent.trim() !== '' && validMargin ? marginRaw : null;
  const analysis = analyzeGoal(data, validGoal ? goalRaw : Number.NaN, margin);
  const goalMet = analysis.status === 'met';
  const canPlan = analysis.status !== 'unavailable';
  const currentCvr = current.cvr;

  const conversionText = analysis.conversion.available && analysis.conversion.conversions !== null && analysis.conversion.feasible
    ? `${formatNumber(data.conversions)} → ${formatNumber(goalMet ? data.conversions : analysis.conversion.conversions)}건`
    : '계산 불가';
  const cpcText = analysis.cpc.available && analysis.cpc.value !== null
    ? `${formatWon(current.cpc)} → ${formatWon(goalMet ? current.cpc : analysis.cpc.value)}` : '계산 불가';

  const isConversion = settings.lever === 'conversion';
  const picked = isConversion ? analysis.conversion : analysis.cpc;
  const pickedAvailable = picked.available && picked.feasible;
  const suggestion = buildExperimentIdea(settings.channel, settings.conversionEvent, settings.lever);
  const experiment = {
    ...suggestion,
    primary: isConversion
      ? `CVR ${formatPercent(currentCvr, 2)} → ${formatPercent(goalMet ? currentCvr : analysis.conversion.value, 2)}`
      : `CPC ${formatWon(current.cpc)} → ${formatWon(goalMet ? current.cpc : analysis.cpc.value)}`,
    guard: isConversion
      ? `CPC ${formatWon(current.cpc)}와 유입 유형도 함께 확인`
      : `CVR ${formatPercent(currentCvr, 2)} 및 전환 품질도 함께 확인`,
  };

  const report = [
    'AdLens | 목표 기반 캠페인 A/B 테스트',
    `광고비: ${formatWon(data.spend)} / 매출: ${formatWon(data.revenue)}`,
    `현재 ROAS: ${formatPercent(current.roas, 0)} / 목표 ROAS: ${validGoal ? formatPercent(goalRaw, 0) : '미입력'}`,
    `필요 매출: ${formatWon(analysis.revenueRequired)} / 추가 필요 매출: ${formatWon(analysis.extraRevenue)}`,
    `전환율 경로: ${conversionText} / 목표 CVR: ${formatPercent(analysis.conversion.value, 2)}`,
    `클릭 비용 경로: ${cpcText}`,
    `매체: ${channelLabels[settings.channel]} / 전환: ${settings.conversionEvent}`,
    `선택 실험: ${experiment.name}`,
    `가설: ${experiment.hypothesis}`,
    `대조군 A: ${experiment.a}`,
    `실험군 B: ${experiment.b}`,
    `성공 확인 지표: ${experiment.primary}`,
    `보조 확인 지표: ${experiment.guard}`,
    '측정 조건: 같은 기간·전환 정의·광고비 집계 기준을 유지하고, 결과는 충분한 표본으로 확인',
    '참고: 목표 역산과 실험 아이디어는 결과 예측이나 실제 원인 확인이 아닙니다.',
  ].join('\n');

  const copyReport = async () => {
    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
    } catch {
      // Fallback for browsers with restrictive clipboard permissions.
      const field = document.createElement('textarea');
      field.value = report;
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.appendChild(field);
      field.select();
      const success = document.execCommand('copy');
      field.remove();
      setCopied(success);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-5 pb-10 pt-10 lg:px-8 lg:pb-20 lg:pt-14">
      <div className="mb-7 animate-rise-in">
        <SectionKicker number="03 / ACTION LAB">goal-to-action</SectionKicker>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-[clamp(1.9rem,4vw,3rem)] font-extrabold tracking-[-0.065em]">숫자 다음은, <span className="text-primary">실험입니다.</span></h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">목표를 정하면 필요한 개선 폭을 역산하고, 무엇을 검증할지 한 장의 실험 노트로 정리합니다.</p>
          </div>
          <span className="self-start rounded-full border border-primary/15 bg-primary/5 px-3 py-1.5 text-[11px] font-bold text-primary">목표 기반 진단 · 규칙 기반 분석</span>
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-7 animate-rise-in-delay-1" data-testid="section-goal-setting">
        <div className="mb-5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2"><Target size={18} className="text-primary"/><h2 className="text-base font-bold">01. 목표를 직접 정하세요</h2></div>
          <span className="text-[11px] text-muted-foreground">업종 평균을 임의로 적용하지 않아요</span>
        </div>
        <div className="grid gap-5 md:grid-cols-[1fr_1fr]">
          <div>
            <label htmlFor="target-roas" className="mb-2 block text-xs font-bold text-muted-foreground">목표 ROAS (%)</label>
            <div className="relative">
              <input id="target-roas" type="text" maxLength={MAX_INPUT_DIGITS + 4} inputMode="decimal" data-testid="input-target-roas"
                value={formatNumericInput(settings.targetRoas)} onChange={(event) => { const value = readGroupedInput(event.currentTarget); setSettings(prev => ({...prev, targetRoas: value})); }}
                className="display-font h-12 w-full rounded-xl border border-input bg-background px-4 pr-12 text-xl font-bold outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
              <span className="pointer-events-none absolute right-4 top-3 text-sm text-muted-foreground">%</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {[10,20,30].map(gain => {
                const baseline = current.roas;
                const proposed = baseline !== null && baseline > 0 ? Math.min(100000, Math.ceil(baseline * (1 + gain/100) / 10) * 10) : null;
                return <button type="button" key={gain} disabled={proposed===null} onClick={() => setSettings(prev => ({...prev, targetRoas: String(proposed)}))}
                  className="rounded-lg border border-border bg-white px-3 py-1.5 text-[11px] font-bold text-muted-foreground hover:border-primary/30 hover:text-primary disabled:opacity-40">현재 대비 +{gain}%</button>;
              })}
            </div>
            {goalError && <p className="mt-2 text-xs font-semibold text-destructive" role="alert">{goalError}</p>}
            <p className="mt-2 text-[11px] text-muted-foreground">처음 제시된 목표는 현재 ROAS의 약 1.2배인 예시값이며 언제든 바꿀 수 있어요.</p>
          </div>
          <div className="rounded-xl bg-[#f4f8ff] p-4">
            <div className="mb-3 text-xs font-bold text-muted-foreground">현재 기준선 (입력 데이터)</div>
            <div className="display-font text-[34px] font-bold tracking-tight text-primary" data-testid="text-current-roas">{formatPercent(current.roas, 0)}</div>
            <div className="mt-2 grid grid-cols-2 gap-3 border-t border-primary/10 pt-3 text-xs">
              <div><p className="text-muted-foreground">현재 CVR</p><p className="mt-1 font-bold">{formatPercent(current.cvr, 2)}</p></div>
              <div><p className="text-muted-foreground">현재 CPC</p><p className="mt-1 font-bold">{formatWon(current.cpc)}</p></div>
            </div>
          </div>
        </div>
        <div className="mt-5 grid gap-4 border-t border-border pt-5 sm:grid-cols-2" data-testid="section-campaign-context">
          <div>
            <label htmlFor="campaign-channel" className="mb-2 block text-xs font-bold text-muted-foreground">광고 매체</label>
            <select id="campaign-channel" data-testid="select-campaign-channel" value={settings.channel} onChange={(event) => setSettings(prev => ({...prev, channel: event.target.value as MediaChannel}))}
              className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium outline-none focus:border-primary">
              <option value="google">Google</option><option value="naver">네이버</option><option value="meta">Meta</option><option value="tiktok">TikTok</option><option value="kakao">카카오</option>
            </select>
          </div>
          <div>
            <label htmlFor="campaign-conversion" className="mb-2 block text-xs font-bold text-muted-foreground">전환 유형 (선택)</label>
            <select id="campaign-conversion" data-testid="select-conversion-event" value={settings.conversionEvent} onChange={(event) => setSettings(prev => ({...prev, conversionEvent: event.target.value as ConversionEvent}))}
              className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium outline-none focus:border-primary">
              <option value="purchase">구매</option><option value="lead">문의·상담 신청</option><option value="other">기타 전환</option>
            </select>
          </div>
        </div>
      </section>

      <section className={`mt-4 overflow-hidden rounded-2xl p-5 text-white sm:p-7 animate-rise-in-delay-1 ${goalMet ? 'bg-[#14685f]' : 'bg-primary'}`} data-testid="section-overall-diagnosis">
        <div className="mb-4 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-white/70"><Compass size={15}/> decision summary</div>
        <p className="text-sm font-semibold text-white/80">{analysis.status === 'gap' ? '현재 목표까지 남은 거리' : analysis.status === 'met' ? '목표 달성 상태' : '비교에 필요한 데이터 확인'}</p>
        <h2 className="mt-2 max-w-3xl break-words text-[clamp(1.25rem,2.6vw,1.9rem)] font-bold leading-relaxed tracking-tight" data-testid="text-overall-diagnosis">{analysis.status === 'gap' ? <>목표 {formatPercent(goalRaw, 0)}까지 <span className="text-[#d5f8ff]">매출 {formatWon(analysis.extraRevenue)}</span>이 더 필요해요.</> : decisionSummary(analysis)}</h2>
        <div className="mt-5 grid gap-3 border-t border-white/20 pt-4 text-sm sm:grid-cols-3">
          <div><p className="text-xs text-white/65">현재 매출</p><p title={formatFullMoney(data.revenue)} className="display-font mt-1 break-all font-bold">{formatWon(data.revenue)}</p></div>
          <div><p className="text-xs text-white/65">목표에 필요한 매출</p><p className="display-font mt-1 break-all font-bold" data-testid="value-required-revenue">{formatWon(analysis.revenueRequired)}</p></div>
          <div><p className="text-xs text-white/65">추가 필요 매출</p><p className="display-font mt-1 break-all font-bold" data-testid="value-extra-revenue">{formatWon(analysis.extraRevenue)}</p></div>
        </div>
      </section>

      <section className="mt-8 animate-rise-in-delay-2" data-testid="section-improvements">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Layers3 size={19} className="text-primary"/> 02. 1차 A/B 테스트</h2>
          <span className="text-xs text-muted-foreground">한 번에 한 지표만 바꾼 가정</span>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <button type="button" onClick={() => setSettings(prev => ({...prev, lever:'conversion'}))}
            className={`group rounded-2xl border bg-white p-5 text-left transition-shadow hover:shadow-md ${isConversion?'border-primary ring-2 ring-primary/10':'border-border'}`}
            aria-pressed={isConversion} data-testid="button-path-conversion">
            <div className="flex items-center justify-between"><span className="flex items-center gap-2 text-sm font-bold"><TrendingUp size={17} className="text-primary"/> 경로 A · 전환율 개선</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${isConversion?'bg-primary text-white':'bg-muted text-muted-foreground'}`}>{isConversion?'실험 선택됨':'선택하기'}</span></div>
            <div className="mt-5 display-font text-[clamp(1.35rem,2.8vw,1.75rem)] font-bold tracking-tight" data-testid="value-target-cvr">{formatPercent(current.cvr, 2)} <span className="text-sm text-muted-foreground">→</span> {analysis.conversion.feasible?formatPercent(goalMet ? current.cvr : analysis.conversion.value,2):'—'}</div>
            <p className="mt-2 text-xs font-semibold text-primary">필요 전환수: {conversionText}</p>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">{goalMet?'현재 목표는 충족했어요. CVR을 유지할 수 있는지 검증해 보세요.':analysis.conversion.reason}</p>
          </button>
          <button type="button" onClick={() => setSettings(prev => ({...prev, lever:'cpc'}))}
            className={`group rounded-2xl border bg-white p-5 text-left transition-shadow hover:shadow-md ${!isConversion?'border-primary ring-2 ring-primary/10':'border-border'}`}
            aria-pressed={!isConversion} data-testid="button-path-cpc">
            <div className="flex items-center justify-between"><span className="flex items-center gap-2 text-sm font-bold"><TrendingDown size={17} className="text-primary"/> 경로 B · 클릭 비용 개선</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${!isConversion?'bg-primary text-white':'bg-muted text-muted-foreground'}`}>{!isConversion?'실험 선택됨':'선택하기'}</span></div>
            <div className="mt-5 display-font text-[clamp(1.35rem,2.8vw,1.75rem)] font-bold tracking-tight" data-testid="value-target-cpc">{cpcText}</div>
            <p className="mt-2 text-xs font-semibold text-primary">{analysis.cpc.change !== null && !goalMet?`CPC ${formatSignedPercent(analysis.cpc.change,1)} 변화 필요`:'동일 전환 품질 유지 여부 확인'}</p>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">{goalMet?'현재 목표는 충족했어요. CPC 상승 없이 유지할 수 있는지 검증해 보세요.':analysis.cpc.reason}</p>
          </button>
        </div>
        <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-5 text-muted-foreground"><Info size={13} className="mt-0.5 shrink-0"/>두 경로는 서로 다른 단일 변수 가정이에요. 실제 CPC·CVR·객단가는 함께 움직일 수 있고, 목표 수치는 보장되지 않아요.</p>
      </section>

      <section className="mt-8 rounded-2xl border border-border bg-white p-5 sm:p-7 animate-rise-in-delay-3" data-testid="section-actions">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div><div className="flex items-center gap-2"><FlaskConical size={19} className="text-primary"/><h2 className="text-lg font-bold">03. 2차 A/B 테스트</h2></div><p className="mt-2 text-xs text-muted-foreground">위에서 선택한 개선 경로에 따라 한 가지 실험안을 만듭니다.</p></div>
          <button type="button" onClick={copyReport} data-testid="button-copy-decision-report" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-white px-3.5 text-xs font-bold text-primary hover:bg-primary/5"><ClipboardCopy size={15}/>{copied?'복사 완료':'복사'}</button>
        </div>
        <div className="rounded-xl border border-primary/15 bg-[#f5f8ff] p-4 sm:p-5">
          <p className="mb-1 text-[10px] font-bold tracking-[0.12em] text-primary">HYPOTHESIS · 검증할 가설</p>
          <h3 className="text-base font-bold">{experiment.name}</h3>
          <p className="mt-2 text-sm leading-6 text-foreground/85">{experiment.hypothesis}</p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border p-4"><p className="text-xs font-bold text-muted-foreground">A · 대조군</p><p className="mt-2 text-sm leading-6">{experiment.a}</p></div>
          <div className="rounded-xl border border-border p-4"><p className="text-xs font-bold text-muted-foreground">B · 실험군</p><p className="mt-2 text-sm leading-6">{experiment.b}</p></div>
        </div>
        <div className="mt-4 grid gap-3 rounded-xl bg-muted/50 p-4 sm:grid-cols-2">
          <div><p className="text-xs font-bold text-muted-foreground">확인할 주요 지표</p><p className="mt-1 text-sm font-bold text-foreground">{goalMet?'현재 수치 유지 · 재현성 확인':pickedAvailable && canPlan ? experiment.primary : '추가 측정 후 목표 설정'}</p></div>
          <div><p className="text-xs font-bold text-muted-foreground">함께 확인할 지표</p><p className="mt-1 text-sm font-medium text-foreground">{experiment.guard}</p></div>
        </div>
        <p className="mt-3 text-[11px] leading-5 text-muted-foreground">확인된 사실은 캠페인 집계 지표뿐입니다. {experiment.evidence} A/B 결과는 동일 기간·유사 조건에서 충분한 표본을 모은 뒤 판단하세요.</p>
      </section>

      <details className="mt-4 rounded-2xl border border-border bg-white p-5 sm:p-6" data-testid="section-margin-check">
        <summary className="cursor-pointer text-sm font-bold">선택 분석 · 마진율로 광고 손익분기점 확인 <span className="ml-2 text-xs font-normal text-muted-foreground">(원하면 펼치기)</span></summary>
        <div className="mt-4 grid gap-4 md:grid-cols-[1fr_1.3fr]">
          <div><label htmlFor="margin-percent" className="mb-2 block text-xs font-bold text-muted-foreground">광고비를 제외한 매출 기여마진율 (%)</label>
            <input id="margin-percent" type="text" maxLength={MAX_INPUT_DIGITS + 1} inputMode="decimal" data-testid="input-margin-percent"
              value={settings.marginPercent} onChange={(event) => setSettings(prev => ({...prev, marginPercent:limitNumericDigits(event.target.value)}))}
              placeholder="예: 30" className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-primary" />
            {marginError && <p role="alert" className="mt-2 text-xs text-destructive">{marginError}</p>}
            <p className="mt-2 text-[11px] leading-5 text-muted-foreground">상품 원가·변동비 등을 빼고 광고비를 차감하기 전의 비율을 입력해요.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-muted/60 p-3"><p className="text-[11px] text-muted-foreground">손익분기 ROAS</p><p className="display-font mt-1 text-xl font-bold" data-testid="value-break-even-roas">{formatPercent(analysis.breakEvenRoas,0)}</p></div>
            <div className="rounded-lg bg-muted/60 p-3"><p className="text-[11px] text-muted-foreground">광고비 차감 기여액</p><p className="display-font mt-1 text-xl font-bold" data-testid="value-contribution">{formatWon(analysis.contributionAfterAds)}</p></div>
          </div>
        </div>
        <p className="mt-3 text-[11px] leading-5 text-muted-foreground">이 금액은 입력한 마진과 광고비만 반영한 기여액이며 고정비·세금은 제외돼요.</p>
      </details>

      <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <button type="button" onClick={() => debugSetLocation(setLocation, '/input', 'diagnosis restart click')} data-testid="button-restart-analysis" className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-bold text-muted-foreground transition-colors hover:text-primary"><RotateCcw size={16}/> 데이터 수정</button>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Link href="/dashboard" data-testid="link-back-dashboard" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground no-underline hover:bg-muted"><ArrowLeft size={16}/> 성과 대시보드</Link>
          <PrimaryButton onClick={() => debugSetLocation(setLocation, '/simulation', 'diagnosis simulation CTA click')} testId="button-diagnosis-simulation">광고 예산 계산기 <Calculator size={17}/></PrimaryButton>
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
  const [route] = useLocation();
  return (
    <Shell>{route !== '/privacy' && <CampaignWorkspace draft={draft} campaign={campaign} setDraft={setDraft} setCampaign={setCampaign} setSimulationBudget={setSimulationBudget} />}
      <Switch>
        <Route path="/" component={HomePage} />
        <Route path="/privacy" component={PrivacyPage} />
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
        <Route path="/campaigns">{null}</Route><Route path="/compare">{null}</Route><Route component={NotFound} />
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
    // Do not overwrite legacy storage on mount, including unreadable data.
    if (draft === initialState.draft && campaign === initialState.campaign) return;
    try {
      window.localStorage.setItem(campaignStorageKey, JSON.stringify({ draft, campaign }));
    } catch {
      // Keep the current in-memory flow working if storage is unavailable.
    }
  }, [draft, campaign, initialState]);

  return (
    <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <SeoMetadata />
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
