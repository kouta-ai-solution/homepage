(() => {
  'use strict';

  // 問い合わせフォームの送信先URL。空文字の間は送信せず、設定中の案内を表示する。
  // fetchでのPOST（CORS）に対応し、成功時に2xxを返すフォーム送信サービスのURLを設定する。
  const CONTACT_FORM_ENDPOINT = 'https://script.google.com/macros/s/AKfycbzRDaR2uPiDc5pGwct4aeuXyF93_Aq_2TrlfiS4-wJULmI1kwHBExBmxj5UAVBrFK5MEA/exec';

  document.documentElement.classList.add('js');

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- ヘッダーとモバイルメニュー ---------- */
  const header = document.getElementById('site-header');
  const menuButton = document.getElementById('menu-button');
  const nav = document.getElementById('site-nav');

  const isMenuOpen = () => menuButton.getAttribute('aria-expanded') === 'true';

  const updateHeader = () => {
    header.classList.toggle('is-solid', window.scrollY > 8 || isMenuOpen());
  };

  const setMenu = (open) => {
    menuButton.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
    updateHeader();
  };

  menuButton.addEventListener('click', () => setMenu(!isMenuOpen()));

  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) setMenu(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isMenuOpen()) {
      setMenu(false);
      menuButton.focus();
    }
  });

  document.addEventListener('click', (event) => {
    if (isMenuOpen() && !header.contains(event.target)) setMenu(false);
  });

  // Tabキーでメニューの外へ出たら閉じる
  header.addEventListener('focusout', (event) => {
    if (isMenuOpen() && event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
  });

  window.matchMedia('(min-width: 768px)').addEventListener('change', () => setMenu(false));
  window.addEventListener('scroll', updateHeader, { passive: true });
  updateHeader();

  /* ---------- 背景動画 ---------- */
  // 最初は先頭フレームで静止し、スクロールされたら再生する。
  // 読み込めない間は動画を非表示のままにし、背後のポスターを見せる。
  const hero = document.getElementById('hero');
  const video = document.getElementById('hero-video');
  let baseScrollY = null; // 読み込み完了時のスクロール位置。nullの間は再生を始めない
  let hasScrolled = false;
  let heroVisible = false;

  const savesData = () =>
    Boolean(navigator.connection && navigator.connection.saveData) ||
    window.matchMedia('(prefers-reduced-data: reduce)').matches;

  // 動画は同時に1本だけ再生する。どれかが再生を始めたら、再生中の他の動画を止める
  // （playイベントは親要素へ伝わらないため、captureで受け取る）
  const allVideos = [...document.querySelectorAll('video')];
  document.addEventListener('play', (event) => {
    allVideos.forEach((other) => {
      if (other !== event.target && !other.paused) other.pause();
    });
  }, true);

  // スクロール済みで、ヒーローが画面内にある間だけ再生する。
  // 閲覧者が再生した動画を背景動画の自動再生で止めないよう、他の動画の再生中は始めない
  const syncVideo = () => {
    if (!video.hasAttribute('src')) return;
    const othersPlaying = allVideos.some((other) => other !== video && !other.paused);
    if (!hasScrolled || !heroVisible || othersPlaying) video.pause();
    // 端末の制約で再生を拒否されたら静止表示のまま続け、次のスクロールで再試行する
    else if (video.paused) video.play().catch(() => {});
  };

  const hideVideo = () => video.classList.remove('is-ready');

  const loadVideo = () => {
    if (video.hasAttribute('src') || reducedMotion.matches || savesData()) return;
    video.muted = true;
    video.preload = 'auto';
    video.src = video.dataset.src;
    syncVideo();
  };

  const unloadVideo = () => {
    hideVideo();
    if (!video.hasAttribute('src')) return;
    video.pause();
    video.removeAttribute('src');
    video.load();
  };

  // 先頭フレームを描画できるようになったら、ポスターから切り替える
  video.addEventListener('loadeddata', () => video.classList.add('is-ready'));
  video.addEventListener('error', hideVideo);

  window.addEventListener('scroll', () => {
    if (baseScrollY === null) return;
    if (Math.abs(window.scrollY - baseScrollY) > 2) hasScrolled = true;
    syncVideo();
  }, { passive: true });

  new IntersectionObserver((entries) => {
    heroVisible = entries[entries.length - 1].isIntersecting;
    syncVideo();
  }).observe(hero);

  // 初期表示を妨げないよう、ページの読み込み完了後に動画を取得する
  const onLoad = () => {
    loadVideo();
    // 再読み込み時にブラウザが行うスクロール位置の復元を、操作と見なさないよう少し待つ
    setTimeout(() => { baseScrollY = window.scrollY; }, 100);
  };
  if (document.readyState === 'complete') onLoad();
  else window.addEventListener('load', onLoad, { once: true });

  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) unloadVideo();
    else loadVideo();
  });

  /* ---------- 制作実績の動画のサムネイル ---------- */
  // 一時停止中と終了後は、ポスター画像を動画に重ねる。押すと止めた位置から再生する
  document.querySelectorAll('.work-feature__video').forEach((workVideo) => {
    const thumbnail = document.createElement('button');
    const image = document.createElement('img');
    thumbnail.type = 'button';
    thumbnail.className = 'work-feature__thumbnail';
    thumbnail.hidden = true;
    image.src = workVideo.poster;
    image.alt = workVideo.getAttribute('aria-label');
    thumbnail.append(image);
    workVideo.after(thumbnail);

    let isPressed = false; // 動画の上で指やマウスのボタンを押している間
    let isPending = false; // 離した後にサムネイルを出すか判定する

    // シークバーのドラッグ中もブラウザが一時停止させることがあるため、離すまで待つ
    const showThumbnail = () => {
      isPending = isPressed;
      if (!isPressed && (workVideo.paused || workVideo.ended)) thumbnail.hidden = false;
    };
    const hideThumbnail = () => {
      isPending = false;
      thumbnail.hidden = true;
    };
    const release = () => {
      isPressed = false;
      // ドラッグ後にブラウザが再生を再開するのを待ってから判定する
      if (isPending) setTimeout(() => { if (isPending) showThumbnail(); }, 200);
    };

    workVideo.addEventListener('pointerdown', (event) => {
      // 右クリックは、メニューの表示で離した通知が届かないことがあるため対象外
      if (event.button === 0) isPressed = true;
    });
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
    workVideo.addEventListener('pause', showThumbnail);
    workVideo.addEventListener('ended', showThumbnail);
    workVideo.addEventListener('play', hideThumbnail);
    workVideo.addEventListener('playing', hideThumbnail);

    thumbnail.addEventListener('click', () => {
      // ボタンが隠れてもキーボードの操作位置を失わないよう、動画へ移す
      if (document.activeElement === thumbnail) workVideo.focus({ preventScroll: true });
      workVideo.play().catch(() => {});
    });
  });

  /* ---------- スクロール演出（1回のみ） ---------- */
  if ('IntersectionObserver' in window && !reducedMotion.matches) {
    const observer = new IntersectionObserver((entries) => {
      entries
        .filter((entry) => entry.isIntersecting)
        .forEach((entry, index) => {
          // 同時に現れたカードは80msずつずらす（1行は最大3枚）
          entry.target.style.setProperty('--reveal-delay', `${(index % 3) * 80}ms`);
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
    }, { rootMargin: '0px 0px -8% 0px' });

    document.querySelectorAll('[data-reveal]').forEach((element) => {
      // すでに見えている要素は隠さず、画面より下の要素だけを対象にする
      if (element.getBoundingClientRect().top > window.innerHeight) {
        element.classList.add('will-reveal');
        observer.observe(element);
        // 表示し終えたら演出用の指定を外し、カードのホバーの動きに切り替える
        element.addEventListener('transitionend', (event) => {
          if (event.target !== element || event.propertyName !== 'opacity') return;
          element.classList.remove('will-reveal', 'is-visible');
          element.style.removeProperty('--reveal-delay');
        });
      }
    });
  }

  /* ---------- 問い合わせフォーム ---------- */
  const form = document.getElementById('contact-form');
  const submitButton = document.getElementById('contact-submit');
  const formStatus = document.getElementById('contact-status');
  const requiredFields = [...form.querySelectorAll('[required]')];
  let isSending = false;

  const setFormStatus = (message, isError = false) => {
    formStatus.textContent = message;
    formStatus.classList.toggle('is-error', isError);
  };

  // ブラウザ標準の検証に日本語の文言を渡す。空白だけの入力も未入力として扱う
  const updateValidity = (field) => {
    field.setCustomValidity('');
    if (!field.value.trim() && !field.validity.badInput) field.setCustomValidity(field.dataset.requiredMessage);
    else if (!field.validity.valid) field.setCustomValidity('メールアドレスの形式が正しくありません。例: name@example.com');
  };

  const showFieldError = (field) => {
    const error = document.getElementById(`${field.id}-error`);
    error.textContent = field.validationMessage;
    error.hidden = field.validity.valid;
    if (field.validity.valid) field.removeAttribute('aria-invalid');
    else field.setAttribute('aria-invalid', 'true');
  };

  requiredFields.forEach((field) => {
    // 標準の吹き出しに加えて、項目の下にもエラーを表示する
    field.addEventListener('invalid', () => {
      setFormStatus('');
      showFieldError(field);
    });
    // 入力中は、すでに表示しているエラーだけを更新する
    field.addEventListener('input', () => {
      updateValidity(field);
      if (field.hasAttribute('aria-invalid')) showFieldError(field);
    });
  });

  // clickは標準の検証より先に発生する（Enterキーでの送信も同じ）
  submitButton.addEventListener('click', () => requiredFields.forEach(updateValidity));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSending) return;

    if (!CONTACT_FORM_ENDPOINT) {
      setFormStatus('現在フォームの送信設定中です。しばらくお待ちください。');
      return;
    }

    isSending = true;
    submitButton.setAttribute('aria-disabled', 'true');
    setFormStatus('送信しています…');
    try {
      const response = await fetch(CONTACT_FORM_ENDPOINT, {
        method: 'POST',
        mode: 'no-cors',
        body: new FormData(form),
      });
      form.reset();
      setFormStatus('送信しました。ありがとうございました。');
    } catch {
      // 入力内容は残し、そのまま送り直せるようにする
      setFormStatus('送信できませんでした。通信環境をご確認のうえ、時間をおいてもう一度お試しください。', true);
    } finally {
      isSending = false;
      submitButton.removeAttribute('aria-disabled');
    }
  });

  submitButton.disabled = false;
})();
