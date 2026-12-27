(() => {
  const CONSENT_VERSION = '2026-12-v1';
  const CONSENT_API = '/api/consent';

  if (document.getElementById('mongolConsentBackdrop')) return;

  const style = document.createElement('style');
  style.textContent = `
    #mongolConsentBackdrop {
      position: fixed;
      inset: 0;
      z-index: 999999;
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
      background: rgba(0, 0, 0, 0.62);
      backdrop-filter: blur(10px);
    }
    #mongolConsentBackdrop.open { display: flex; }
    #mongolConsentModal {
      width: 100%;
      max-width: 460px;
      background: rgba(255, 255, 255, 0.94);
      color: #111827;
      border-radius: 22px;
      border: 1px solid rgba(255, 255, 255, 0.75);
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.48);
      overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    #mongolConsentModal .mc-head {
      padding: 18px 20px;
      border-bottom: 1px solid rgba(17, 24, 39, 0.08);
      font-size: 17px;
      font-weight: 700;
    }
    #mongolConsentModal .mc-body {
      padding: 18px 20px;
      font-size: 13px;
      line-height: 1.55;
      color: #374151;
    }
    #mongolConsentModal .mc-box {
      background: #ffffff;
      border: 1px solid rgba(17, 24, 39, 0.1);
      border-radius: 14px;
      padding: 12px 14px;
      margin-bottom: 12px;
    }
    #mongolConsentModal label {
      display: flex;
      gap: 9px;
      align-items: flex-start;
      padding: 10px 12px;
      border-radius: 12px;
      background: #ffffff;
      border: 1px solid rgba(17, 24, 39, 0.12);
      margin-bottom: 9px;
      cursor: pointer;
      color: #111827;
    }
    #mongolConsentModal .mc-foot {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding: 13px 20px;
      border-top: 1px solid rgba(17, 24, 39, 0.08);
      background: rgba(255, 255, 255, 0.72);
    }
    #mongolConsentModal button {
      border-radius: 11px;
      padding: 9px 15px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      border: 0;
    }
    #mcCancel {
      background: #ffffff;
      color: #111827;
      border: 1px solid rgba(17, 24, 39, 0.18) !important;
    }
    #mcAgree {
      background: #2563eb;
      color: #ffffff;
    }
    #mcAgree:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
  `;
  document.head.appendChild(style);

  const backdrop = document.createElement('div');
  backdrop.id = 'mongolConsentBackdrop';
  backdrop.innerHTML = `
    <div id="mongolConsentModal" role="dialog" aria-modal="true">
      <div class="mc-head">개인정보 수집·이용 동의서</div>
      <div class="mc-body">
        <div class="mc-box">
          <strong>수집 항목 및 목적</strong><br>
          Discord OAuth(identify) 기반 사용자 ID·이름·아바타 및 인증·댓글 기록을 몽골제국 서버 역할 동기화와 커뮤니티 운영에 사용하며, 탈퇴 또는 종료 시 파기합니다.
        </div>
        <label>
          <input type="checkbox" id="mcReq">
          <span><strong>[필수]</strong> 개인정보 수집 및 이용에 동의합니다. (${CONSENT_VERSION})</span>
        </label>
        <label>
          <input type="checkbox" id="mcOpt">
          <span>[선택] 서버 공지 및 이벤트 안내 수신에 동의합니다.</span>
        </label>
      </div>
      <div class="mc-foot">
        <button type="button" id="mcCancel">취소</button>
        <button type="button" id="mcAgree" disabled>동의하고 인증</button>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  const reqBox = backdrop.querySelector('#mcReq');
  const optBox = backdrop.querySelector('#mcOpt');
  const cancelBtn = backdrop.querySelector('#mcCancel');
  const agreeBtn = backdrop.querySelector('#mcAgree');

  let pendingTrigger = null;
  let pendingHref = null;

  function isAuthTrigger(el) {
    if (!el) return false;
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    const href = el.getAttribute('href') || '';
    return (
      text.includes('Discord로 로그인 & 역할 인증') ||
      text.includes('Discord로 로그인') ||
      href.includes('/api/auth/discord') ||
      href.includes('oauth2/authorize')
    );
  }

  document.addEventListener(
    'click',
    (e) => {
      if (backdrop.contains(e.target)) return;
      const trigger = e.target.closest('a, button');
      if (!isAuthTrigger(trigger)) return;
      if (trigger.dataset.consentDone === '1') return;

      e.preventDefault();
      e.stopImmediatePropagation();

      pendingTrigger = trigger;
      pendingHref = trigger.getAttribute('href') || null;

      reqBox.checked = false;
      optBox.checked = false;
      agreeBtn.disabled = true;
      agreeBtn.textContent = '동의하고 인증';
      backdrop.classList.add('open');
    },
    true
  );

  reqBox.addEventListener('change', () => {
    agreeBtn.disabled = !reqBox.checked;
  });

  cancelBtn.addEventListener('click', () => {
    backdrop.classList.remove('open');
    pendingTrigger = null;
    pendingHref = null;
  });

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) {
      backdrop.classList.remove('open');
      pendingTrigger = null;
      pendingHref = null;
    }
  });

  agreeBtn.addEventListener('click', async () => {
    if (!reqBox.checked) return;
    agreeBtn.disabled = true;
    agreeBtn.textContent = '저장 중...';

    const payload = {
      agreedAt: new Date().toISOString(),
      marketingAgreed: Boolean(optBox.checked),
      version: CONSENT_VERSION,
    };

    try {
      await fetch(CONSENT_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch (_) {}

    backdrop.classList.remove('open');

    if (pendingTrigger) {
      pendingTrigger.dataset.consentDone = '1';
      if (pendingTrigger.tagName === 'A' && pendingHref) {
        window.location.href = pendingHref;
      } else {
        pendingTrigger.click();
      }
    } else if (pendingHref) {
      window.location.href = pendingHref;
    }
  });
})();
