// Amplitude 추적 이벤트. PPT의 지표(13번 이벤트 설계안, 14~15번 퍼널, 18번 가설)에 맞춰 보낸다.
// 이름·연락처·희망 지역 같은 입력값은 보내지 않는다. 고른 보기(방식·모델)와 단계 번호, 입력란 이름만 보낸다.
// 페이지 조회·UTM 유입은 Amplitude 자동 수집(autocapture)이 맡으므로 여기서 따로 보내지 않는다.
(function () {
  const PAGE = location.pathname.split('/').pop().replace('.html', '') || 'index';
  const send = (name, props) => {
    try { if (window.amplitude) window.amplitude.track(name, Object.assign({ page: PAGE }, props)); } catch (e) {}
  };
  window.bydTrack = send;

  // 1) click_cta — 시승 신청·팝업 신청 버튼 클릭 (어느 버튼인지: cta_target, 어디 있는 버튼인지: cta_location)
  const where = a =>
    a.closest('#float') ? 'float' :
    a.closest('.bottombar') ? 'bottombar' :
    a.closest('#hero') ? 'hero' :
    a.closest('#apply-now, .final') ? 'final' :
    a.closest('.done') ? 'done' :
    a.closest('header, .header, nav') ? 'header' : 'body';
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    const target = /^test-drive/.test(href) ? 'test_drive' : /^popup/.test(href) ? 'popup' : null;
    if (!target) return;
    send('click_cta', { cta_target: target, cta_location: where(a), cta_text: a.textContent.replace(/\s+/g, ' ').trim() });
  });

  // 2) section_view — 메인 페이지에서 어떤 내용까지 읽고 신청하는지 (구간마다 한 번)
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      send('section_view', { section: en.target.id });
    }), { threshold: 0, rootMargin: '0px 0px -35% 0px' }); // 구간 윗부분이 화면 위쪽 65%에 들어오면 본 것으로 센다
    ['specs', 'worry', 'offer-drive', 'offer-buy', 'faq', 'apply-now'].forEach(id => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
  }

  // 3) 신청 폼 — 시승 신청(2단계 A / 4단계 B)과 팝업 예약
  const form = document.querySelector('#apply');
  if (!form) return;
  const isPopup = PAGE === 'popup';
  const panels = [...form.querySelectorAll('.panel')];
  const crumbs = [...document.querySelectorAll('.stepbar li')];
  const base = isPopup
    ? { form_type: 'popup_reserve', form_steps: panels.length }
    : { form_type: 'test_drive', variant: PAGE === 'test-drive-b' ? 'B' : 'A', form_steps: panels.length };
  const stepNow = () => panels.findIndex(p => !p.hidden) + 1;
  const bad = el => (el && (el.name || el.id)) || '';

  // 시승 신청의 단계별 통과 (팝업 예약은 한 단계라 따로 세지 않는다)
  const stepDone = n => {
    if (isPopup) return;
    send('td_step_done', Object.assign({ step: n, step_name: crumbs[n - 1] ? crumbs[n - 1].textContent : '' }, base));
  };

  let started = false, completed = false, lastField = '', abandoned = false;
  send(isPopup ? 'popup_form_view' : 'td_form_view', base);

  // form_start — 폼에 처음 손댄 순간
  const touch = el => {
    const f = bad(el);
    if (f) lastField = f;
    if (started) return;
    started = true;
    send('form_start', Object.assign({ first_field: f }, base));
  };
  ['focusin', 'input', 'change'].forEach(t => form.addEventListener(t, e => touch(e.target)));

  // 제출(다음·신청 완료) 결과 — initSteps보다 먼저 등록되어, 처리가 끝난 뒤의 상태를 본다
  form.addEventListener('submit', () => {
    touch(null); // 처음부터 채워진 보기로 바로 '다음'을 눌러도 시작으로 센다
    const before = stepNow();
    setTimeout(() => {
      if (form.hidden) {
        completed = true;
        stepDone(before);
        const d = new FormData(form);
        if (isPopup) {
          send('reserve_popup', Object.assign({ news_opt_in: !!d.get('news') }, base));
        } else {
          const days = d.get('date') ? Math.round((new Date(d.get('date')) - new Date(new Date().toDateString())) / 864e5) : null;
          send('generate_lead', Object.assign({
            method: d.get('method') || '', model: d.get('model') || '', time_slot: d.get('time') || '',
            shop: d.get('shop') || '', days_until_visit: days,
            seat_requested: !!d.get('seat'), news_opt_in: !!d.get('news'),
          }, base));
        }
      } else if (stepNow() > before) {
        stepDone(before);
      } else {
        const err = form.querySelector('.error');
        send('form_error', Object.assign({ step: before, field: bad(document.activeElement), message: err ? err.textContent : '' }, base));
      }
    }, 0);
  });

  // form_abandon — 쓰다가 떠난 사람 (끝까지 못 간 단계와 마지막으로 만진 입력란)
  addEventListener('pagehide', () => {
    if (!started || completed || abandoned) return;
    abandoned = true;
    send('form_abandon', Object.assign({ step: stepNow(), last_field: lastField }, base));
  });
})();
