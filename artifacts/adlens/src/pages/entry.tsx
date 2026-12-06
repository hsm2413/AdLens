import { Link } from 'wouter';
import { ArrowRight, BarChart3, Calculator, FileInput, Layers3, MousePointerClick, ShieldCheck, Target } from 'lucide-react';

export function StartPage() {
  return <section className="mx-auto max-w-7xl px-5 py-6 lg:px-8" aria-label="AdLens 시작">
    <Link href="/features" data-testid="entry-start" aria-label="클릭하여 시작: 기능 선택으로 이동"
      className="group relative flex min-h-[70dvh] flex-col justify-center overflow-hidden rounded-[28px] border border-primary/15 bg-white p-7 no-underline shadow-[0_24px_80px_hsl(217_50%_40%_/_0.08)] transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:p-12 lg:p-20">
      <span aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-primary/5" />
      <span className="relative mb-7 flex items-center gap-2 text-xs font-bold tracking-widest text-primary"><BarChart3 size={18}/> ADLENS · MARKETING LAB</span>
      <h1 className="relative max-w-3xl text-[clamp(2.2rem,6vw,4.7rem)] font-extrabold leading-[1.18] tracking-tight text-foreground">광고의 숫자를,<br/><span className="text-primary">다음 행동으로.</span></h1>
      <p className="relative mt-6 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">AdLens(애드렌즈)는 광고 성과를 이해하고 다음 실험을 준비하는 무료 분석 도구입니다. KPI·ROAS 계산부터 성과 진단, 광고 예산 계산기와 캠페인 비교까지 한곳에서 살펴보세요.</p>
      <span className="relative mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-muted-foreground"><span className="inline-flex items-center gap-2"><ShieldCheck size={16} className="text-primary"/>회원가입 없이 무료로</span><span>입력 데이터는 현재 브라우저에 저장</span></span>
      <span className="relative mt-12 flex flex-wrap items-center gap-4"><span className="inline-flex min-h-14 items-center gap-3 rounded-xl bg-primary px-6 text-sm font-bold text-white shadow-lg shadow-primary/15 transition-transform group-hover:translate-x-1"><MousePointerClick size={19}/> 클릭하여 시작 <ArrowRight size={18}/></span><span className="text-xs text-muted-foreground">이 영역 어디든 클릭해 주세요</span></span>
    </Link>
  </section>;
}

const features = [
  { path:'/input', title:'데이터 입력', icon:FileInput, description:'광고비·노출·클릭·전환·매출로 KPI 계산을 시작하세요.', note:'처음이라면 여기부터', number:'01' },
  { path:'/dashboard', title:'성과 분석', icon:BarChart3, description:'CTR·CPC·CVR·CPA·ROAS와 성과 흐름을 한눈에 확인하세요.', note:'분석할 데이터 입력 필요', number:'02' },
  { path:'/diagnosis', title:'성과 진단', icon:Target, description:'목표 ROAS에 필요한 개선 폭과 A/B 테스트 가설을 살펴보세요.', note:'분석할 데이터 입력 필요', number:'03' },
  { path:'/simulation', title:'광고 예산 계산기', icon:Calculator, description:'현재 효율을 기준으로 예산을 바꿨을 때의 예상 성과를 계산하세요.', note:'분석할 데이터 입력 필요', number:'04' },
  { path:'/campaigns', title:'캠페인 관리', icon:Layers3, description:'저장한 캠페인을 열고 수정·복제하거나 JSON으로 백업하세요.', note:'현재 브라우저의 저장 데이터', number:'05' },
  { path:'/compare', title:'캠페인 비교', icon:ArrowRight, description:'두 캠페인의 KPI 차이와 변화율을 비교하고 결과를 내보내세요.', note:'저장한 캠페인 2개 선택', number:'06' },
];
export function FeaturePage() {
  return <section className="mx-auto max-w-7xl px-5 py-10 lg:px-8 lg:py-14" data-testid="feature-page">
    <p className="text-xs font-bold tracking-widest text-primary">ADLENS · EXPLORE</p>
    <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">무엇을 살펴볼까요?</h1>
    <p className="mt-4 text-sm leading-7 text-muted-foreground">필요한 도구를 선택하세요. 처음 이용한다면 데이터 입력부터 시작하면 됩니다.</p>
    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {features.map(({path,title,icon:Icon,description,note,number}) => <Link key={path} href={path} data-testid={'feature-' + path.slice(1)} className="group flex min-h-64 min-w-0 flex-col rounded-2xl border border-border bg-white p-6 no-underline shadow-sm transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:p-7">
        <span className="flex items-center justify-between"><span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon size={24}/></span><span className="display-font text-xs font-bold text-muted-foreground">{number}</span></span>
        <h2 className="mt-6 text-xl font-bold text-foreground">{title}</h2><p className="mt-3 text-sm leading-6 text-muted-foreground">{description}</p>
        <span className="mt-auto flex items-center justify-between gap-3 pt-6 text-xs font-semibold text-primary">{note}<ArrowRight size={17} className="shrink-0 transition-transform group-hover:translate-x-1"/></span>
      </Link>)}
    </div>
    <Link href="/" className="mt-8 inline-flex min-h-11 items-center text-sm font-semibold text-muted-foreground underline underline-offset-4 hover:text-primary">서비스 소개로 돌아가기</Link>
  </section>;
}
