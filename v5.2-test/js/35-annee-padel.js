/* PadelPulse v5.2 : « Ton année padel » (bilan de l'année façon Wrapped)
 *
 * - En décembre (année en cours) et en janvier (année précédente), une carte apparaît en haut de
 *   l'accueil dès 3 matchs dans l'année. Toujours accessible ensuite depuis les Réglages.
 * - Écrans plein écran qui défilent d'une touche (droite = suivant, gauche = précédent) :
 *   matchs, victoires et meilleure série, mois le plus actif, partenaire n°1, club, adversaires,
 *   cours et conseils, puis un récapitulatif à partager en image (prénoms seulement).
 * - Tout est calculé dans l'app, hors ligne. Les filtres de l'accueil ne s'appliquent pas :
 *   c'est toute l'année.
 */
(function () {
    const GENERIC = /^(coéquipier|coequipier|partenaire|teamgenoot|partner|adversaires?( ?\d)?|tegenstanders?( ?\d)?)$/i;
    const MONTHS = {
        fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
        nl: ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december']
    };
    const MIN = 3;
    function esc(s) { return ppEsc(String(s == null ? '' : s)); }
    function ts(m) { return window.ppTsOf ? ppTsOf(m) : (m.timestamp || 0); }
    function realName(n) { n = (n || '').trim(); return n && !GENERIC.test(n) ? n : ''; }
    function first(n) { n = (n || '').trim(); return n ? n.split(/\s+/)[0] : ''; }
    function pct(w, t) { return t ? Math.round(w / t * 100) : 0; }
    function nM(n) { return ppL(n + ' match' + (n > 1 ? 's' : ''), n + ' ' + (n > 1 ? 'matchen' : 'match')); }

    function featuredYear() {
        const d = new Date();
        return d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear();
    }
    function yearMatches(y) { return matches.filter(function (m) { return new Date(ts(m)).getFullYear() === y; }); }
    function tsOfFr(s) { const p = (s || '').split('/'); return p.length === 3 ? new Date(+p[2], +p[1] - 1, +p[0]).getTime() : 0; }

    // ---------- Calcul ----------
    function compute(y) {
        const list = yearMatches(y);
        const S = { year: y, n: list.length };
        S.wins = list.filter(function (m) { return m.result === 'VICTOIRE'; }).length;
        S.losses = list.filter(function (m) { return m.result === 'DÉFAITE'; }).length;
        S.rate = pct(S.wins, S.n);
        S.comp = list.filter(function (m) { return m.type === 'competition'; }).length;
        S.streak = window.ppBestStreak ? ppBestStreak(list) : 0;
        // Mois le plus actif
        const months = new Array(12).fill(0);
        list.forEach(function (m) { months[new Date(ts(m)).getMonth()]++; });
        S.monthIdx = months.indexOf(Math.max.apply(null, months));
        S.monthN = months[S.monthIdx];
        S.months = months;
        S.daysPlayed = Object.keys(list.reduce(function (a, m) { a[new Date(ts(m)).toDateString()] = 1; return a; }, {})).length;
        // Partenaires
        const P = {};
        list.forEach(function (m) {
            const p = realName(m.partner);
            if (!p) return;
            const k = p.toLowerCase();
            if (!P[k]) P[k] = { name: p, t: 0, w: 0 };
            P[k].t++; if (m.result === 'VICTOIRE') P[k].w++;
        });
        const pl = Object.values(P);
        S.partners = pl.length;
        S.topPartner = pl.slice().sort(function (a, b) { return b.t - a.t || b.w - a.w; })[0] || null;
        S.bestDuo = pl.filter(function (p) { return p.t >= 3; }).sort(function (a, b) { return pct(b.w, b.t) - pct(a.w, a.t) || b.t - a.t; })[0] || null;
        // Clubs
        const C = {};
        list.forEach(function (m) {
            const c = (m.location || '').trim();
            if (!c) return;
            const k = c.toLowerCase();
            if (!C[k]) C[k] = { name: c, t: 0, w: 0 };
            C[k].t++; if (m.result === 'VICTOIRE') C[k].w++;
        });
        const cl = Object.values(C);
        S.clubs = cl.length;
        S.topClub = cl.slice().sort(function (a, b) { return b.t - a.t; })[0] || null;
        // Adversaires
        const O = {};
        list.forEach(function (m) {
            oppNamesOf(m).forEach(function (o) {
                o = realName(o);
                if (!o || /^(adversaires?|tegenstanders?)( ?\d)?$/i.test(o)) return;
                const k = normName(o);
                if (!O[k]) O[k] = { name: o, t: 0, w: 0, l: 0 };
                O[k].t++;
                if (m.result === 'VICTOIRE') O[k].w++;
                if (m.result === 'DÉFAITE') O[k].l++;
            });
        });
        const ol = Object.values(O);
        S.opponents = ol.length;
        S.topOpp = ol.slice().sort(function (a, b) { return b.t - a.t; })[0] || null;
        S.nemesis = ol.filter(function (o) { return o.l >= 2 && o.l > o.w; }).sort(function (a, b) { return b.l - a.l || a.w - b.w; })[0] || null;
        // Cours et conseils
        S.lessons = (typeof lessons !== 'undefined' ? lessons : []).filter(function (l) {
            const t = l.timestamp || tsOfFr(l.date);
            return t && new Date(t).getFullYear() === y;
        }).length;
        const tips = window.ppGetTips ? ppGetTips().filter(function (t) { return t.ts && new Date(t.ts).getFullYear() === y; }) : [];
        S.tips = tips.length;
        S.tipsDone = tips.filter(function (t) { return t.status === 'done'; }).length;
        return S;
    }

    // ---------- Écrans ----------
    function big(v, unit) { return '<div class="pp-yr-big">' + esc(v) + (unit ? '<span>' + esc(unit) + '</span>' : '') + '</div>'; }
    function slides(S) {
        const out = [];
        const M = MONTHS[window.PP_LANG === 'nl' ? 'nl' : 'fr'];
        out.push({ c: 'is-blue', h:
            '<p class="pp-yr-kicker">PadelPulse</p><h2 class="pp-yr-title">' + esc(ppL('Ton année padel', 'Jouw padeljaar')) + '</h2>' + big(S.year) +
            '<p class="pp-yr-text">' + esc(ppL('On fait le bilan ? Touche l’écran pour avancer.', 'Tijd voor de balans? Tik op het scherm om verder te gaan.')) + '</p>' });
        out.push({ c: 'is-terra', h:
            '<p class="pp-yr-kicker">' + esc(ppL('Cette année, tu as joué', 'Dit jaar speelde je')) + '</p>' + big(S.n, ppL(' matchs', ' matchen')) +
            '<p class="pp-yr-text">' + esc(ppL('sur ' + S.daysPlayed + ' jour' + (S.daysPlayed > 1 ? 's' : '') + ' de padel', 'op ' + S.daysPlayed + ' padel' + (S.daysPlayed > 1 ? 'dagen' : 'dag'))) +
            (S.comp ? '<br>' + esc(ppL('dont ' + S.comp + ' en compétition', 'waarvan ' + S.comp + ' in competitie')) : '') + '</p>' });
        out.push({ c: 'is-navy', h:
            '<p class="pp-yr-kicker">' + esc(ppL('Victoires', 'Overwinningen')) + '</p>' + big(S.wins) +
            '<p class="pp-yr-text">' + esc(ppL(S.rate + ' % de tes matchs', S.rate + ' % van je matchen')) + '</p>' +
            (S.streak >= 2 ? '<div class="pp-yr-pill">' + esc(ppL('Meilleure série : ' + S.streak + ' victoires d’affilée', 'Beste reeks: ' + S.streak + ' overwinningen op rij')) + '</div>' : '') });
        if (S.monthN) {
            const max = Math.max.apply(null, S.months) || 1;
            out.push({ c: 'is-blue', h:
                '<p class="pp-yr-kicker">' + esc(ppL('Ton mois le plus padel', 'Je meest padelrijke maand')) + '</p><h2 class="pp-yr-title">' + esc(M[S.monthIdx]) + '</h2>' +
                '<p class="pp-yr-text">' + esc(nM(S.monthN)) + '</p>' +
                '<div class="pp-yr-bars">' + S.months.map(function (v, i) {
                    return '<span class="' + (i === S.monthIdx ? 'is-top' : '') + '" style="height:' + Math.max(4, Math.round(v / max * 100)) + '%"></span>';
                }).join('') + '</div>' });
        }
        if (S.topPartner) {
            out.push({ c: 'is-terra', h:
                '<p class="pp-yr-kicker">' + esc(ppL('Ton partenaire n°1', 'Je partner nr. 1')) + '</p><h2 class="pp-yr-title">' + esc(S.topPartner.name) + '</h2>' +
                '<p class="pp-yr-text">' + esc(ppL(nM(S.topPartner.t) + ' ensemble · ' + pct(S.topPartner.w, S.topPartner.t) + ' % de victoires', nM(S.topPartner.t) + ' samen · ' + pct(S.topPartner.w, S.topPartner.t) + ' % gewonnen')) + '</p>' +
                (S.bestDuo && S.bestDuo.name !== S.topPartner.name ? '<div class="pp-yr-pill">' + esc(ppL('Meilleur duo : ' + S.bestDuo.name + ' (' + pct(S.bestDuo.w, S.bestDuo.t) + ' %)', 'Beste duo: ' + S.bestDuo.name + ' (' + pct(S.bestDuo.w, S.bestDuo.t) + ' %)')) + '</div>' : '') +
                (S.partners > 1 ? '<p class="pp-yr-small">' + esc(ppL(S.partners + ' partenaires différents cette année', S.partners + ' verschillende partners dit jaar')) + '</p>' : '') });
        }
        if (S.topClub) {
            out.push({ c: 'is-navy', h:
                '<p class="pp-yr-kicker">' + esc(ppL('Ton terrain de jeu', 'Je speelterrein')) + '</p><h2 class="pp-yr-title">' + esc(S.topClub.name) + '</h2>' +
                '<p class="pp-yr-text">' + esc(nM(S.topClub.t)) + '</p>' +
                (S.clubs > 1 ? '<p class="pp-yr-small">' + esc(ppL(S.clubs + ' clubs visités', S.clubs + ' clubs bezocht')) + '</p>' : '') });
        }
        if (S.topOpp) {
            out.push({ c: 'is-blue', h:
                '<p class="pp-yr-kicker">' + esc(ppL('Face à toi', 'Tegenover jou')) + '</p>' + big(S.opponents) +
                '<p class="pp-yr-text">' + esc(ppL('adversaires différents', 'verschillende tegenstanders')) + '</p>' +
                '<div class="pp-yr-pill">' + esc(ppL('Le plus affronté : ' + S.topOpp.name + ' (' + S.topOpp.t + '×)', 'Meest ontmoet: ' + S.topOpp.name + ' (' + S.topOpp.t + '×)')) + '</div>' +
                (S.nemesis ? '<p class="pp-yr-small">' + esc(ppL('Ton plus grand défi : ' + S.nemesis.name + ' (' + S.nemesis.l + ' défaites). Sa fiche t’aide à préparer la revanche.', 'Je grootste uitdaging: ' + S.nemesis.name + ' (' + S.nemesis.l + ' nederlagen). Zijn fiche helpt je de revanche voor te bereiden.')) + '</p>' : '') });
        }
        if (S.lessons || S.tips) {
            out.push({ c: 'is-terra', h:
                '<p class="pp-yr-kicker">' + esc(ppL('Tu as aussi bossé', 'Je werkte ook hard')) + '</p>' +
                (S.lessons ? big(S.lessons, ppL(' cours', S.lessons > 1 ? ' lessen' : ' les')) : '') +
                (S.tips ? '<p class="pp-yr-text">' + esc(ppL(S.tips + ' conseil' + (S.tips > 1 ? 's' : '') + ' noté' + (S.tips > 1 ? 's' : '') + (S.tipsDone ? ', dont ' + S.tipsDone + ' acquis' : ''), S.tips + ' ' + (S.tips > 1 ? 'tips' : 'tip') + ' genoteerd' + (S.tipsDone ? ', waarvan ' + S.tipsDone + ' onder de knie' : ''))) + '</p>' : '') });
        }
        out.push({ c: 'is-navy', last: true, h:
            '<p class="pp-yr-kicker">' + esc(ppL('Ton année padel', 'Jouw padeljaar')) + ' ' + S.year + '</p>' +
            '<div class="pp-yr-grid">' +
            '<div><b>' + S.n + '</b><span>' + esc(ppL('matchs', 'matchen')) + '</span></div>' +
            '<div><b>' + S.rate + '%</b><span>' + esc(ppL('victoires', 'gewonnen')) + '</span></div>' +
            '<div><b>' + (S.streak || 0) + '</b><span>' + esc(ppL('meilleure série', 'beste reeks')) + '</span></div>' +
            '<div><b>' + S.partners + '</b><span>' + esc(ppL('partenaires', 'partners')) + '</span></div></div>' +
            (S.topPartner ? '<p class="pp-yr-small">' + esc(ppL('Partenaire n°1 : ', 'Partner nr. 1: ') + S.topPartner.name) + (S.topClub ? '<br>' + esc(ppL('Club : ', 'Club: ') + S.topClub.name) : '') + '</p>' : '') +
            '<div class="pp-yr-actions"><button type="button" class="pp-yr-share" onclick="event.stopPropagation();ppYearShare()">' + esc(ppL('Partager mon année', 'Mijn jaar delen')) + '</button>' +
            '<button type="button" class="pp-yr-close2" onclick="event.stopPropagation();ppYearClose()">' + esc(ppL('Fermer', 'Sluiten')) + '</button></div>' +
            '<p id="pp-yr-msg" class="pp-yr-small" style="display:none"></p>' });
        return out;
    }

    // ---------- Lecteur ----------
    let S = null, list = [], idx = 0;
    function ensureOverlay() {
        let o = document.getElementById('pp-year');
        if (o) return o;
        o = document.createElement('div');
        o.id = 'pp-year';
        o.style.display = 'none';
        o.innerHTML = '<div class="pp-yr-progress"></div><button type="button" class="pp-yr-x" aria-label="' + esc(ppL('Fermer', 'Sluiten')) + '">' +
            '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" class="pointer-events-none"><path d="M18 6 6 18M6 6l12 12"/></svg></button>' +
            '<div class="pp-yr-slide"></div>';
        document.body.appendChild(o);
        o.querySelector('.pp-yr-x').onclick = function (e) { e.stopPropagation(); close(); };
        o.addEventListener('click', function (e) {
            if (e.target.closest('button')) return;
            const r = o.getBoundingClientRect();
            go((e.clientX - r.left) < r.width * 0.3 ? -1 : 1);
        });
        return o;
    }
    function show() {
        const o = ensureOverlay();
        const s = list[idx];
        o.className = s.c;
        o.querySelector('.pp-yr-progress').innerHTML = list.map(function (_, i) { return '<span class="' + (i <= idx ? 'is-on' : '') + '"></span>'; }).join('');
        const box = o.querySelector('.pp-yr-slide');
        box.innerHTML = s.h;
        box.classList.remove('pp-yr-in'); void box.offsetWidth; box.classList.add('pp-yr-in');
        if (s.last && typeof confetti === 'function') { try { confetti({ particleCount: 90, spread: 70, origin: { y: 0.35 } }); } catch (e) {} }
    }
    function go(d) {
        const n = idx + d;
        if (n < 0) return;
        if (n >= list.length) return; // dernier écran : boutons Partager / Fermer
        idx = n; show();
    }
    function open(y) {
        S = compute(y);
        if (S.n < 1) return;
        list = slides(S); idx = 0;
        ensureOverlay().style.display = 'flex';
        document.body.classList.add('pp-full-open');
        show();
        try { localStorage.setItem('padelpulse_year_seen_' + y, '1'); } catch (e) {}
        renderHomeCard();
    }
    function close() {
        const o = document.getElementById('pp-year');
        if (o) o.style.display = 'none';
        document.body.classList.remove('pp-full-open');
    }
    window.ppYearOpen = open;
    window.ppYearClose = close;

    // ---------- Image à partager ----------
    function drawImage(canvas) {
        const W = 1080, H = 1350;
        canvas.width = W; canvas.height = H;
        const c = canvas.getContext('2d');
        const FB = '"Barlow Condensed", "Arial Narrow", sans-serif', FM = 'Manrope, system-ui, sans-serif';
        c.fillStyle = '#1B4F8C'; c.fillRect(0, 0, W, H);
        c.fillStyle = '#163F70'; c.fillRect(0, H / 2, W, H / 2);
        c.strokeStyle = 'rgba(255,255,255,0.16)'; c.lineWidth = 6; c.strokeRect(60, 60, W - 120, H - 120);
        c.beginPath(); c.moveTo(60, H / 2); c.lineTo(W - 60, H / 2); c.stroke();
        c.textAlign = 'center'; c.fillStyle = '#FFB79A';
        c.font = '700 44px ' + FM; c.fillText(ppL('MON ANNÉE PADEL', 'MIJN PADELJAAR'), W / 2, 200);
        c.fillStyle = '#FFFFFF'; c.font = '800 220px ' + FB; c.fillText(String(S.year), W / 2, 410);
        const cells = [[S.n, ppL('matchs', 'matchen')], [S.rate + '%', ppL('victoires', 'gewonnen')], [S.streak || 0, ppL('meilleure série', 'beste reeks')], [S.partners, ppL('partenaires', 'partners')]];
        cells.forEach(function (it, i) {
            const x = i % 2 ? W * 0.72 : W * 0.28, y = 570 + Math.floor(i / 2) * 290;
            c.fillStyle = '#FFFFFF'; c.font = '800 150px ' + FB; c.fillText(String(it[0]), x, y);
            c.fillStyle = '#C9D6E8'; c.font = '600 38px ' + FM; c.fillText(it[1], x, y + 60);
        });
        c.fillStyle = '#FFFFFF'; c.font = '700 40px ' + FM;
        let y = 1080;
        if (S.topPartner) { c.fillText(ppL('Partenaire n°1 : ', 'Partner nr. 1: ') + first(S.topPartner.name), W / 2, y); y += 60; }
        if (S.topClub) { c.fillText(S.topClub.name.length > 34 ? S.topClub.name.slice(0, 33) + '…' : S.topClub.name, W / 2, y); }
        c.fillStyle = '#FFB79A'; c.font = '700 34px ' + FM; c.fillText('padelpulse.app', W / 2, H - 110);
    }
    window.ppYearShare = async function () {
        if (!S) return;
        const msgEl = document.getElementById('pp-yr-msg');
        const say = function (t) { if (msgEl) { msgEl.textContent = t; msgEl.style.display = t ? '' : 'none'; } };
        try {
            if (document.fonts && document.fonts.load) await Promise.all([document.fonts.load('800 150px "Barlow Condensed"'), document.fonts.load('700 40px Manrope')]);
        } catch (e) {}
        const canvas = document.createElement('canvas');
        drawImage(canvas);
        const name = 'PadelPulse-annee-' + S.year + '.png';
        const text = ppL('Mon année padel ' + S.year + ' avec PadelPulse 👉 https://padelpulse.app', 'Mijn padeljaar ' + S.year + ' met PadelPulse 👉 https://padelpulse.app');
        try {
            if (typeof ppIsNative === 'function' && ppIsNative() && ppHasPlugin('Filesystem') && ppHasPlugin('Share')) {
                const data = canvas.toDataURL('image/png').split(',')[1];
                const res = await window.Capacitor.Plugins.Filesystem.writeFile({ path: name, data: data, directory: 'CACHE' });
                await window.Capacitor.Plugins.Share.share({ title: 'PadelPulse', text: text, files: [res.uri] });
                return;
            }
            const blob = await new Promise(function (r) { canvas.toBlob ? canvas.toBlob(r, 'image/png') : r(null); });
            if (blob && window.File && navigator.canShare) {
                const file = new File([blob], name, { type: 'image/png' });
                if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: text }); return; }
            }
            const a = document.createElement('a');
            a.href = blob ? URL.createObjectURL(blob) : canvas.toDataURL('image/png');
            a.download = name;
            document.body.appendChild(a); a.click(); a.remove();
            say(ppL('Image enregistrée : envoie-la depuis ta galerie ou tes téléchargements.', 'Afbeelding opgeslagen: verstuur ze vanuit je galerij of downloads.'));
        } catch (e) {
            if (e && (e.name === 'AbortError' || /cancel/i.test(String(e.message || e)))) return;
            say(ppL('Le partage n’a pas fonctionné. Réessaie.', 'Delen is niet gelukt. Probeer opnieuw.'));
        }
    };

    // ---------- Carte d'accueil (décembre et janvier) ----------
    function renderHomeCard() {
        const hero = document.getElementById('hero-stats');
        if (!hero) return;
        let card = document.getElementById('pp-year-home');
        const d = new Date();
        const y = featuredYear();
        const n = yearMatches(y).length;
        const season = d.getMonth() === 11 || d.getMonth() === 0;
        if (!season || n < MIN) { if (card) card.style.display = 'none'; return; }
        if (!card) {
            card = document.createElement('button');
            card.type = 'button';
            card.id = 'pp-year-home';
            card.className = 'pp-year-home';
            card.onclick = function () { open(featuredYear()); };
            hero.parentNode.insertBefore(card, hero);
        }
        let seen = false;
        try { seen = localStorage.getItem('padelpulse_year_seen_' + y) === '1'; } catch (e) {}
        card.style.display = 'flex';
        card.innerHTML = '<span class="pp-year-home-n">' + y + '</span><span class="flex-1 min-w-0 text-left"><span class="block text-[15px] font-extrabold">' +
            esc(ppL('Ton année padel', 'Jouw padeljaar')) + '</span><span class="block text-[12px]" style="opacity:.9">' +
            esc(seen ? ppL('Revoir ton bilan de l’année', 'Bekijk je jaaroverzicht opnieuw') : ppL(nM(n) + ' : découvre ton bilan', nM(n) + ': ontdek je jaaroverzicht')) + '</span></span>' +
            '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" class="pointer-events-none shrink-0"><path d="m9 18 6-6-6-6"/></svg>';
    }

    // ---------- Réglages ----------
    function settingsRow() {
        const group = document.querySelector('#modal-settings .settings-group');
        if (!group) return;
        const ys = {};
        matches.forEach(function (m) { const y = new Date(ts(m)).getFullYear(); ys[y] = (ys[y] || 0) + 1; });
        const years = Object.keys(ys).map(Number).filter(function (y) { return ys[y] >= MIN; }).sort(function (a, b) { return b - a; }).slice(0, 3);
        let row = document.getElementById('pp-settings-year');
        if (!years.length) { if (row) row.style.display = 'none'; return; }
        if (!row) {
            row = document.createElement('div');
            row.id = 'pp-settings-year';
            row.className = 'settings-row';
            group.appendChild(row);
        }
        row.style.display = '';
        row.innerHTML = '<span class="icon-chip chip-terra">' + ppSvg(PP_ICON.trophy, 18, 2.1) + '</span><span class="flex-1 min-w-0 text-[14px] font-bold text-padel-navy">' + esc(ppL('Ton année padel', 'Jouw padeljaar')) + '</span><div class="seg-group"></div>';
        const seg = row.querySelector('.seg-group');
        years.forEach(function (y) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'seg-btn';
            b.textContent = String(y);
            b.onclick = function () { if (typeof closeSettingsModal === 'function') closeSettingsModal(); open(y); };
            seg.appendChild(b);
        });
    }
    const _prevOpenSettings = openSettingsModal;
    openSettingsModal = function () { _prevOpenSettings.apply(this, arguments); settingsRow(); };
    window.openSettingsModal = openSettingsModal;

    const _prevUpdate = updateStats;
    updateStats = function () {
        _prevUpdate.apply(this, arguments);
        try { renderHomeCard(); } catch (e) { console.error(e); }
    };
    window.updateStats = updateStats;
})();
