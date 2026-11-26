import { useEffect, type ReactNode } from 'react';
import { Link } from 'wouter';
import publication from '../../config/publication.json';

const sectionTitles = [
  '수집 및 처리하는 개인정보 항목',
  '개인정보의 처리 목적',
  '개인정보의 보유 및 이용 기간',
  '개인정보의 제3자 제공',
  '개인정보 처리위탁 및 국외 이전',
  '쿠키의 설치·운영 및 거부',
  '정보주체의 권리와 행사 방법',
  '개인정보의 파기',
  '개인정보의 안전성 확보 조치',
  '개인정보 보호책임자',
  '권익침해 구제 방법',
  '개인정보처리방침의 변경',
];
function Section({ index, children }: { index: number; children: ReactNode }) {
  return <section id={'privacy-' + index} className="scroll-mt-56 rounded-2xl border border-border bg-white p-5 sm:p-7">
    <h2 className="mb-4 text-lg font-bold text-foreground">{index}. {sectionTitles[index - 1]}</h2>
    <div className="space-y-3 break-words text-sm leading-7 text-muted-foreground">{children}</div>
  </section>;
}
function External({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className="rounded-sm break-words font-semibold text-primary underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">{children}<span className="sr-only"> (새 창)</span></a>;
}
function Reviewed({ text }: { text: string }) {
  return text ? <p className="whitespace-pre-line">{text}</p> : null;
}
export default function PrivacyPage() {
  const draft = publication.status !== 'published' || !publication.reviewed;
  useEffect(() => {
    const previous = document.title;
    document.title = '개인정보처리방침 | AdLens';
    return () => { document.title = previous; };
  }, []);
  return <article className="mx-auto max-w-4xl px-5 py-8 sm:py-12 lg:px-8" data-testid="privacy-page">
    <p className="text-xs font-bold tracking-widest text-primary">ADLENS · PRIVACY</p>
    <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">개인정보처리방침</h1>
    <p className="mt-4 text-sm leading-7 text-muted-foreground">AdLens는 황성민이 개인 운영하는 무료 디지털 마케팅 성과 분석 서비스입니다. 브라우저에서 처리하는 광고·캠페인 데이터, 운영자가 받는 문의 이메일, 외부 서비스의 접속·운영 정보를 구분해 안내합니다.</p>
    <p className="mt-2 text-sm text-muted-foreground">서비스명: AdLens · 시행일: <strong>{publication.effectiveDate || '미확정 · 정식 공개 전 확정'}</strong></p>
    {draft && <aside data-testid="privacy-draft" className="mt-6 rounded-xl border border-primary/25 bg-primary/5 p-5 text-sm leading-7">
      <strong className="block text-primary">검토용 초안 · 아직 시행되지 않았습니다</strong>
      운영자명, 보호책임자와 문의 운영 방침은 확인되었습니다. 시행일은 확정하지 않았으며, 실제 위탁·국외 이전의 적용 판단과 필요한 고지는 아직 완결되지 않았습니다. 이 문안은 정식 공개 승인을 받지 않은 검토용 초안입니다.
    </aside>}
    <nav aria-label="개인정보처리방침 목차" className="my-7 grid gap-2 rounded-2xl bg-muted p-5 sm:grid-cols-2">
      {sectionTitles.map((title, i) => <a key={title} href={'#privacy-' + (i + 1)} className="min-h-11 py-2 text-sm font-semibold text-primary rounded-md underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">{i + 1}. {title}</a>)}
    </nav>
    <div className="space-y-4">
      <Section index={1}>
        <p><strong>광고 분석용 입력 데이터는 AdLens 운영자 서버로 전송되지 않습니다.</strong> 브라우저 데이터, 문의 이메일, 접속정보는 아래와 같이 구분됩니다.</p>
        <h3 className="font-semibold text-foreground">이용자 브라우저의 광고·캠페인 정보</h3>
        <p>회원가입·로그인 없이 이용합니다. 분석값·진단 설정·캠페인 정보는 현재 기기의 브라우저 저장소(localStorage)에 보관합니다.</p>
        <ul className="list-disc space-y-2 pl-5">
          <li><strong>광고 입력·분석:</strong> 광고비, 노출수, 클릭수, 전환수, 매출액과 분석값.</li>
          <li><strong>진단 설정:</strong> 목표 ROAS, 광고 매체, 전환 유형, 개선 경로, 마진율.</li>
          <li><strong>캠페인:</strong> 성과 수치, 이름, 메모, 매체, 전환 유형, 기간, 생성·수정 시각, 내부 식별자, 분석·비교 선택 상태.</li>
          <li><strong>광고 예산 계산기:</strong> 별도의 예산 입력은 페이지 실행 메모리에서 처리하며 독립된 저장 항목으로 보관하지 않습니다.</li>
          <li><strong>CSV·JSON:</strong> 다운로드 파일은 기기에 생성됩니다. 복원을 위해 선택한 JSON 파일은 브라우저에서 읽고 검증하며 서버로 업로드하지 않습니다. 복사를 선택하면 결과가 기기 클립보드에 기록됩니다.</li>
        </ul>
        <p>캠페인 이름·메모에 고객명·연락처 등 개인정보를 입력하지 마세요.</p>
        <h3 className="font-semibold text-foreground">이메일 문의 정보</h3>
        <p data-testid="inquiry-data"><strong>이메일 문의:</strong> 회신 이메일 주소, 문의 내용, 이용자가 자발적으로 첨부한 파일·자료, 요청 처리에 추가 확인이 필요한 경우 최소한의 확인정보를 처리합니다. 이용자가 메일을 실제 발송하면 메일 서비스를 통해 운영자에게 전달되며, 위 브라우저 저장 데이터와 별도로 처리됩니다. 웹사이트에는 문의 내용을 서버로 업로드하는 양식이 없습니다.</p>
        <p>이름·전화번호·주민등록번호·신분증 사본·전체 캠페인 백업 파일을 모든 이용자에게 일괄 요구하지 않습니다. 문의에 불필요한 개인정보, 비밀번호·인증정보, 고객 정보 및 민감한 캠페인 자료를 보내지 마세요. 화면이나 파일이 필요하면 관련 부분만 보내고 식별정보를 가려 주세요.</p>
        <h3 className="font-semibold text-foreground">Vercel 접속정보</h3>
        <p>사이트를 열면 Vercel에 페이지·파일·글꼴을 요청합니다. 이때 IP 주소, 요청 주소, 브라우저·기기 관련 정보가 처리될 수 있습니다. 광고 분석용 입력 데이터의 전송과는 다릅니다.</p>
        <p data-testid="visitor-operation-policy">AdLens는 이용자의 방문 행동을 추적하거나 이용자별 접속기록을 별도로 수집·관리하는 기능을 운영하지 않습니다. 사이트 제공 및 보안 유지 과정에서 호스팅 서비스인 Vercel이 일반적인 접속정보를 처리할 수 있습니다. Google Analytics 및 앱 자체의 방문자 추적·광고 스크립트는 사용하지 않습니다.</p>
        <p data-testid="forward-operation-policy">앞으로도 무료·비회원 서비스를 유지하고 캠페인 데이터를 서버에 저장하지 않습니다. 방문자 추적·분석 및 광고 수익화를 도입하지 않으며, 이용자별 방문기록의 별도 수집·저장·관리와 접속정보의 별도 다운로드·외부 제공을 하지 않습니다. 서비스 운영에 필요한 배포 상태와 오류만 확인합니다. 이는 앞으로의 운영 방침이며, 과거 이용자나 접속기록이 전혀 없었다는 의미는 아닙니다.</p>
      </Section>
      <Section index={2}>
        <p><strong>서비스 기능:</strong> 브라우저에서 KPI 분석·성과 진단, 광고 예산 계산기, 캠페인 저장·수정·삭제·비교, 파일 백업을 제공합니다. 기능 사용에 이름·이메일·전화번호를 요구하지 않습니다.</p>
        <p data-testid="inquiry-purpose">이메일로 개인정보 열람·정정·삭제·처리정지 등 권리행사 요청과 AdLens 기능 오류·기술적 문제에 관한 문의를 접수하고 회신합니다. 받은 이메일 주소와 문의 내용은 해당 문의 처리에 사용하며, 광고·홍보 메시지 발송에 사용하지 않습니다. 광고 대행·마케팅 상담·영업 목적 문의를 위한 별도 접수 기능은 운영하지 않습니다.</p>
        <p data-testid="inquiry-basis">개인정보 열람·정정·삭제·처리정지 등 권리행사 요청은 개인정보 보호법 제15조제1항제2호에 따라 해당 법령상 의무를 이행하기 위해 불가피한 범위에서 처리합니다. 이용자가 요청한 서비스 오류·기술 문제의 해결과 회신은 같은 항 제6호의 요건을 충족하는 범위에서 회신 이메일 주소와 해결에 필요한 최소 문의정보를 처리합니다. 덜 침해적인 대안, 이용자의 합리적 기대와 권리 영향을 검토하고 문의 해결 범위를 넘지 않습니다. 광고·홍보에 이용하지 않으며 목적 달성 후 지체 없이 삭제합니다. 요건을 충족하지 않는 정보나 문의는 이 근거로 처리하지 않고 최소화 또는 별도 적법한 근거를 검토합니다.</p>
        <p data-testid="inquiry-basis-limits">기술 문의의 처리는 서비스 오류 해결과 직접 관련되고 필요한 합리적 범위에서, 정당한 이익이 정보주체의 권리보다 명백히 우선하는 경우에 한합니다. 불필요한 고객 명단·타인의 개인정보·민감정보·신분증·인증정보·전체 백업을 이 근거만으로 처리하지 않습니다. 불필요 자료는 이용하지 않고 삭제하며, 필요한 경우 식별정보를 가린 최소 재현자료를 요청합니다. 이 문의 평가가 외부 서비스의 위탁·국외 이전 요건까지 대신하지는 않습니다.</p>
        <p>이메일 발송 자체를 모든 개인정보 처리에 대한 동의로 간주하지 않습니다.</p>
        <p><strong>사이트 제공·보안:</strong> Vercel을 통해 사이트와 파일을 제공합니다. 외부 업체가 자체 목적과 수단을 결정하는 처리는 제5항에서 운영자 책임의 처리와 구분합니다.</p>
        <Reviewed text={publication.processingBasis} />
      </Section>
      <Section index={3}>
        <p><strong>브라우저 데이터:</strong> 자동 만료 시간은 없습니다. 이용자가 삭제하거나 브라우저가 사이트 데이터를 정리할 때 제거됩니다. 시크릿 모드·저장 공간 정책에 따라 더 일찍 삭제될 수 있습니다.</p>
        <p>다운로드한 파일과 복사한 클립보드 내용은 이용자의 기기·앱 설정에 따릅니다. 웹사이트에서 캠페인을 삭제해도 이미 내려받은 파일까지 삭제되지는 않습니다.</p>
        <p data-testid="inquiry-retention"><strong>문의 메일:</strong> 문의 처리에 필요한 범위에서 보유하며, 처리가 완료되어 목적을 달성하면 지체 없이 삭제합니다. 법령상 보존 의무 등 추가 보관할 적법한 사유가 있는 경우에는 목적·근거·범위를 별도로 검토합니다. 모든 문의에 일률적인 30일·3년·5년 보관기간을 적용하지 않습니다.</p>
        <p data-testid="vercel-retention"><strong>Vercel 자체 기록:</strong> 공식 개인정보 안내는 법적·계약상 의무 등 정당한 목적에 필요한 최소 기간 보관하고, 필요가 없어지면 삭제하거나 익명화한다고 설명합니다. 백업 등 삭제가 어려운 정보는 안전하게 보관한다고 안내합니다. 이 업체 자체 기준을 AdLens 문의정보의 보유기간으로 적용하지 않습니다. Hobby의 런타임 로그 조회·보관 한도를 모든 기록의 삭제 시점으로 볼 수는 없습니다. <External href="https://vercel.com/legal/privacy-notice">Vercel 개인정보 안내</External></p>
        <p data-testid="naver-retention"><strong>네이버 자체 기록:</strong> 자체 목적의 기록은 네이버의 공식 보유·삭제 기준에 따릅니다. 운영자가 메일함에서 삭제한 때와 네이버 백업에서 사본이 삭제되는 때는 다를 수 있습니다. 이를 운영자의 문의 보유기간으로 적용하지 않습니다. <External href="https://policy.naver.com/rules/privacy.html">네이버 개인정보처리방침</External></p>
        <Reviewed text={publication.providerRetention} />
      </Section>
      <Section index={4}>
        <p>AdLens는 광고·캠페인 데이터를 판매하거나 외부로 전송하지 않습니다. 이용자 행동을 집계한 분석 데이터를 외부 분석업체에 정기 전송하는 기능도 없습니다. 다운로드·복사한 결과를 다른 사람에게 전달할지는 이용자가 결정합니다.</p>
        <p>문의정보를 광고·홍보 목적으로 제공하거나 다른 이메일 주소로 자동 전달하지 않습니다.</p>
        <p data-testid="hosting-data-flow">사이트에 접속하면 Vercel이 접속정보를, 문의 메일을 보내면 네이버가 메일 정보를 처리할 수 있습니다. 이는 앱의 광고·캠페인 데이터 전송과 별개입니다. 외부 업체의 자체 처리와 운영자 책임의 처리는 제5항에서 구분합니다. 제3자 제공이 전혀 없거나 모든 외부 처리가 위탁이라고 확정하지 않습니다.</p>
        <Reviewed text={publication.thirdPartyDisclosure} />
      </Section>
      <Section index={5}>
        <p><strong>Vercel (웹사이트 호스팅):</strong> AdLens는 사이트와 파일을 제공하기 위해 Vercel Hobby를 이용합니다.</p>
        <p data-testid="vercel-visitor-data">Vercel은 공식 안내에서 고객 사이트 방문자의 IP 주소, IP 기반 추정 위치(도시·국가), 시스템 구성정보를 처리한다고 설명합니다. 브라우저·기기 정보와 요청·접속 기록도 처리될 수 있습니다. 이는 사이트 제공·유지보수·문제 해결 및 보안 등의 목적에 사용될 수 있습니다. <External href="https://vercel.com/legal/privacy-notice">Vercel 개인정보 안내</External></p>
        <p>Vercel이 자체 목적과 수단을 정해 처리하는 시스템·보안·서비스 운영 정보는 운영자를 대신하는 업무와 구분합니다. 이 구분이 모든 호스팅 처리를 독립 수집으로 판단한다는 뜻은 아닙니다. 자체 처리에 관한 권리행사는 <External href="https://datarequest.vercel.com/">Vercel Privacy Request Center</External>를 이용할 수 있습니다.</p>
        {draft && <p data-testid="vercel-legal-review"><strong>추가 확인:</strong> 공식 DPA는 Enterprise·Pro의 처리자 업무를 적용 대상으로 명시합니다. 이 문서만으로 Hobby의 DPA 적용 여부를 확정하지 않습니다. AdLens 접속정보에 대한 법적 역할과 위탁·제3자 제공 관계, 실제 국외 처리 국가·수령자는 확인 중입니다. 회사 소재지나 인프라 위치를 실제 처리 국가로 단정하지 않습니다.</p>}
        <p><strong>네이버 메일:</strong> 문의 수신·보관·회신에 이용합니다. 운영자는 문의 목적과 운영자가 관리하는 메일의 삭제를 결정합니다. 네이버의 자체 계정·보안·서비스 기록은 이 문의 처리와 구분합니다. <External href="https://policy.naver.com/rules/privacy.html">네이버 개인정보처리방침</External> 및 <External href="https://help.naver.com/">네이버 고객센터</External>의 공식 권리행사 안내를 이용할 수 있습니다. 외부 정책이 적용된다는 이유로 운영자가 받은 문의정보에 대한 책임이 없어지지는 않습니다.</p>
        {draft && <p data-testid="provider-review"><strong>검토용 초안의 남은 사항:</strong> 운영자를 대신하는 호스팅·메일 업무의 실제 처리위탁 해당 여부와 적용 계약, 메일 본문·첨부의 국외 처리 범위 및 해당하는 필수 고지는 아직 완결되지 않았습니다. 업체 자체 기록 전체를 알아야 한다는 의미는 아니며, 실제 적용되는 위탁·국외 이전 요건을 공식 정책 링크만으로 충족했다고 간주하지 않습니다.</p>}
        <p><strong>국외 처리의 구분:</strong> 앱의 광고·캠페인 입력값을 국외 서버로 업로드하지 않습니다. 해외 업체가 자체 목적에 따라 이용자로부터 직접 수집하는 경우와 운영자가 개인정보를 국외로 제공·위탁·보관하는 경우는 구분합니다. Vercel은 미국 및 다른 운영 지역에서 처리할 수 있다고 안내하지만, 이 일반 안내가 AdLens에 적용되는 국외 이전 고지를 대신하지는 않습니다.</p>
        <p><strong>자체 호스팅 글꼴:</strong> Noto Sans KR와 Space Grotesk은 Vercel에서 사이트 파일과 함께 제공합니다. Google Fonts 외부 서버에 요청하지 않습니다.</p>
        <Reviewed text={publication.processors} />
        {draft && <p><strong>공개 전 확인:</strong> 국외 수집·이전의 적용 범위와 법적 근거는 미확정입니다. 해당하는 항목·국가·시기·방법·수령자와 연락처·이용 목적과 기간·거부 방법과 효과를 확인한 뒤 확정합니다.</p>}
        <Reviewed text={publication.internationalTransfers} />
      </Section>
      <Section index={6}>
        <p>AdLens는 데이터 유지를 위해 브라우저 저장소(localStorage)를 사용합니다. 광고·방문자 분석을 위한 자체 쿠키, SDK, 픽셀은 사용하지 않으며 sessionStorage나 앱 자체 쿠키도 설정하지 않습니다. localStorage는 서버 요청에 자동 첨부되는 쿠키와 다릅니다. 호스팅 보안·외부 서비스의 저장 동작은 해당 설정에 따라 달라질 수 있습니다.</p>
        <p>Chrome·Edge에서는 설정의 개인정보/사이트 데이터에서, Safari에서는 개인정보 보호/웹사이트 데이터 관리에서 저장 데이터와 쿠키를 확인·삭제하거나 차단할 수 있습니다. 메뉴명은 버전에 따라 달라질 수 있습니다. 저장을 차단하면 새로고침 이후 데이터 유지가 제한될 수 있습니다.</p>
        <p>쿠키 차단만으로 이미 저장된 localStorage가 모두 삭제되는 것은 아닙니다. 전체 삭제 시 사이트 데이터 항목도 확인하세요.</p>
      </Section>
      <Section index={7}>
        <p>이용자는 현재 기기에서 저장 캠페인을 열람·수정·삭제하고 JSON으로 내보낼 수 있습니다. 회원 계정이나 서버에 저장된 캠페인 데이터가 없으므로 운영자가 이용자의 localStorage를 원격으로 열람·수정·삭제·복구할 수 없습니다.</p>
        <p>본인 또는 정당한 대리인은 제10항의 이메일로 열람, 정정·삭제, 처리정지 등을 요청할 수 있습니다. 동의에 근거한 처리가 있는 경우 동의 철회도 요청할 수 있습니다. 운영자가 직접 확인·처리합니다.</p>
        <ol data-testid="inquiry-procedure" className="list-decimal space-y-2 pl-5">
          <li>이메일로 요청을 접수하고 문의 유형과 요청 범위를 확인합니다.</li>
          <li>권리행사 요청은 본인 또는 정당한 대리인인지 확인합니다. 추가 확인이 필요할 때에는 요청에 필요한 최소한의 정보만 확인합니다.</li>
          <li>운영자가 보유한 문의정보와 이용자 브라우저에만 있는 데이터를 구분하고, 로컬 데이터는 이용자가 직접 관리할 방법을 안내합니다.</li>
          <li>적용되는 법정 절차·기한에 따라 처리하고 결과를 통지합니다. 제한·거절하는 경우 해당 법적 근거와 사유, 이의제기 방법을 안내합니다.</li>
          <li>문의 처리가 완료되어 목적을 달성하면 관련 문의정보를 삭제합니다. 적법한 보존 예외는 별도로 검토합니다.</li>
        </ol>
        <ul data-testid="inquiry-deadlines" className="list-disc space-y-2 pl-5">
          <li>열람: 원칙적으로 요구를 받은 날부터 10일 이내 열람할 수 있도록 합니다. 정당한 사유로 연기하거나 법률상 제한·거절하는 경우에는 법정 통지 절차에 따릅니다.</li>
          <li>정정·삭제: 필요한 조치를 지체 없이 하고, 요구를 받은 날부터 10일 이내 조치 사실 또는 법률상 삭제 제한 사유와 이의제기 방법을 통지합니다.</li>
          <li>처리정지: 지체 없이 필요한 조치를 하고, 요구를 받은 날부터 10일 이내 조치 사실 또는 거절 사유와 이의제기 방법을 통지합니다. 거절 사유는 지체 없이 알립니다.</li>
          <li>동의 철회: 적용되는 처리에 대해 지체 없이 파기 등 필요한 조치를 합니다. 법률상 예외로 조치하지 않는 경우 사유를 지체 없이 알립니다.</li>
        </ul>
        <p>일반 기능 오류 문의에 위 권리행사 기한을 일괄 적용하지 않습니다. 구체적 요청별 적용 요건과 법률상 예외를 확인합니다. <External href="https://www.law.go.kr/법령/개인정보보호법">개인정보 보호법 제35조~제38조</External>, <External href="https://www.law.go.kr/법령/개인정보보호법시행령">시행령 제41조~제46조</External></p>
        <Reviewed text={publication.rightsProcedure} />
      </Section>
      <Section index={8}>
        <p><strong>브라우저 데이터:</strong> 캠페인 관리에서 개별 캠페인을 삭제하세요. 현재 분석값·입력값은 별도로 남을 수 있습니다. 모두 지우려면 필요한 자료를 백업한 뒤 브라우저 설정에서 이 사이트의 데이터를 삭제하고 AdLens 탭을 닫으세요.</p>
        <p>다운로드한 CSV·JSON과 기기 클립보드는 이용자가 직접 삭제합니다. 앱은 이용자 기기의 파일을 원격으로 삭제하지 않습니다.</p>
        <p data-testid="inquiry-deletion">문의 목적 달성 후 받은편지함·보낸편지함·휴지통과 운영자가 실제로 관리하는 기타 사본에서 관련 메일·첨부자료의 삭제 필요성을 확인하고 삭제합니다. 적법한 보존 예외가 확인된 정보는 해당 범위만 별도로 관리하며 사유가 종료되면 삭제합니다. 이메일 제공업체 자체 기록까지 운영자가 직접 삭제할 수 있다는 의미는 아닙니다.</p>
        {draft && <p>외부 서비스가 보관하는 로그 등의 파기 절차는 확인된 계약·보유기간 및 해당 사업자의 권리행사 절차에 따라 확정해야 합니다.</p>}
      </Section>
      <Section index={9}>
        <p>서비스는 HTTPS로 제공되지만 localStorage 자체를 별도로 암호화하지는 않습니다. 기기·브라우저에 접근할 수 있는 사람에게 저장 데이터가 노출될 수 있으므로 공용 기기에서는 사용 후 사이트 데이터를 정리하세요.</p>
        <Reviewed text={publication.safetyMeasures} />
        <p>운영자는 Vercel 팀의 AI Model Training 설정을 직접 OFF로 변경했으며 이 상태를 유지합니다. 프로젝트별 학습 토글은 표시되지 않는 상태로 확인했습니다. 이 설정은 일반 호스팅·보안 처리가 중단되거나 과거 공유가 소급 취소됐다는 뜻이 아닙니다.</p>
        <p>JSON 복원 시 파일 크기·구조·값을 검증합니다. 개인정보 유출 등 사고가 발생하여 법정 통지·신고 의무가 적용되는 경우 해당 절차에 따라 대응합니다. {draft && '추가 안전조치는 실제 적용 여부를 확인한 뒤 반영합니다.'}</p>
      </Section>
      <Section index={10}>
        <dl className="grid gap-2 sm:grid-cols-[10rem_1fr]">
          <dt className="font-bold">운영 형태</dt><dd>개인 운영</dd>
          <dt className="font-bold">공개 운영자명</dt><dd>{publication.operatorName || '미정 · 공개 전 확정'}</dd>
          <dt className="font-bold">개인정보 보호책임자</dt><dd>{publication.privacyOfficer || '성명·직책 미정 · 공개 전 확정'}</dd>
          <dt className="font-bold">문의 이메일</dt><dd className="break-all">{publication.contactEmail ? <a className="rounded-sm text-primary underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" href={'mailto:' + publication.contactEmail}>{publication.contactEmail}</a> : '미정 · 현재 문의 접수 기능 없음'}</dd>
        </dl>
        <p>이메일을 누르면 메일 작성 기능으로 연결됩니다. 클릭만으로 발송되지는 않으며, 메일 앱·브라우저 설정에 따라 동작이 달라질 수 있습니다.</p>
      </Section>
      <Section index={11}>
        <p>개인정보 침해에 관한 상담·신고 또는 분쟁조정이 필요한 경우 아래 공식 안내를 이용할 수 있습니다.</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>개인정보분쟁조정위원회 · 1833-6972 · <External href="https://www.kopico.go.kr/">www.kopico.go.kr</External></li>
          <li>개인정보침해신고센터 · 118 · <External href="https://privacy.kisa.or.kr/">privacy.kisa.or.kr</External></li>
          <li>대검찰청 · 1301 · <External href="https://www.spo.go.kr/">www.spo.go.kr</External></li>
          <li>경찰청 사이버범죄 신고시스템 · 182 · <External href="https://ecrm.police.go.kr/">ecrm.police.go.kr</External></li>
          <li><External href="https://www.privacy.go.kr/">개인정보 포털</External>: 개인정보 권리행사·보호 안내</li>
        </ul>
        <p>AdLens 문의정보는 제10항의 문의처로, 외부 업체가 자체 처리하는 정보는 제5항의 공식 권리행사 경로로 문의할 수 있습니다. 운영자 책임에 해당하는 요청을 외부 업체에만 떠넘기지는 않습니다.</p>
      </Section>
      <Section index={12}>
        <p>시행일: <strong>{publication.effectiveDate || '미정 · 정식 Production 반영 시 확정'}</strong></p>
        <p>처리 목적·항목·외부 서비스 등이 변경되면 시행 전에 내용을 검토하고 이 페이지에 시행일과 변경 내용을 안내합니다. 법령상 별도 동의나 안내가 필요한 변경은 해당 절차를 이행한 후 적용해야 합니다.</p>
        {draft && <p>이 초안은 실제 앱 코드 및 <External href="https://www.privacy.go.kr/front/bbs/bbsView.do?bbsNo=BBSMSTR_000000000049&amp;bbscttNo=20885">개인정보보호위원회 2026 개인정보 처리방침 작성지침</External>을 참고해 작성했습니다.</p>}
      </Section>
    </div>
    <Link href="/" className="mt-8 inline-flex min-h-11 items-center rounded-lg border border-border bg-white px-4 text-sm font-bold text-primary">AdLens 홈으로</Link>
  </article>;
}

