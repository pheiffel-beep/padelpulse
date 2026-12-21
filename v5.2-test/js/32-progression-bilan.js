/* PadelPulse v5.2 : « Ma progression » (courbe) et « Mon bilan » (bilan automatique)
 *
 * Deux cartes de l'accueil, sous « Récapitulatif & Fréquentation ». Elles suivent la sélection du
 * bloc bleu (Tous / Amicaux / Compétitions, période, club). Tout est calculé dans l'app, hors ligne,
 * sans IA et sans rien envoyer.
 *
 * 1. Ma progression : % de victoires mois par mois (12 derniers mois avec des matchs au maximum)
 *    + la forme du moment (10 derniers matchs) comparée à la moyenne.
 * 3. Bête noire : deux cartes dans « Récapitulatif » (joueur et paire contre qui tu perds le plus,
 *    3 matchs minimum, moins de 50 % de victoires) + une phrase dans « Mon bilan ».
 * 2. Mon bilan : les régularités qui ressortent de tes matchs (partenaires, clubs, côté, adversaires
 *    supérieurs, points perdus, ressenti, conseils…). Une phrase n'apparaît que si elle repose
 *    sur assez de matchs (au moins 3 par groupe comparé, 10 matchs en tout).
 *    Bouton « Demander un plan à une IA » : prépare un texte à coller dans l'assistant de son choix.
 */
