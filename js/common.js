// 사진 슬롯: data-photo 경로에 파일이 있으면 채운다.
document.querySelectorAll('[data-photo]').forEach(el => {
  const img = new Image();
  img.onload = () => { el.style.backgroundImage = `url("${el.dataset.photo}")`; el.classList.add('filled'); };
  img.src = el.dataset.photo;
});

// 단계형 신청 화면. 입력값은 저장하거나 전송하지 않는다.
function initSteps({ onDone }) {
  const form = document.querySelector('#apply');
  const panels = [...form.querySelectorAll('.panel')];
  const crumbs = [...document.querySelectorAll('.stepbar li')];
  const prev = form.querySelector('.prev');
  const next = form.querySelector('.next');
  const error = form.querySelector('.error');
  let at = 0;

  function show(i) {
    at = i;
    panels.forEach((p, n) => p.hidden = n !== i);
    crumbs.forEach((c, n) => c.classList.toggle('active', n === i));
    prev.textContent = i === 0 ? '돌아가기' : '이전';
    next.textContent = i === panels.length - 1 ? '신청 완료' : '다음';
    error.textContent = '';
  }

  function check() {
    const fields = [...panels[at].querySelectorAll('input, select')].filter(f => !f.closest('[hidden]:not(.panel)'));
    for (const f of fields) {
      if (!f.checkValidity()) { f.focus(); return f.dataset.msg || '필수 항목을 확인해 주세요.'; }
    }
    return '';
  }

  // 단계가 바뀌어도 페이지 맨 위가 아니라 신청란 위치에 머문다.
  const keepAt = el => { if (el) el.scrollIntoView({ block: 'start' }); };

  prev.addEventListener('click', () => {
    if (at === 0) location.href = 'index.html';
    else { show(at - 1); keepAt(document.querySelector('.stepbar')); }
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    const msg = check();
    if (msg) { error.textContent = msg; return; }
    if (at < panels.length - 1) { show(at + 1); keepAt(document.querySelector('.stepbar')); return; }
    const rows = onDone(new FormData(form));
    const list = document.querySelector('#done .summary');
    list.replaceChildren(...rows.map(([k, v]) => {
      const d = document.createElement('div');
      const dt = document.createElement('dt'); dt.textContent = k;
      const dd = document.createElement('dd'); dd.textContent = v;
      d.append(dt, dd); return d;
    }));
    form.hidden = true;
    const bar = document.querySelector('.stepbar');
    if (bar) bar.hidden = true;
    document.querySelector('#done').hidden = false;
    keepAt(document.querySelector('#done'));
  });

  show(0);
}

// 오늘 이전 날짜는 고를 수 없게 한다.
document.querySelectorAll('input[type=date]').forEach(i => {
  const d = new Date(Date.now() + 864e5);
  i.min = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
});
