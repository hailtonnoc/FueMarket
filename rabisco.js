// Rabisco vivo (scribble boil): novelo de giz que "ferve" como stop-motion.
// Uso: createScribble(elemento, { color, drawings, seed, holds, onSwap })
// Desenhos pré-renderizados fora da tela; a animação só troca qual imagem aparece.

const HOLDS_PADRAO = [208, 167, 167, 208, 167, 125, 208, 167, 208];   // 5,4,4,5,4,3,5,4,5 quadros a 24 fps

function mulberry32(a) {
    return () => {
        a |= 0; a = a + 0x6D2B79F5 | 0;
        let t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}
const uni = (rng, a, b) => a + (b - a) * rng();
const gauss = rng => {
    const u = 1 - rng(), v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
// interpolação cosseno entre keyframes
function smooth(arr, u) {
    const i = Math.min(arr.length - 2, Math.floor(u)), f = (1 - Math.cos((u - i) * Math.PI)) / 2;
    return arr[i] + (arr[i + 1] - arr[i]) * f;
}

// caminho de uma linha contínua com 12–15 voltas irregulares que cruzam o meio
function makeScribble(seed, R) {
    const rng = mulberry32(seed);
    const L = 12 + Math.floor(rng() * 4), K = L + 2;
    const cx = [], cy = [], r = [], sq = [], rot = [];
    for (let k = 0; k < K; k++) {
        cx.push(gauss(rng) * .22 * R);
        cy.push(gauss(rng) * .20 * R);
        r.push(R * uni(rng, .45, .95));
        sq.push(uni(rng, .70, 1));
        rot.push(uni(rng, 0, Math.PI));
    }
    const th0 = uni(rng, 0, 2 * Math.PI), N = L * 48, pts = [];
    for (let i = 0; i <= N; i++) {
        const u = i / N * L, th = th0 + u * 2 * Math.PI;
        const rr = smooth(r, u) * (1 + .04 * Math.sin(3 * th + seed));
        const x = rr * Math.cos(th), y = rr * Math.sin(th) * smooth(sq, u), a = smooth(rot, u);
        pts.push([smooth(cx, u) + x * Math.cos(a) - y * Math.sin(a), smooth(cy, u) + x * Math.sin(a) + y * Math.cos(a)]);
    }
    // ponta solta: às vezes o fim da linha escapa um pouco para fora do novelo
    if (rng() < .6) {
        const [ex, ey] = pts[pts.length - 1], [px, py] = pts[pts.length - 6];
        const dx = ex - px, dy = ey - py, m = Math.hypot(dx, dy) || 1;
        for (let k = 1; k <= 10; k++) {
            const t = k / 10, curva = Math.sin(t * Math.PI) * .05 * R;
            pts.push([ex + dx / m * t * .28 * R - dy / m * curva, ey + dy / m * t * .28 * R + dx / m * curva]);
        }
    }
    return pts;
}

// textura de papel: pixels aleatórios que "comem" o traço
function grao(ctx) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), img = g.createImageData(64, 64);
    for (let i = 0; i < img.data.length; i += 4) {
        if (Math.random() < .38) img.data[i + 3] = Math.round(255 * (.15 + Math.random() * .15));
    }
    g.putImageData(img, 0, 0);
    return ctx.createPattern(c, 'repeat');
}

function hex(c) {
    const n = parseInt(c.slice(1), 16);
    return [n >> 16, n >> 8 & 255, n & 255];
}
const rgba = (rgb, a) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;

function renderFrame(seed, w, h, dpr, cores, padrao) {
    const c = document.createElement('canvas');
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const ctx = c.getContext('2d');
    const D = Math.min(w, h) * .82, R = D / 2, W = .035 * D;
    const pts = makeScribble(seed, R);
    ctx.setTransform(dpr, 0, 0, dpr, w / 2 * dpr, h / 2 * dpr);
    ctx.lineCap = ctx.lineJoin = 'round';
    const rng = mulberry32(seed * 7 + 3);
    const passada = (cor, alfa, larg, ruido) => {
        ctx.strokeStyle = rgba(cor, alfa); ctx.lineWidth = larg;
        ctx.beginPath();
        pts.forEach(([x, y], i) => {
            const nx = x + (rng() - .5) * 2 * ruido, ny = y + (rng() - .5) * 2 * ruido;
            i ? ctx.lineTo(nx, ny) : ctx.moveTo(nx, ny);
        });
        ctx.stroke();
    };
    for (let p = 0; p < 3; p++) passada(cores.principal, .7, .45 * W, .27 * W);   // 3 passadas: borda irregular
    passada(cores.sombra, .3, .3 * W, .2 * W);                                    // profundidade
    passada(cores.brilho, .4, .2 * W, .25 * W);                                   // brilho do grão
    ctx.setTransform(1, 0, 0, 1, 0, 0);                                         // grão do papel
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = padrao(ctx);
    ctx.fillRect(0, 0, c.width, c.height);
    return c;
}

export function createScribble(el, opts = {}) {
    const cores = {
        principal: hex(opts.color || '#E8823C'),
        sombra: hex(opts.shadow || '#D1741D'),
        brilho: hex(opts.highlight || '#F9A368')
    };
    const N = opts.drawings || 9, holds = opts.holds || HOLDS_PADRAO;
    const seedBase = opts.seed ?? Math.floor(Math.random() * 1e6);
    const parado = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'display:block;width:100%;height:100%';
    el.appendChild(cv);
    const ctx = cv.getContext('2d');

    let frames = [], offs = [], i = 0, giro = 0, vel = 1, timer = null, naTela = true, w = 0, h = 0, dpr = 1;
    function gera() {
        dpr = Math.min(2, window.devicePixelRatio || 1);
        w = el.clientWidth; h = el.clientHeight;
        if (!w || !h) return;
        cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
        const rng = mulberry32(seedBase ^ 0x9e37);
        const D = Math.min(w, h) * .82;
        frames = []; offs = [];
        for (let k = 0; k < N; k++) {
            frames.push(renderFrame(seedBase + k, w, h, dpr, cores, grao));
            offs.push({ dx: uni(rng, -.04, .04) * D, dy: uni(rng, -.03, .03) * D, s: uni(rng, .96, 1.04) });
        }
        mostra();
    }
    function mostra() {
        if (!frames.length) return;
        const f = frames[i], o = offs[i];
        // a cada troca o novelo gira em volta do próprio eixo num ângulo novo,
        // então os mesmos desenhos nunca se repetem do mesmo jeito
        giro = parado ? 0 : giro + (.35 + Math.random() * .3) * 2 * Math.PI;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.translate(cv.width / 2 + o.dx * dpr, cv.height / 2 + o.dy * dpr);
        ctx.rotate(giro);
        ctx.scale(o.s, o.s);
        ctx.drawImage(f, -f.width / 2, -f.height / 2);
        if (opts.onSwap) opts.onSwap(i, giro);
    }
    function agenda() {
        clearTimeout(timer); timer = null;
        if (parado || !naTela || document.hidden || !frames.length) return;
        timer = setTimeout(() => { i = (i + 1) % N; mostra(); agenda(); }, holds[i % holds.length] / vel);
    }
    let rTimer;
    new ResizeObserver(() => { clearTimeout(rTimer); rTimer = setTimeout(() => { gera(); agenda(); }, 120); }).observe(el);
    new IntersectionObserver(e => { naTela = e[0].isIntersecting; agenda(); }).observe(el);
    document.addEventListener('visibilitychange', agenda);
    gera(); agenda();
    return { regenerate: () => { gera(); agenda(); }, velocidade: v => { vel = v; agenda(); } };
}
