// Nova index: busca digitada, foguete solto e rabisco vivo.
// Estado mínimo exposto em window.__lt para teste automático.
(() => {
    const state = window.__lt = Object.assign(window.__lt || {}, { busca: '', buscas: 0, foguete: null, luz: '' });

    // ---------- busca digitada letra a letra ----------
    const BUSCAS = [
        'Marketing digital', 'Social media em SP', 'Gestão de redes sociais', 'Criação de conteúdo',
        'Identidade visual', 'Tráfego pago', 'Posicionamento de marca', 'Site institucional', 'Plano de marketing'
    ];
    // cada busca acende o bloco que responde a ela
    const RESPOSTA = {
        'Marketing digital': 'mundo', 'Posicionamento de marca': 'mundo',
        'Criação de conteúdo': 'port', 'Identidade visual': 'port', 'Site institucional': 'port',
        'Tráfego pago': 'prop', 'Plano de marketing': 'prop',
        'Social media em SP': 'fale', 'Gestão de redes sociais': 'fale'
    };
    const pagina = document.querySelector('.lt-page');
    function acende(bloco) {
        state.luz = bloco;
        if (bloco) pagina.dataset.luz = bloco; else delete pagina.dataset.luz;
        document.dispatchEvent(new CustomEvent('lt:luz', { detail: bloco }));
    }
    const search = document.querySelector('.lt-search');
    const out = search && search.querySelector('.lt-s-text');
    const wait = ms => new Promise(r => setTimeout(r, ms));
    async function digita() {
        for (let i = 1; ; i = (i + 1) % BUSCAS.length) {
            const palavra = BUSCAS[i];
            for (let n = out.textContent.length; n > 0; n--) {          // apaga a anterior
                out.textContent = out.textContent.slice(0, -1);
                await wait(28);
            }
            await wait(260);
            for (let n = 1; n <= palavra.length; n++) {                 // digita a nova
                out.textContent = palavra.slice(0, n);
                state.busca = out.textContent;
                await wait(70 + Math.random() * 60);
            }
            state.buscas++;
            search.classList.add('is-done');                         // lupa, texto e micro piscam 3 s
            acende(RESPOSTA[palavra] || '');                          // e a resposta acende
            await wait(3000);
            search.classList.remove('is-done');
            acende('');
            await wait(250);
        }
    }
    if (out) wait(2200).then(digita);

    // ---------- foguete: sai do ninho e rebate nos cantos da página (rola junto com ela) ----------
    const ninho = document.querySelector('.lt-foguete');
    const NARIZ = -34;                       // ângulo para onde o bico aponta na imagem
    const VEL = 95;                          // px/s
    function lanca() {
        const r = ninho.getBoundingClientRect();
        const f = ninho.cloneNode();
        f.className = 'lt-voo';
        f.style.width = r.width + 'px';
        document.body.appendChild(f);
        ninho.style.visibility = 'hidden';
        const a0 = NARIZ * Math.PI / 180;
        const s = { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, vx: Math.cos(a0) * VEL, vy: Math.sin(a0) * VEL, rot: 0 };
        state.foguete = s;
        let t0 = performance.now();
        function passo(t) {
            const dt = Math.min(.05, (t - t0) / 1000); t0 = t;
            const lt = document.querySelector('.lt');
            const W = document.documentElement.clientWidth, H = lt.offsetTop + lt.offsetHeight;
            s.x += s.vx * dt; s.y += s.vy * dt;
            if (s.x < 0) { s.x = 0; s.vx = Math.abs(s.vx); }
            if (s.x + s.w > W) { s.x = W - s.w; s.vx = -Math.abs(s.vx); }
            if (s.y < 0) { s.y = 0; s.vy = Math.abs(s.vy); }
            if (s.y + s.h > H) { s.y = H - s.h; s.vy = -Math.abs(s.vy); }
            // bico segue a direção do voo, virando suave depois de cada rebote
            const alvo = Math.atan2(s.vy, s.vx) * 180 / Math.PI - NARIZ;
            let d = ((alvo - s.rot) % 360 + 540) % 360 - 180;
            s.rot += d * Math.min(1, dt * 5);
            f.style.transform = `translate(${s.x}px, ${s.y}px) rotate(${s.rot}deg)`;
            requestAnimationFrame(passo);
        }
        requestAnimationFrame(passo);
    }
    if (ninho) {
        if (ninho.complete) setTimeout(lanca, 1400);
        else ninho.addEventListener('load', () => setTimeout(lanca, 1400), { once: true });
    }

})();
