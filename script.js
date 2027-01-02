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

        // --- Celular: a arte se abre em duas faixas e os textos entram no vão ---
        // Corte entre a fileira do megafone e a do notebook. O texto preto fica em cima
        // do laranja, os dois no branco. Cada faixa mostra o seu trecho do giz e os
        // ícones de baixo descem junto.
        const mq = window.matchMedia('(max-width: 768px)');
        const lead = banner.querySelector('.bh-lead');
        const tagline = banner.querySelector('.seo-tagline');
        const smile = banner.querySelector('.bh-smile');
        const CUT = 63.5;                   // % da altura da arte
        const GAP_PAD = 22;                 // respiro acima e abaixo dos textos (px)
        const TEXT_GAP = 14;                // entre o texto preto e o laranja (px)
        const FADE_ABOVE = 16, FADE_BELOW = 26; // giz desbotando antes e depois do vão (px)
        let slices = null;
        function layoutArt() {
            const artIcons = art.querySelectorAll('.bh-icon');
            if (!mq.matches) {
                banner.classList.remove('bh-split');
                art.style.height = '';
                artIcons.forEach(el => { el.style.top = ''; });
                [lead, tagline, smile].forEach(el => { el.style.top = ''; el.style.width = ''; });
                if (slices) { slices.forEach(d => d.remove()); slices = null; }
                return;
            }
            banner.classList.add('bh-split');
            const h0 = art.clientWidth * 1890 / 1360;
            const tw = banner.clientWidth * 0.86;
            lead.style.width = tagline.style.width = tw + 'px';
            const gap = GAP_PAD * 2 + lead.offsetHeight + TEXT_GAP + tagline.offsetHeight;
            const cut = CUT / 100 * h0;
            artIcons.forEach(el => {
                const t = parseFloat(el.style.getPropertyValue('--t')) / 100 * h0;
                el.style.top = (t + (t + el.offsetHeight / 2 < cut ? 0 : gap)) + 'px';
            });
            art.style.height = (h0 + gap) + 'px';
            if (!slices) slices = [0, 1].map(i => {
                const d = document.createElement('div');
                d.className = 'bh-slice';
                art.prepend(d);
                return d;
            });
            // [início no giz, fim no giz, deslocamento, desbote em cima, desbote embaixo]
            [[0, cut, 0, 0, FADE_ABOVE], [cut, h0, gap, FADE_BELOW, 0]].forEach(([a, b, o, ft, fb], i) => {
                const d = slices[i].style;
                d.top = (a + o) + 'px';
                d.height = (b - a) + 'px';
                d.backgroundSize = `100% ${h0}px`;
                d.backgroundPosition = `0 ${-a}px`;
                d.webkitMaskImage = d.maskImage =
                    `linear-gradient(transparent, #000 ${ft}px, #000 calc(100% - ${fb}px), transparent)`;
            });
            const top = art.offsetTop + cut + GAP_PAD;
            lead.style.top = top + 'px';
            tagline.style.top = (top + lead.offsetHeight + TEXT_GAP) + 'px';
            smile.style.top = (art.offsetTop + h0 * 0.47) + 'px';
        }
        layoutArt();
        let layoutQueued = false;
        const queueLayout = () => {
            if (layoutQueued) return;
            layoutQueued = true;
            requestAnimationFrame(() => { layoutQueued = false; layoutArt(); });
        };
        window.addEventListener('resize', queueLayout);
        if (document.fonts) document.fonts.ready.then(queueLayout);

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

        // Foguete: decola do ninho numa diagonal para a direita e some pelo topo; menor,
        // dá duas voltas no planetinha (o círculo escuro); desce pela lateral direita,
        // passa sob o texto e acima do "O que fazemos?" e sai pela esquerda; renasce dos
        // rabiscos de giz crescendo até o ninho, descansa flutuando e recomeça.
        // Em voo ele vira um elemento da página (fora do banner) para poder sair dele
        // e passar sobre o cabeçalho. O bico segue a direção do movimento, mas o corpo
        // fica sempre inclinado para a direita (o desenho aponta para -34°).
        // No celular a rota é curta: decola, dá as voltas no planeta e renasce do giz.
        const rocketEl = banner.querySelector('.bh-foguete');
        const pill = document.querySelector('#suaPersonalidade .qstFraco');
        const ROCKET_NOSE = -34;
        const rocket = { x: 0, y: 0, rot: 0, flip: 1, s: 1, dist: 0, phase: -1, legs: null, wait: 0, laps: 0, flyer: null };
        state.rocket = rocket;

        // medidas lidas só quando o tamanho muda: ler layout a cada quadro, depois de
        // escrever estilos, força o navegador a recalcular a página inteira
        const size = { bw: 0, v: 0, rw: 0, rh: 0 };
        const measure = () => {
            size.bw = banner.clientWidth;
            size.v = Math.max(size.bw, 700);                             // no celular não fica lento demais
            size.rw = rocketEl.offsetWidth;
            size.rh = rocketEl.offsetHeight;
        };
        measure();
        new ResizeObserver(measure).observe(banner);
        const docRect = (el) => {
            const r = el.getBoundingClientRect();
            return { l: r.left + scrollX, t: r.top + scrollY, r: r.right + scrollX, b: r.bottom + scrollY, w: r.width, h: r.height };
        };

        // curva suave (Catmull-Rom) pelos pontos, amostrada por distância
        function buildPath(pts) {
            const out = [];
            const P = [pts[0], ...pts, pts[pts.length - 1]];
            for (let i = 1; i < P.length - 2; i++) {
                const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
                for (let k = 0; k < 24; k++) {
                    const t = k / 24, t2 = t * t, t3 = t2 * t;
                    const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
                    out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
                }
            }
            out.push(pts[pts.length - 1]);
            let len = 0;
            out[0].d = 0;
            for (let i = 1; i < out.length; i++) { len += Math.hypot(out[i].x - out[i - 1].x, out[i].y - out[i - 1].y); out[i].d = len; }
            return { pts: out, len };
        }
        function pointAt(path, d) {
            const p = path.pts;
            // a distância só cresce: continua a busca de onde parou no quadro anterior
            let i = path.cursor || 1;
            if (p[i - 1].d > d) i = 1;
            while (i < p.length - 1 && p[i].d < d) i++;
            path.cursor = i;
            const a = p[i - 1], b = p[i], k = (d - a.d) / ((b.d - a.d) || 1);
            return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, vx: b.x - a.x, vy: b.y - a.y };
        }

        // Um ciclo do foguete, medido na página atual. Cada etapa tem trajeto, velocidade
        // (fração da largura do banner por segundo), tamanho no início e no fim e pausa depois.
        function planCycle() {
            const b = docRect(banner);
            const w = rocketEl.offsetWidth, h = rocketEl.offsetHeight;
            const r = docRect(rocketEl);
            const hx = (r.l + r.r) / 2, hy = (r.t + r.b) / 2;
            // onde começa de fato o texto da linha cinza do topo (não a caixa do h1)
            const title = banner.querySelector('h1');
            const rg = document.createRange(); rg.selectNodeContents(title);
            const tl = rg.getBoundingClientRect().left + scrollX;
            const tb = docRect(title).b;
            const topY = Math.min(b.t - 140, scrollY - h * 1.2);        // acima da tela
            const mobile = mq.matches;

            // decolagem: diagonal do ninho até sumir pelo topo, antes do começo da linha cinza
            const k = mobile ? 0.75 : (tl - w * 0.62 - hx) / (hy - tb);
            const launch = [{ x: hx, y: hy }, { x: hx + k * (hy - topY), y: topY }];

            // duas voltas no equador do planetinha: uma elipse inclinada em volta do centro
            // do círculo. Na metade da frente o foguete passa por cima do planeta; na de
            // trás some atrás dele. Começa e termina escondido (atrás do planeta / fora da tela).
            const c = docRect(banner.querySelector('.bh-circle'));
            const pcx = c.l + c.w * 825 / 800, pcy = c.t, R = c.w * 532 / 800;
            const tilt = 45 * Math.PI / 180;
            const ux = -Math.cos(tilt), uy = Math.sin(tilt);            // eixo maior, para a esquerda-baixo
            const vx = Math.sin(tilt), vy = Math.cos(tilt);             // eixo menor, para a frente (baixo)
            const rx = R * 1.2, ry = R * 0.34;
            const orbit = [];
            for (let i = 0; i <= 200; i++) {
                const t = Math.PI * (1.5 + 3.5 * i / 200);              // trás → frente → ... → ponta direita
                const a = rx * Math.cos(t), e = ry * Math.sin(t);
                orbit.push({ x: pcx + a * ux + e * vx, y: pcy + a * uy + e * vy });
            }
            const planet = { x: pcx, y: pcy, R, vx, vy };

            // renasce dos rabiscos: surge pequeno no giz da esquerda e cresce até o ninho
            const emerge = [{ x: b.l - w * 0.3, y: hy + h * 0.75 }, { x: b.l + b.w * 0.12, y: hy + h * 0.35 }, { x: hx, y: hy }];
            const legEmerge = { path: buildPath(emerge), speed: 0.12, s0: 0.3, s1: 1, emerge: true, pause: 0 };
            const legLaunch = { path: buildPath(launch), speed: 0.16, s0: 1, s1: 1, pause: 0.6 };
            if (mobile) return [
                legLaunch,
                { path: buildPath(orbit), speed: 0.24, s0: 0.55, s1: 0.55, under: true, planet, pause: 1.0 },
                legEmerge
            ];

            // volta pelo lado: desce rente à borda direita, passa sob o texto e acima do
            // "O que fazemos?" e sai pela esquerda, por baixo dos desenhos
            const tag = docRect(banner.querySelector('.seo-tagline'));
            const pr = pill ? docRect(pill) : { l: b.l + b.w * 0.43, r: b.l + b.w * 0.57, t: b.b + 60 };
            const sh = h * 0.6;
            const under = b.b + sh * 0.75;                               // abaixo do banner, acima do título da seção
            const side = [
                orbit[orbit.length - 1],
                { x: b.r - w * 0.07, y: tag.t },
                { x: b.r - b.w * 0.08, y: tag.b + sh * 0.65 },
                { x: pr.r + w * 0.4, y: pr.t - sh * 0.7 },
                { x: pr.l - w * 0.3, y: pr.t - sh * 0.7 },
                { x: pr.l - w * 0.9, y: under },
                { x: b.l + b.w * 0.15, y: under },
                { x: b.l - w, y: under }
            ];

            return [
                legLaunch,
                { path: buildPath(orbit), speed: 0.24, s0: 0.55, s1: 0.55, under: true, planet, pause: 0 },
                { path: buildPath(side), speed: 0.27, s0: 0.55, s1: 0.6, pause: 1.0 },
                legEmerge
            ];
        }

        // devolve true enquanto o foguete está em voo (o original fica escondido)
        function moveRocket(dt) {
            if (!rocket.flyer) {
                const f = rocketEl.cloneNode();
                f.className = 'bh-flyer';
                f.removeAttribute('style');
                f.setAttribute('aria-hidden', 'true');
                f.style.display = 'none';                                // só aparece já no ninho
                document.body.appendChild(f);
                rocket.flyer = f;
            }
            const f = rocket.flyer;
            if (rocket.wait > 0) {                                       // pausa (fora da tela ou no ninho)
                rocket.wait -= dt;
                if (rocket.wait > 0) return rocket.phase >= 0;
                if (rocket.phase < 0) rocket.legs = planCycle();         // nova decolagem
                rocket.phase++;
                rocket.dist = 0;
                if (rocket.phase >= rocket.legs.length) {               // pousou: descansa flutuando
                    rocket.phase = -1; rocket.laps++;
                    rocket.wait = 3.5;                                   // descanso no ninho
                    f.style.display = 'none';
                    rocketEl.style.visibility = '';
                    return false;
                }
                if (rocket.phase === 0) { f.style.display = ''; rocketEl.style.visibility = 'hidden'; rocket.rot = 0; rocket.flip = 1; rocket.lastFlip = 1; }
            }
            if (rocket.phase < 0) { rocket.wait = 0.001; return false; }  // primeira decolagem
            const leg = rocket.legs[rocket.phase];
            rocket.dist += size.v * leg.speed * dt;
            const u = Math.min(1, rocket.dist / leg.path.len);
            const p = pointAt(leg.path, rocket.dist);
            rocket.x = p.x; rocket.y = p.y;
            rocket.s = leg.s0 + (leg.s1 - leg.s0) * (leg.emerge ? 1 - Math.pow(1 - u, 2) : u);
            const speed = Math.hypot(p.vx, p.vy);
            if (speed > 0) {
                // o bico vai sempre para o lado do movimento; na subida/descida quase
                // vertical mantém o lado atual (não pisca nas curvas)
                if (p.vx < -0.3 * speed) rocket.flip = -1;
                else if (p.vx > 0.3 * speed) rocket.flip = 1;
                let heading = (Math.atan2(p.vy, p.vx) * 180) / Math.PI;
                // indo para a direita, o corpo fica sempre na diagonal
                if (rocket.flip === 1 && !leg.under) heading = Math.max(-62, Math.min(-28, heading));
                let target = rocket.flip === 1 ? heading - ROCKET_NOSE : heading - (180 - ROCKET_NOSE);
                if (leg.emerge && u > 0.6) target *= (1 - u) / 0.4;     // chega no ninho na pose original
                if (rocket.lastFlip !== rocket.flip) { rocket.lastFlip = rocket.flip; rocket.rot = target; }
                const diff = ((target - rocket.rot + 540) % 360) - 180;
                rocket.rot += diff * Math.min(1, dt * 6);
            }
            const w = size.rw, h = size.rh;
            f.style.width = w + 'px';
            f.style.zIndex = leg.under ? '999' : '';                     // nas voltas passa atrás do cabeçalho
            let op = leg.emerge ? Math.min(1, u / 0.35) : 1;
            if (leg.planet) {                                            // atrás do planeta: some
                const pl = leg.planet, dx = rocket.x - pl.x, dy = rocket.y - pl.y;
                const behind = dx * pl.vx + dy * pl.vy < 0;
                if (behind) op = Math.max(0, Math.min(1, (Math.hypot(dx, dy) - pl.R) / (w * 0.25)));
            }
            f.style.opacity = op < 1 ? op.toFixed(2) : '';
            f.style.filter = leg.emerge && u < 0.35 ? `blur(${(4 * (1 - u / 0.35)).toFixed(1)}px)` : '';
            f.style.transform = `translate(${(rocket.x - w / 2).toFixed(1)}px, ${(rocket.y - h / 2).toFixed(1)}px) rotate(${rocket.rot.toFixed(1)}deg) scale(${(rocket.s * rocket.flip).toFixed(3)}, ${rocket.s.toFixed(3)})`;
            if (u >= 1) rocket.wait = leg.pause || 0.001;
            return true;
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
                const unit = size.bw / 300; // amplitude escala com o banner
                const sec = t / 1000;
                for (const p of params) {
                    if (!p.el.classList.contains('is-in')) continue;
                    if (p.el === like && state.live) continue;     // o CSS cuida da fila de likes
                    if (p.el === rocketEl && state.live && moveRocket(dt)) continue;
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
        link:       el.dataset.link,
        altBack:    el.dataset.altBack,
        altFront:   el.dataset.altFront,
        aumentoTitulo: el.dataset.aumentoTitulo || 'Aumento de:'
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
    const aumentoTitulo  = document.querySelector('.case-aumento-header .case-col-title');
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
        phoneBack.alt        = data.altBack || (data.backType === 'notebook' ? 'Site da ' : 'Instagram da ') + data.name;
        phoneFront.alt       = data.altFront || 'Instagram da ' + data.name;
        casePhones.classList.toggle('notebook-case', data.backType === 'notebook');
        casePhones.classList.toggle('card-case', data.backType === 'card');
        statsCard.style.display = data.stat1Val ? '' : 'none';         // sem número medido, sem placar
        aumentoTitulo.textContent = data.aumentoTitulo;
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
        const temPerfil = data.link && data.link !== '#';
        caseLink.href = temPerfil ? data.link : '#';
        caseLink.style.display = temPerfil ? '' : 'none';   // case sem perfil não mostra link morto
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

    // Troca de case: os mocks saem no sentido da navegação, as imagens novas
    // já carregadas entram do lado oposto; só translate/opacity (a rotação do CSS fica intacta)
    const preload = src => { const im = new Image(); im.src = src; return im.decode().catch(() => {}); };
    const EASE_OUT = 'cubic-bezier(.22, 1, .36, 1)';
    function showCase(index, dir = 1) {
        if (isCaseAnimating) return;
        isCaseAnimating = true;
        currentCaseIndex = ((index % casesData.length) + casesData.length) % casesData.length;
        const data = casesData[currentCaseIndex];
        const phones = [phoneBack, phoneFront], info = [statsCard, centerCol, rightCol];
        const out = [
            ...phones.map((el, i) => el.animate(
                { translate: ['0 0', `${-dir * 70}px 0`], opacity: [1, 0] },
                { duration: 380, delay: i * 50, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' })),
            ...info.map((el, i) => el.animate(
                { translate: ['0 0', '0 -10px'], opacity: [1, 0] },
                { duration: 280, delay: i * 40, easing: 'ease-in', fill: 'forwards' }))
        ];
        const ready = Promise.all([preload(data.phoneBack), preload(data.phoneFront)]);
        Promise.all([ready, ...out.map(a => a.finished)]).then(() => {
            populateCase(data);
            const enter = [
                ...phones.map((el, i) => el.animate(
                    { translate: [`${dir * 90}px 0`, '0 0'], opacity: [0, 1] },
                    { duration: 700, delay: i * 90, easing: EASE_OUT, fill: 'backwards' })),
                ...info.map((el, i) => el.animate(
                    { translate: ['0 18px', '0 0'], opacity: [0, 1] },
                    { duration: 520, delay: 180 + i * 80, easing: EASE_OUT, fill: 'backwards' }))
            ];
            out.forEach(a => a.cancel());
            Promise.all(enter.map(a => a.finished)).then(() => { isCaseAnimating = false; });
        });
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

        arrowPrev.addEventListener('click', () => showCase(currentCaseIndex - 1, -1));
        arrowNext.addEventListener('click', () => showCase(currentCaseIndex + 1, 1));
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

// --- Pacotes (serviços): a mensagem do WhatsApp é montada a partir do próprio card,
//     assim o que o cliente leu é o que ele envia, mesmo que o card mude ---
document.querySelectorAll('.pacote-card').forEach(card => {
    const btn = card.querySelector('.pacote-btn');
    if (!btn) return;
    const txt = el => el.textContent.replace(/\s+/g, ' ').trim();
    const nome = txt(card.querySelector('.pacote-nome'));
    const preco = card.querySelector('.pacote-preco:not(.pacote-preco-oculto)');
    const pequeno = preco && preco.querySelector('small');
    const valor = preco ? (pequeno ? txt(pequeno) + ' ' + txt(preco).slice(txt(pequeno).length).trim() : txt(preco)) : '';
    const itens = [...card.querySelectorAll('.pacote-itens li')].map(li => {
        const rotulo = txt(li.querySelector('span')), dado = txt(li.querySelector('strong'));
        return '• ' + rotulo + (dado === '+' ? ' +' : ': ' + dado);
    });
    const texto = 'Olá! Tenho interesse no pacote *' + nome + '*' + (valor ? ' (' + valor + ')' : '') + ':\n'
                + itens.join('\n') + '\nPode me passar mais informações?';
    btn.href = btn.href.split('?')[0] + '?text=' + encodeURIComponent(texto);
});