(function () {
    const MIN_BILAN = 10, MIN_GROUP = 3, MIN_CURVE = 5;
    const GENERIC = /^(coéquipier|coequipier|partenaire|teamgenoot|partner|adversaires?( ?\d)?|tegenstanders?( ?\d)?)$/i;
    const MONTHS = {
        fr: ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc'],
        nl: ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']
    };
    function esc(s) { return ppEsc(String(s == null ? '' : s)); }
    function ts(m) { return window.ppTsOf ? ppTsOf(m) : (m.timestamp || 0); }
    function pct(w, t) { return t ? Math.round(w / t * 100) : 0; }
    function isWin(m) { return m.result === 'VICTOIRE'; }
    function isLoss(m) { return m.result === 'DÉFAITE'; }
    function realName(n) { n = (n || '').trim(); return n && !GENERIC.test(n) ? n : ''; }
    function plural(n, fr1, frN) { return n > 1 ? frN : fr1; }
    function mN(n) { return ppL(n + ' match' + (n > 1 ? 's' : ''), n + ' ' + (n > 1 ? 'matchen' : 'match')); }

    // ---------- Carte générique ----------
    const ICON_CURVE = '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 6-6"/>';
    const ICON_BULB = '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>';
    function ensureCard(id, title, icon) {
        let card = document.getElementById(id);
        if (card) return card;
        const grid = document.getElementById('stats-summary-grid');
        const after = grid ? grid.closest('.card-bg') : null;
        if (!after) return null;
        card = document.createElement('div');
        card.id = id;
        card.className = 'card-bg p-3.5 rounded-2xl border border-padel-border space-y-2.5 box-border shadow-sm';
        card.innerHTML = '<div class="flex justify-between items-center gap-2"><h2 class="text-xs font-bold text-padel-navy uppercase tracking-wider flex items-center gap-1.5">' +
            ppSvg(icon, 16) + '<span>' + esc(title) + '</span></h2><span class="pp-card-aside text-[12px] text-padel-muted"></span></div><div class="pp-card-body"></div>';
        const prev = document.getElementById('pp-progress-card');
        const ref = (id === 'pp-bilan-card' && prev) ? prev : after;
        ref.parentNode.insertBefore(card, ref.nextSibling);
        return card;
    }

    // ---------- 1. Ma progression ----------
    function monthKey(t) { const d = new Date(t); return d.getFullYear() * 12 + d.getMonth(); }
    function renderProgress(list) {
        const card = ensureCard('pp-progress-card', ppL('Ma progression', 'Mijn vooruitgang'), ICON_CURVE);
        if (!card) return;
        const body = card.querySelector('.pp-card-body');
        const aside = card.querySelector('.pp-card-aside');
        const decided = list.filter(function (m) { return m.result; });
        if (decided.length < MIN_CURVE) {
            aside.textContent = '';
            body.innerHTML = '<p class="text-[12px] text-padel-muted leading-snug">' + ppL(
                'Encore ' + (MIN_CURVE - decided.length) + ' match' + (MIN_CURVE - decided.length > 1 ? 's' : '') + ' pour voir ta courbe de victoires.',
                'Nog ' + (MIN_CURVE - decided.length) + ' ' + (MIN_CURVE - decided.length > 1 ? 'matchen' : 'match') + ' om je winstcurve te zien.') + '</p>';
            return;
        }
        // Mois couverts : du premier au dernier mois avec des matchs, 12 au maximum
        const byMonth = {};
        decided.forEach(function (m) {
            const k = monthKey(ts(m));
            if (!byMonth[k]) byMonth[k] = { t: 0, w: 0 };
            byMonth[k].t++;
            if (isWin(m)) byMonth[k].w++;
        });
        const keys = Object.keys(byMonth).map(Number).sort(function (a, b) { return a - b; });
        const last = keys[keys.length - 1];
        const first = Math.max(keys[0], last - 11);
        const months = [];
        for (let k = first; k <= last; k++) months.push({ k: k, d: byMonth[k] || null });

        // Forme du moment : 10 derniers matchs
        const recent = decided.slice().sort(function (a, b) { return ts(b) - ts(a); }).slice(0, 10);
        const avg = pct(decided.filter(isWin).length, decided.length);
        const now = pct(recent.filter(isWin).length, recent.length);
        const diff = now - avg;
        aside.innerHTML = '';

        const W = 320, H = 150, L = 26, R = 10, T = 18, B = 34;
        const n = months.length;
        const x = function (i) { return n === 1 ? (L + (W - L - R) / 2) : L + i * (W - L - R) / (n - 1); };
        const y = function (p) { return T + (100 - p) * (H - T - B) / 100; };
        let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" class="pp-curve" role="img" aria-label="' + esc(ppL('Pourcentage de victoires par mois', 'Winstpercentage per maand')) + '">';
        [0, 50, 100].forEach(function (p) {
            svg += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(p) + '" y2="' + y(p) + '" class="' + (p === 50 ? 'pp-curve-mid' : 'pp-curve-grid') + '"/>' +
                '<text x="' + (L - 5) + '" y="' + (y(p) + 3.5) + '" text-anchor="end" class="pp-curve-axis">' + p + '%</text>';
        });
        const pts = [];
        months.forEach(function (mo, i) { if (mo.d) pts.push([x(i), y(pct(mo.d.w, mo.d.t)), mo, i]); });
        if (pts.length > 1) svg += '<polyline points="' + pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') + '" class="pp-curve-line"/>';
        pts.forEach(function (p) {
            const v = pct(p[2].d.w, p[2].d.t);
            svg += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="4" class="pp-curve-dot"/>' +
                '<text x="' + p[0].toFixed(1) + '" y="' + (p[1] - 8).toFixed(1) + '" text-anchor="middle" class="pp-curve-val">' + v + '</text>';
        });
        const step = n > 8 ? 2 : 1;
        months.forEach(function (mo, i) {
            if (i % step && i !== n - 1) return;
            const mi = mo.k % 12, yr = Math.floor(mo.k / 12);
            const lab = MONTHS[window.PP_LANG === 'nl' ? 'nl' : 'fr'][mi] + (mi === 0 || i === 0 ? ' ' + String(yr).slice(2) : '');
            svg += '<text x="' + x(i).toFixed(1) + '" y="' + (H - 18) + '" text-anchor="middle" class="pp-curve-month">' + esc(lab) + '</text>' +
                '<text x="' + x(i).toFixed(1) + '" y="' + (H - 5) + '" text-anchor="middle" class="pp-curve-count">' + (mo.d ? mo.d.t : '') + '</text>';
        });
        svg += '</svg>';
        let trend = '';
        if (recent.length >= 5 && decided.length > recent.length) {
            const cls = diff >= 5 ? 'pp-up' : (diff <= -5 ? 'pp-down' : 'pp-flat');
            const word = diff >= 5 ? ppL('mieux que ta moyenne', 'beter dan je gemiddelde') : (diff <= -5 ? ppL('sous ta moyenne', 'onder je gemiddelde') : ppL('dans ta moyenne', 'in lijn met je gemiddelde'));
            trend = '<p class="text-[12px] text-padel-navy leading-snug"><span class="pp-trend ' + cls + '">' + now + '%</span> ' +
                ppL('sur tes ' + recent.length + ' derniers matchs, ' + word + ' (' + avg + '%).', 'in je laatste ' + recent.length + ' matchen, ' + word + ' (' + avg + '%).') + '</p>';
        }
        body.innerHTML = '<div class="space-y-2">' + svg +
            '<p class="text-[11px] text-padel-muted">' + ppL('% de victoires par mois · en dessous : nombre de matchs', '% overwinningen per maand · eronder: aantal matchen') + '</p>' + trend + '</div>';
    }


    // ---------- Bête noire (joueur et paire) ----------
    // Le plus de défaites contre lui/eux, au moins 3 matchs et moins de 50 % de victoires ;
    // à égalité, le taux de victoires le plus bas.
    const OPP_GENERIC = /^(adversaires?|tegenstanders?)( ?\d)?$/i;
    function nemesis(list) {
        const P = {}, D = {};
        list.forEach(function (m) {
            if (!m.result) return;
            const names = oppNamesOf(m).map(realName).filter(function (o) { return o && !OPP_GENERIC.test(o); });
            names.forEach(function (o) {
                const k = normName(o);
                if (!P[k]) P[k] = { name: o, t: 0, w: 0, l: 0 };
                P[k].t++; if (isWin(m)) P[k].w++; if (isLoss(m)) P[k].l++;
            });
            if (names.length === 2) {
                const sorted = names.slice().sort(function (a, b) { return normName(a).localeCompare(normName(b)); });
                const k = sorted.map(normName).join('|');
                if (!D[k]) D[k] = { name: sorted.join(' & '), names: sorted, t: 0, w: 0, l: 0 };
                D[k].t++; if (isWin(m)) D[k].w++; if (isLoss(m)) D[k].l++;
            }
        });
        function pick(map) {
            return Object.values(map).filter(function (x) { return x.t >= MIN_GROUP && x.l > 0 && x.w / x.t < 0.5; })
                .sort(function (a, b) { return b.l - a.l || (a.w / a.t) - (b.w / b.t) || b.t - a.t; })[0] || null;
        }
        return { player: pick(P), pair: pick(D) };
    }
    window.ppNemesis = nemesis;
    function recLine(x) {
        const d = x.t - x.w - x.l;
        return ppL(x.w + 'V' + (d ? ' – ' + d + 'N' : '') + ' – ' + x.l + 'D', x.w + 'W' + (d ? ' – ' + d + 'G' : '') + ' – ' + x.l + 'V');
    }
    function nemesisCards(list) {
        const grid = document.getElementById('stats-summary-grid');
        if (!grid) return;
        const N = nemesis(list);
        const skull = '<path d="M12 2a8 8 0 0 0-8 8c0 3 1.6 5 3 6v3a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-3c1.4-1 3-3 3-6a8 8 0 0 0-8-8z"/><circle cx="9" cy="11" r="1.5"/><circle cx="15" cy="11" r="1.5"/><path d="M10 20v-2M14 20v-2"/>';
        function card(label, x, onclick, empty) {
            const body = x
                ? '<p class="font-extrabold text-[14px] text-padel-navy leading-tight break-words">' + esc(x.name) + '</p>' +
                  '<div class="flex items-center justify-between gap-1 text-[11px] text-padel-muted"><span>' + esc(recLine(x)) + '</span>' +
                  '<span class="text-rose-500 font-bold">' + pct(x.w, x.t) + '% ' + ppL('V', 'W') + '</span></div>'
                : '<p class="font-extrabold text-[14px] text-padel-muted">—</p><p class="text-[11px] text-padel-muted">' + esc(empty) + '</p>';
            return '<div class="input-bg p-2.5 rounded-2xl border border-padel-border space-y-0.5 min-w-0' + (x ? ' cursor-pointer active:scale-[0.99] transition' : '') + '"' +
                (x ? ' onclick="' + onclick + '"' : '') + '>' +
                '<div class="flex items-center gap-1.5 mb-1"><span class="icon-chip chip-rose" style="width:24px;height:24px;border-radius:8px">' + ppSvg(skull, 14) + '</span>' +
                '<span class="text-[11px] font-bold text-padel-muted leading-tight">' + esc(label) + '</span></div>' + body + '</div>';
        }
        const enc = function (n) { return 'openPlayerHistory(decodeURIComponent(&quot;' + encodeURIComponent(n).replace(/'/g, '%27') + '&quot;))'; };
        const empty = ppL('3 matchs minimum', 'Minstens 3 matchen');
        let box = document.getElementById('pp-nemesis-cards');
        if (box) box.remove();
        grid.insertAdjacentHTML('beforeend',
            card(ppL('Bête noire', 'Lastigste tegenstander'), N.player, N.player ? enc(N.player.name) : '', empty) +
            card(ppL('Paire la plus difficile', 'Lastigste duo'), N.pair, N.pair ? 'openPairHistory(decodeURIComponent(&quot;' + encodeURIComponent(N.pair.names[0]).replace(/'/g, '%27') + '&quot;),decodeURIComponent(&quot;' + encodeURIComponent(N.pair.names[1]).replace(/'/g, '%27') + '&quot;))' : '', empty));
    }

    // ---------- 2. Mon bilan ----------
    function group(list, keyFn) {
        const map = {};
        list.forEach(function (m) {
            const k = keyFn(m);
            if (!k) return;
            const id = k.toLowerCase();
            if (!map[id]) map[id] = { name: k, t: 0, w: 0 };
            map[id].t++;
            if (isWin(m)) map[id].w++;
        });
        return Object.values(map).filter(function (g) { return g.t >= MIN_GROUP; });
    }
    function rate(g) { return pct(g.w, g.t); }
    function wl(g) { return ppL(g.w + ' victoire' + (g.w > 1 ? 's' : '') + ' sur ' + g.t, g.w + ' ' + (g.w === 1 ? 'overwinning' : 'overwinningen') + ' op ' + g.t); }

    // Points perdus d'un match : réponses « Où as-tu perdu des points ? » + tag « Faute directe » (compté une fois)
    function lostKeys(m) {
        const keys = Array.isArray(m.lostPoints) ? m.lostPoints.slice() : [];
        if ((m.tags || []).indexOf('Faute directe') !== -1 && keys.indexOf('fautes') === -1) keys.push('fautes');
        return keys;
    }
    window.ppLostKeys = lostKeys;

    function insights(list) {
        const out = []; // [priorité, icône, html]
        const decided = list.filter(function (m) { return m.result; });
        const all = { t: decided.length, w: decided.filter(isWin).length };
        const avg = rate(all);
        const B = function (s) { return '<b>' + esc(s) + '</b>'; };

        // Partenaires
        const partners = group(decided, function (m) { return realName(m.partner); }).sort(function (a, b) { return rate(b) - rate(a) || b.t - a.t; });
        if (partners.length) {
            const best = partners[0];
            if (rate(best) >= avg + 10) out.push([9, 'handshake', ppL(
                'Avec ' + B(best.name) + ', tu gagnes ' + B(rate(best) + ' %') + ' de tes matchs (' + wl(best) + '), contre ' + avg + ' % en moyenne.',
                'Met ' + B(best.name) + ' win je ' + B(rate(best) + ' %') + ' van je matchen (' + wl(best) + '), tegenover ' + avg + ' % gemiddeld.')]);
            const worst = partners[partners.length - 1];
            if (partners.length > 1 && rate(worst) <= avg - 15) out.push([6, 'handshake', ppL(
                'Avec ' + B(worst.name) + ', ' + wl(worst) + ' (' + rate(worst) + ' %) : un duo à travailler ou à varier.',
                'Met ' + B(worst.name) + ': ' + wl(worst) + ' (' + rate(worst) + ' %): een duo om aan te werken of af te wisselen.')]);
        }
        // Bête noire
        const N = nemesis(decided);
        const pairTxt = N.pair ? ppL(' Paire la plus difficile : ' + B(N.pair.name) + ' (' + recLine(N.pair) + ').', ' Lastigste duo: ' + B(N.pair.name) + ' (' + recLine(N.pair) + ').') : '';
        if (N.player) out.push([9, 'target', ppL(
            'Ta bête noire : ' + B(N.player.name) + ', ' + N.player.l + ' défaite' + (N.player.l > 1 ? 's' : '') + ' sur ' + N.player.t + ' matchs.',
            'Je lastigste tegenstander: ' + B(N.player.name) + ', ' + N.player.l + ' ' + (N.player.l > 1 ? 'nederlagen' : 'nederlaag') + ' op ' + N.player.t + ' matchen.') + pairTxt]);
        else if (N.pair) out.push([8, 'target', pairTxt.trim()]);
        // Clubs
        const clubs = group(decided, function (m) { return (m.location || '').trim(); }).sort(function (a, b) { return rate(b) - rate(a) || b.t - a.t; });
        if (clubs.length > 1 && rate(clubs[0]) - rate(clubs[clubs.length - 1]) >= 20) {
            const b = clubs[0], w = clubs[clubs.length - 1];
            out.push([7, 'pin', ppL(
                'Ton meilleur terrain : ' + B(b.name) + ' (' + rate(b) + ' %). Plus difficile à ' + B(w.name) + ' (' + rate(w) + ' %).',
                'Je beste terrein: ' + B(b.name) + ' (' + rate(b) + ' %). Moeilijker in ' + B(w.name) + ' (' + rate(w) + ' %).')]);
        }
        // Côté
        const sides = group(decided, function (m) { return m.courtPosition || ''; });
        const left = sides.find(function (g) { return /gauche/i.test(g.name); }), right = sides.find(function (g) { return /droite/i.test(g.name); });
        if (left && right && Math.abs(rate(left) - rate(right)) >= 15) {
            const bL = rate(left) > rate(right);
            out.push([8, 'pos', ppL(
                'Tu gagnes plus ' + B(bL ? 'à gauche' : 'à droite') + ' (' + rate(bL ? left : right) + ' %) qu’' + (bL ? 'à droite' : 'à gauche') + ' (' + rate(bL ? right : left) + ' %).',
                'Je wint meer ' + B(bL ? 'links' : 'rechts') + ' (' + rate(bL ? left : right) + ' %) dan ' + (bL ? 'rechts' : 'links') + ' (' + rate(bL ? right : left) + ' %).')]);
        }
        // Adversaires supérieurs / inférieurs
        const sup = decided.filter(function (m) { return (m.tags || []).indexOf('Adversaires supérieurs') !== -1; });
        if (sup.length >= MIN_GROUP) {
            const g = { t: sup.length, w: sup.filter(isWin).length };
            out.push([7, 'target', ppL(
                'Contre des adversaires supérieurs : ' + B(wl(g)) + ' (' + rate(g) + ' %).' + (rate(g) >= 40 ? ' Tu tiens bien le choc.' : ''),
                'Tegen sterkere tegenstanders: ' + B(wl(g)) + ' (' + rate(g) + ' %).' + (rate(g) >= 40 ? ' Je houdt goed stand.' : ''))]);
        }
        const inf = decided.filter(function (m) { return (m.tags || []).indexOf('Adversaires inférieurs') !== -1; });
        if (inf.length >= MIN_GROUP) {
            const g = { t: inf.length, w: inf.filter(isWin).length };
            if (rate(g) < 70) out.push([6, 'target', ppL(
                'Contre des adversaires inférieurs : seulement ' + B(wl(g)) + ' (' + rate(g) + ' %). Attention aux matchs « faciles ».',
                'Tegen zwakkere tegenstanders: maar ' + B(wl(g)) + ' (' + rate(g) + ' %). Let op voor « makkelijke » matchen.')]);
        }
        // Points perdus (défaites)
        const losses = decided.filter(isLoss);
        const lp = {}; let filled = 0;
        losses.forEach(function (m) {
            const k = lostKeys(m);
            if (k.length) filled++;
            k.forEach(function (x) { lp[x] = (lp[x] || 0) + 1; });
        });
        const topLp = Object.keys(lp).sort(function (a, b) { return lp[b] - lp[a]; })[0];
        if (topLp && lp[topLp] >= MIN_GROUP) {
            const lab = window.ppLostLabel ? ppLostLabel(topLp) : topLp;
            out.push([10, 'meh', ppL(
                'Dans tes défaites, tu perds surtout des points sur : ' + B(lab.toLowerCase()) + ' (' + lp[topLp] + ' défaite' + (lp[topLp] > 1 ? 's' : '') + ' sur ' + filled + ' renseignée' + (filled > 1 ? 's' : '') + ').',
                'In je nederlagen verlies je vooral punten door: ' + B(lab.toLowerCase()) + ' (' + lp[topLp] + ' van de ' + filled + ' ingevulde nederlagen).')]);
        }
        // Ressenti
        const good = decided.filter(function (m) { return m.ressenti === 'forme' || m.ressenti === 'normal'; });
        const bad = decided.filter(function (m) { return m.ressenti === 'moyen' || m.ressenti === 'fatigue'; });
        if (good.length >= MIN_GROUP && bad.length >= MIN_GROUP) {
            const g = { t: good.length, w: good.filter(isWin).length }, b = { t: bad.length, w: bad.filter(isWin).length };
            if (Math.abs(rate(g) - rate(b)) >= 15) out.push([8, 'battery', ppL(
                'En forme, tu gagnes ' + B(rate(g) + ' %') + ' de tes matchs ; moyen ou fatigué, ' + B(rate(b) + ' %') + '. La récupération compte.',
                'In vorm win je ' + B(rate(g) + ' %') + ' van je matchen; matig of moe ' + B(rate(b) + ' %') + '. Recuperatie telt.')]);
        }
        // Amical / compétition
        const comp = decided.filter(function (m) { return m.type === 'competition'; });
        const ami = decided.filter(function (m) { return m.type !== 'competition'; });
        if (comp.length >= MIN_GROUP && ami.length >= MIN_GROUP) {
            const c = { t: comp.length, w: comp.filter(isWin).length }, a = { t: ami.length, w: ami.filter(isWin).length };
            if (Math.abs(rate(c) - rate(a)) >= 15) out.push([5, 'trophy', ppL(
                'En compétition : ' + B(rate(c) + ' %') + ' de victoires, en amical : ' + B(rate(a) + ' %') + '.',
                'In competitie: ' + B(rate(c) + ' %') + ' overwinningen, vriendschappelijk: ' + B(rate(a) + ' %') + '.')]);
        }
        // Forme récente
        if (decided.length >= 20) {
            const rec = decided.slice().sort(function (a, b) { return ts(b) - ts(a); }).slice(0, 10);
            const r = pct(rec.filter(isWin).length, rec.length);
            if (r - avg >= 15) out.push([6, 'bolt', ppL('Tu es en progrès : ' + B(r + ' %') + ' sur tes 10 derniers matchs, pour ' + avg + ' % en moyenne.', 'Je gaat vooruit: ' + B(r + ' %') + ' in je laatste 10 matchen, tegenover ' + avg + ' % gemiddeld.')]);
            else if (avg - r >= 15) out.push([6, 'bolt', ppL('Petit creux : ' + B(r + ' %') + ' sur tes 10 derniers matchs, pour ' + avg + ' % en moyenne.', 'Even een dipje: ' + B(r + ' %') + ' in je laatste 10 matchen, tegenover ' + avg + ' % gemiddeld.')]);
        }
        // Conseils
        const tips = window.ppGetTips ? ppGetTips().filter(function (t) { return t.status !== 'done' && t.theme; }) : [];
        const th = {};
        tips.forEach(function (t) { th[t.theme] = (th[t.theme] || 0) + 1; });
        const topTh = Object.keys(th).sort(function (a, b) { return th[b] - th[a]; })[0];
        if (topTh && th[topTh] >= 2) out.push([5, 'cap', ppL(
            'Thème qui revient dans tes conseils : ' + B(topTh) + ' (' + th[topTh] + ' à travailler).',
            'Thema dat terugkomt in je tips: ' + B(topTh) + ' (' + th[topTh] + ' te oefenen).')]);

        return out.sort(function (a, b) { return b[0] - a[0]; }).slice(0, 6);
    }

    function renderBilan(list) {
        const card = ensureCard('pp-bilan-card', ppL('Mon bilan', 'Mijn analyse'), ICON_BULB);
        if (!card) return;
        const body = card.querySelector('.pp-card-body');
        const aside = card.querySelector('.pp-card-aside');
        const decided = list.filter(function (m) { return m.result; });
        aside.textContent = decided.length >= MIN_BILAN ? mN(decided.length) : '';
        if (decided.length < MIN_BILAN) {
            body.innerHTML = '<p class="text-[12px] text-padel-muted leading-snug">' + ppL(
                'Ton bilan apparaîtra à partir de ' + MIN_BILAN + ' matchs (encore ' + (MIN_BILAN - decided.length) + ') : partenaires, clubs, côté, points perdus…',
                'Je analyse verschijnt vanaf ' + MIN_BILAN + ' matchen (nog ' + (MIN_BILAN - decided.length) + '): partners, clubs, kant, verloren punten…') + '</p>';
            return;
        }
        const items = insights(list);
        let html = items.length
            ? '<div class="space-y-2">' + items.map(function (it) {
                return '<div class="flex items-start gap-2.5"><span class="icon-chip chip-court shrink-0" style="width:26px;height:26px;border-radius:9px">' + ppSvg(PP_ICON[it[1]] || PP_ICON.ball, 14) + '</span>' +
                    '<p class="text-[13px] text-padel-navy leading-snug pt-0.5">' + it[2] + '</p></div>';
            }).join('') + '</div>'
            : '<p class="text-[12px] text-padel-muted leading-snug">' + ppL(
                'Pas encore de tendance nette. Continue à encoder tes matchs, tes points perdus et ton ressenti : ton bilan s’affinera.',
                'Nog geen duidelijke trend. Blijf je matchen, verloren punten en gevoel invullen: je analyse wordt steeds scherper.') + '</p>';
        html += '<button type="button" onclick="ppExportBilanAI()" class="pp-ai-btn mt-1">' + ppSvg(ICON_BULB, 14) + '<span>' + ppL('Demander un plan d’entraînement à une IA', 'Vraag een trainingsplan aan een AI') + '</span></button>';
        body.innerHTML = html;
    }

    // ---------- Texte pour l'IA (bilan général) ----------
    window.ppBuildBilanPrompt = function () {
        const list = getFilteredMatches().filter(function (m) { return m.result; });
        const all = { t: list.length, w: list.filter(isWin).length };
        const L = [];
        L.push(ppL('Crée-moi un plan d’entraînement de padel personnalisé pour les 4 prochaines semaines, à partir de mon bilan ci-dessous. Donne-moi 3 priorités, des exercices concrets et des objectifs mesurables.',
            'Maak een persoonlijk padeltrainingsplan voor de komende 4 weken op basis van mijn analyse hieronder. Geef me 3 prioriteiten, concrete oefeningen en meetbare doelen.'));
        L.push('');
        L.push(ppL('Mon bilan (PadelPulse) :', 'Mijn analyse (PadelPulse):'));
        L.push('- ' + ppL(all.t + ' matchs, ' + all.w + ' victoires (' + pct(all.w, all.t) + ' %)', all.t + ' matchen, ' + all.w + ' overwinningen (' + pct(all.w, all.t) + ' %)'));
        const tmp = document.createElement('div');
        insights(getFilteredMatches()).forEach(function (it) { tmp.innerHTML = it[2]; L.push('- ' + tmp.textContent); });
        const losses = list.filter(isLoss); const lp = {};
        losses.forEach(function (m) { lostKeys(m).forEach(function (x) { lp[x] = (lp[x] || 0) + 1; }); });
        const lpk = Object.keys(lp).sort(function (a, b) { return lp[b] - lp[a]; });
        if (lpk.length) L.push('- ' + ppL('Points perdus dans mes défaites : ', 'Verloren punten in mijn nederlagen: ') + lpk.map(function (k) { return (window.ppLostLabel ? ppLostLabel(k) : k) + ' (' + lp[k] + '×)'; }).join(', '));
        const tips = window.ppGetTips ? ppGetTips().filter(function (t) { return t.status !== 'done'; }) : [];
        if (tips.length) {
            L.push(ppL('Conseils reçus que je travaille :', 'Tips die ik oefen:'));
            tips.slice(0, 8).forEach(function (t) { L.push('- ' + (t.theme ? t.theme + ' : ' : '') + t.text); });
        }
        return L.join('\n');
    };
    window.ppExportBilanAI = function () {
        if (window.ppOpenAiExport) ppOpenAiExport(ppL('Plan d’entraînement', 'Trainingsplan'), ppBuildBilanPrompt());
    };

    const _prevUpdate = updateStats;
    updateStats = function () {
        _prevUpdate.apply(this, arguments);
        const list = getFilteredMatches();
        try { nemesisCards(list); } catch (e) { console.error(e); }
        try { renderProgress(list); } catch (e) { console.error(e); }
        try { renderBilan(list); } catch (e) { console.error(e); }
    };
    window.updateStats = updateStats;
})();
