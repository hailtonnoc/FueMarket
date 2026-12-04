document.addEventListener('DOMContentLoaded', () => {
    // --- Animação Parceiros Track ---
    // Faixa infinita: duplicamos o conjunto original uma única vez (o CSS anda
    // de translateX(0) até translateX(-50%)), então basta adicionar/remover
    // <img> no HTML — nada aqui precisa ser tocado ao mudar os parceiros.
    const parceirosTrack = document.querySelector('.parceiros-track');
    if (parceirosTrack) {
        const originalImages = Array.from(parceirosTrack.children);
        originalImages.forEach(img => {
            const clone = img.cloneNode(true);
            clone.setAttribute('aria-hidden', 'true');
            parceirosTrack.appendChild(clone);
        });

        const PIXELS_PER_SECOND = 60;

        function setParceirosDuration() {
            const setWidth = parceirosTrack.scrollWidth / 2;
            const duration = setWidth / PIXELS_PER_SECOND;
            parceirosTrack.style.animationDuration = duration + 's';
        }

        const parceirosImgEls = parceirosTrack.querySelectorAll('img');
        const loadPromises = Array.from(parceirosImgEls).map(img => {
            if (img.complete) return Promise.resolve();
            return new Promise(resolve => {
                img.addEventListener('load', resolve, { once: true });
                img.addEventListener('error', resolve, { once: true });
            });
        });

        Promise.all(loadPromises).then(setParceirosDuration);
        window.addEventListener('resize', setParceirosDuration);
    }

    // --- Banner principal: ícones nascem do giz e flutuam ---
    // Cada ícone parte de dentro da faixa laranja (--ex) e desliza até seu lugar,
    // primeiro os mais próximos do giz. Depois flutua devagar, cada um no seu ritmo.
    // Pausa fora da tela e respeita "reduzir movimento".
    const banner = document.querySelector('#banner-hero');
    if (banner) {
        const icons = Array.from(banner.querySelectorAll('.bh-icon'));
        const art = banner.querySelector('.bh-art');
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const state = { icons: icons.length, entered: 0, running: false, frames: 0 };
        window.__bannerHero = state; // estado mínimo para teste automático

        const EDGE = 0.36; // borda do giz, em fração da largura da área de arte
        const params = icons.map((el) => {
            const inArt = art.contains(el);
            const center = inArt ? el.offsetLeft + el.offsetWidth / 2 : 0;
            const ex = inArt ? Math.min(-12, art.clientWidth * EDGE - center) : -art.clientWidth * 0.25;
            el.style.setProperty('--ex', ex.toFixed(1) + 'px');
            return {
                el,
                dist: -ex,
                phase: Math.random() * Math.PI * 2,
                speed: 0.5 + Math.random() * 0.3,
                sway: el.src.includes('polvo') ? 1.5 : 2.5 // graus de balanço
            };
        });

        // Entrada escalonada: o mais perto do giz sai primeiro
        void banner.offsetWidth; // aplica --ex antes de iniciar a transição
        const order = params.slice().sort((a, b) => a.dist - b.dist);
        order.forEach((p, i) => {
            setTimeout(() => {
                p.el.classList.add('is-in');
                state.entered++;
            }, reduceMotion ? 0 : 200 + i * 110);
        });

        // --- Storytelling: cada item ganha um papel depois que todos entraram ---
        // Like: duas cópias formam uma fila de likes subindo (o CSS anima, aqui só criamos).
        const like = banner.querySelector('.bh-like');
        if (like && !reduceMotion) {
            [-1.8].forEach(delay => {
                const copy = like.cloneNode();
                copy.classList.add('bh-like-copy');
                copy.style.animationDelay = delay + 's';
                like.after(copy);
            });
        }
        // A segunda camada só começa no primeiro scroll (e depois da entrada terminar).
        // Até lá, todos os ícones apenas flutuam no lugar.
        state.live = false;
        let entranceDone = false, scrolled = window.scrollY > 0;
        function goLive() {
            if (state.live || !entranceDone || !scrolled) return;
            banner.classList.add('is-live');
            state.live = true;
        }
        window.addEventListener('scroll', function onScroll() {
            scrolled = true;
            window.removeEventListener('scroll', onScroll);
            goLive();
        }, { passive: true });
        setTimeout(() => { entranceDone = true; goLive(); },
            reduceMotion ? 0 : 200 + order.length * 110 + 1400);

        // Foguete: passeia pelo banner quicando nas bordas, com o bico sempre na
        // direção do movimento (o desenho original aponta para cima-direita, -34°).
        // Indo para a esquerda ele é espelhado, para não ficar de cabeça para baixo.
        const rocketEl = banner.querySelector('.bh-foguete');
        const ROCKET_NOSE = -34;
        const rocket = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, flip: 1, started: false };
        state.rocket = rocket;

        function rocketBounds() {
            // área livre em px, relativa à posição de origem do foguete
            const clip = getComputedStyle(art).overflow === 'hidden' ? art : banner;
            const hx = art.offsetLeft + rocketEl.offsetLeft;
            const hy = art.offsetTop + rocketEl.offsetTop;
            const ox = clip === art ? art.offsetLeft : 0;
            const oy = clip === art ? art.offsetTop : 0;
            return {
                minX: ox - hx, maxX: ox + clip.clientWidth - hx - rocketEl.offsetWidth,
                minY: oy - hy, maxY: oy + clip.clientHeight - hy - rocketEl.offsetHeight
            };
        }

        function moveRocket(dt, sec) {
            if (!rocket.started) {
                const speed = banner.clientWidth * 0.07;          // ~100 px/s em 1440px
                const ang = (ROCKET_NOSE * Math.PI) / 180;         // sai na direção em que já aponta
                rocket.vx = Math.cos(ang) * speed;
                rocket.vy = Math.sin(ang) * speed;
                rocket.started = true;
            }
            // curva suave contínua, para não andar só em linha reta
            const turn = Math.sin(sec * 0.45) * 0.35 * dt;
            const c = Math.cos(turn), s = Math.sin(turn);
            [rocket.vx, rocket.vy] = [rocket.vx * c - rocket.vy * s, rocket.vx * s + rocket.vy * c];
            rocket.x += rocket.vx * dt;
            rocket.y += rocket.vy * dt;
            const b = rocketBounds();
            if (rocket.x < b.minX) { rocket.x = b.minX; rocket.vx = Math.abs(rocket.vx); }
            if (rocket.x > b.maxX) { rocket.x = b.maxX; rocket.vx = -Math.abs(rocket.vx); }
            if (rocket.y < b.minY) { rocket.y = b.minY; rocket.vy = Math.abs(rocket.vy); }
            if (rocket.y > b.maxY) { rocket.y = b.maxY; rocket.vy = -Math.abs(rocket.vy); }
            // rotação: vira suave pelo caminho mais curto até alinhar o bico ao movimento
            const flip = rocket.vx < 0 ? -1 : 1;
            const heading = (Math.atan2(rocket.vy, rocket.vx) * 180) / Math.PI;
            // espelhado, o bico aponta para 180° - (-34°); a rotação compensa isso
            const target = flip === 1 ? heading - ROCKET_NOSE : heading - (180 - ROCKET_NOSE);
            if (flip !== rocket.flip) { rocket.flip = flip; rocket.rot = target; }
            let diff = ((target - rocket.rot + 540) % 360) - 180;
            rocket.rot += diff * Math.min(1, dt * 5);
            rocketEl.style.setProperty('--fx', flip);
            rocketEl.style.setProperty('--dx', rocket.x.toFixed(1) + 'px');
            rocketEl.style.setProperty('--dy', rocket.y.toFixed(1) + 'px');
            rocketEl.style.setProperty('--dr', rocket.rot.toFixed(1) + 'deg');
        }

        if (!reduceMotion) {
            let visible = true;
            let last = 0;
            new IntersectionObserver(([entry]) => {
                visible = entry.isIntersecting;
                if (visible && !state.running) { last = 0; requestAnimationFrame(loop); }
            }).observe(banner);

            function loop(t) {
                if (!visible) { state.running = false; return; }
                state.running = true;
                state.frames++;
                const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
                last = t;
                const unit = banner.clientWidth / 300; // amplitude escala com o banner
                const sec = t / 1000;
                for (const p of params) {
                    if (!p.el.classList.contains('is-in')) continue;
                    if (p.el === like && state.live) continue;     // o CSS cuida da fila de likes
                    if (p.el === rocketEl && state.live) { moveRocket(dt, sec); continue; }
                    const isPolvo = p.el.classList.contains('bh-polvo');
                    const isLaptop = p.el.classList.contains('bh-laptop');
                    // tentáculo e notebook flutuam juntos (mesma fase) para a ponta não desalinhar
                    const a = (isPolvo || isLaptop) ? sec * 0.6 + 1 : sec * p.speed + p.phase;
                    let dr = Math.sin(a * 0.8) * (isPolvo || isLaptop ? 0.8 : p.sway);
                    let press = 0;
                    // "digitação": um compasso só. A ponta desce no teclado (giro horário)
                    // e, no mesmo instante, o notebook afunda e treme um pouco.
                    if (state.live && (isPolvo || isLaptop)) {
                        const burst = Math.sqrt(Math.max(0, Math.sin(sec * 1.3)));
                        const tap = burst * Math.pow(Math.max(0, Math.sin(sec * Math.PI * 2 * 4.5)), 3);
                        if (isPolvo) dr += 2.2 * tap;
                        else { dr += 0.9 * tap; press = unit * 0.5 * tap; }
                    }
                    p.el.style.setProperty('--dx', (Math.cos(a * 0.7) * unit * 0.5).toFixed(2) + 'px');
                    p.el.style.setProperty('--dy', (Math.sin(a) * unit * 1.1 + press).toFixed(2) + 'px');
                    p.el.style.setProperty('--dr', dr.toFixed(2) + 'deg');
                }
                requestAnimationFrame(loop);
            }
        }
    }


    // --- Scroll suave para links de navegação ---
    document.querySelectorAll('.menu-list a').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            const targetId = this.getAttribute('href');
            // Só intercepta links âncora (começam com #)
            if (!targetId.startsWith('#')) return;

            e.preventDefault();
            // Se for o link para '#cases', rolar para o banner
            const targetElement = (targetId === '#cases') ? document.querySelector('#banner-hero') : document.querySelector(targetId);

            if (targetElement) {
                targetElement.scrollIntoView({
                    behavior: 'smooth'
                });
            }
        });
    });

    // --- Animação da section issoNaoEObvio ---
    const sectionObvio = document.querySelector('#issoNaoEObvio');
    if (sectionObvio) {
        const observerObvio = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('animate');
                    observerObvio.unobserve(entry.target);
                }
            });
        }, { threshold: 0.3 });

        observerObvio.observe(sectionObvio);
    }

    // --- Serviços Avulsos — auto-collapse on scroll ---
    const avulsosAccordion = document.getElementById('avulsosAccordion');
    if (avulsosAccordion) {
        const avulsoGroups = Array.from(avulsosAccordion.querySelectorAll('.avulso-group'));
        let avulsosAutoPlayed = false;

        const avulsosObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting && !avulsosAutoPlayed) {
                    avulsosAutoPlayed = true;
                    avulsoGroups.forEach((group, i) => {
                        setTimeout(() => {
                            group.classList.add('collapsed');
                            const btn = group.querySelector('.avulso-group-row');
                            if (btn) btn.setAttribute('aria-expanded', 'false');
                            const icon = group.querySelector('.avulso-toggle-icon');
                            if (icon) icon.textContent = '−';
                        }, 1400 + i * 550);
                    });
                }
            });
        }, { threshold: 0.15 });

        avulsosObserver.observe(avulsosAccordion);

        // Manual toggle
        avulsoGroups.forEach(group => {
            const btn = group.querySelector('.avulso-group-row');
            if (!btn) return;
            btn.addEventListener('click', () => {
                const isNowCollapsed = group.classList.toggle('collapsed');
                btn.setAttribute('aria-expanded', String(!isNowCollapsed));
                const icon = group.querySelector('.avulso-toggle-icon');
                if (icon) icon.textContent = isNowCollapsed ? '−' : '×';
            });
        });
    }

    // --- Cases Slider — dados lidos do HTML (#cases-data) ---
    const casesData = Array.from(document.querySelectorAll('#cases-data .case-data')).map(el => ({
        phoneBack:  el.dataset.phoneBack,
        phoneFront: el.dataset.phoneFront,
        backType:   el.dataset.backType || 'phone',
        stat1Val:   el.dataset.stat1Val,
        stat1Lbl:   el.dataset.stat1Lbl,
        stat2Val:   el.dataset.stat2Val,
        stat2Lbl:   el.dataset.stat2Lbl,
        name:       el.dataset.name,
        subtitle:   el.dataset.subtitle,
        trabalho:   Array.from(el.querySelectorAll('.case-data-trabalho li')).map(li => li.textContent),
        resultado:  el.dataset.resultado,
        aumentos:   Array.from(el.querySelectorAll('.case-data-aumentos li')).map(li => li.textContent),
        descricao:  el.dataset.descricao,
        link:       el.dataset.link
    }));

    let currentCaseIndex = 0;
    let isCaseAnimating = false;

    const caseSlide      = document.querySelector('.case-slide');
    const casePhones     = document.querySelector('.case-phones');
    const phoneBack      = document.querySelector('.phone-back');
    const phoneFront     = document.querySelector('.phone-front');
    const statVal1       = document.querySelector('.stat-val-1');
    const statLbl1       = document.querySelector('.stat-lbl-1');
    const statVal2       = document.querySelector('.stat-val-2');
    const statLbl2       = document.querySelector('.stat-lbl-2');
    const clientName     = document.querySelector('.case-client-name');
    const caseSubtitle   = document.querySelector('.case-subtitle');
    const trabalhoList   = document.querySelector('.case-trabalho-list');
    const caseResultado  = document.querySelector('.case-resultado');
    const aumentoList    = document.querySelector('.case-aumento-list');
    const caseDescricao  = document.querySelector('.case-descricao');
    const caseLink       = document.querySelector('.case-link');
    const statsCard      = document.querySelector('.case-stats-card');
    const centerCol      = document.querySelector('.case-center-col');
    const rightCol       = document.querySelector('.case-right-col');
    const arrowPrev      = document.querySelector('.case-arrow-prev');
    const arrowNext      = document.querySelector('.case-arrow-next');

    function populateCase(data) {
        phoneBack.src        = data.phoneBack;
        phoneFront.src       = data.phoneFront;
        casePhones.classList.toggle('notebook-case', data.backType === 'notebook');
        statVal1.textContent = data.stat1Val;
        statLbl1.textContent = data.stat1Lbl;
        statVal2.textContent = data.stat2Val;
        statLbl2.textContent = data.stat2Lbl;
        clientName.textContent  = data.name;
        caseSubtitle.textContent = data.subtitle;
        trabalhoList.innerHTML  = data.trabalho.map(t => `<li>${t}</li>`).join('');
        caseResultado.textContent = data.resultado;
        aumentoList.innerHTML   = data.aumentos.map(a => `<li>${a}</li>`).join('');
        caseDescricao.textContent = data.descricao;
        caseLink.href = data.link;
    }

    function playCaseAnim() {
        // Remove animation classes e força reflow para reiniciar
        phoneBack.classList.remove('entering');
        phoneFront.classList.remove('entering');
        statsCard.classList.remove('rising');
        centerCol.classList.remove('rising');
        rightCol.classList.remove('rising');

        void phoneBack.offsetWidth; // força reflow

        phoneBack.classList.add('entering');
        phoneFront.classList.add('entering');
        statsCard.classList.add('rising');
        centerCol.classList.add('rising');
        rightCol.classList.add('rising');
    }

    function showCase(index) {
        if (isCaseAnimating) return;
        isCaseAnimating = true;
        currentCaseIndex = ((index % casesData.length) + casesData.length) % casesData.length;
        populateCase(casesData[currentCaseIndex]);
        playCaseAnim();
        setTimeout(() => { isCaseAnimating = false; }, 1500);
    }

    const casesSection = document.getElementById('cases');
    if (casesSection && caseSlide) {
        populateCase(casesData[0]);

        let casesEnteredOnce = false;
        const casesObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    arrowPrev.classList.add('visible');
                    arrowNext.classList.add('visible');
                    if (!casesEnteredOnce) {
                        casesEnteredOnce = true;
                        playCaseAnim();
                    }
                } else {
                    arrowPrev.classList.remove('visible');
                    arrowNext.classList.remove('visible');
                }
            });
        }, { threshold: 0.2 });

        casesObserver.observe(casesSection);

        arrowPrev.addEventListener('click', () => showCase(currentCaseIndex - 1));
        arrowNext.addEventListener('click', () => showCase(currentCaseIndex + 1));
    }

    // --- Menu Mobile Toggle ---
    const mobileMenuToggle = document.querySelector('.mobile-menu-toggle');
    const menu = document.querySelector('.menu');

    if (mobileMenuToggle && menu) {
        mobileMenuToggle.addEventListener('click', () => {
            menu.classList.toggle('active');
            if (menu.classList.contains('active')) {
                mobileMenuToggle.innerHTML = '&#10005;'; // X
            } else {
                mobileMenuToggle.innerHTML = '&#9776;'; // Hamburger
            }
        });

        const menuLinks = menu.querySelectorAll('a');
        menuLinks.forEach(link => {
            link.addEventListener('click', () => {
                menu.classList.remove('active');
                mobileMenuToggle.innerHTML = '&#9776;';
            });
        });
    }

    document.querySelectorAll('.fb-audio-btn').forEach(btn => {
        const audioId = btn.dataset.audio;
        const audio = document.getElementById(audioId);
        if (!audio) return;
        const progressEl = document.getElementById('progress-' + audioId.split('-')[1]);
        const timeEl = document.getElementById('time-' + audioId.split('-')[1]);
        const iconPlay = btn.querySelector('.icon-play');
        const iconPause = btn.querySelector('.icon-pause');

        btn.addEventListener('click', () => {
            if (audio.paused) {
                document.querySelectorAll('audio').forEach(a => { if (a !== audio) a.pause(); });
                audio.play();
                iconPlay.style.display = 'none';
                iconPause.style.display = '';
            } else {
                audio.pause();
                iconPlay.style.display = '';
                iconPause.style.display = 'none';
            }
        });

        audio.addEventListener('timeupdate', () => {
            if (!audio.duration) return;
            const pct = (audio.currentTime / audio.duration) * 100;
            if (progressEl) progressEl.style.width = pct + '%';
            if (timeEl) {
                const m = Math.floor(audio.currentTime / 60);
                const s = Math.floor(audio.currentTime % 60).toString().padStart(2, '0');
                timeEl.textContent = m + ':' + s;
            }
        });

        audio.addEventListener('ended', () => {
            iconPlay.style.display = '';
            iconPause.style.display = 'none';
            if (progressEl) progressEl.style.width = '0%';
            if (timeEl) timeEl.textContent = '0:00';
        });
    });

});

// === WhatsApp Floating Button ===
(function () {
    const btn = document.getElementById('wppFloat');
    if (!btn) return;

    let initialWindowOpen = true;

    btn.classList.add('expanded');
    setTimeout(function () {
        initialWindowOpen = false;
        if (!btn.dataset.contactActive) {
            btn.classList.remove('expanded');
        }
    }, 3000);

    const contactSection = document.getElementById('contact');
    if (contactSection) {
        const contactObserver = new IntersectionObserver(function (entries) {
            if (entries[0].isIntersecting) {
                btn.dataset.contactActive = '1';
                btn.classList.add('expanded');
            } else {
                delete btn.dataset.contactActive;
                if (!initialWindowOpen) {
                    btn.classList.remove('expanded');
                }
            }
        }, { threshold: 0.1 });
        contactObserver.observe(contactSection);
    }
})();