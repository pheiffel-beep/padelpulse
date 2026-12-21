/* PadelPulse v5.2 : « Ton ressenti ? » + compteur de matchs de l'année + meilleure série
 *
 * 1. Les menus « Énergie » et « Performance » du formulaire sont supprimés (souvent oubliés, et
 *    pré-remplis « En forme » / « 4/5 » : ils faussaient la case « FORME MOY. »).
 *    À la place : une question facultative « Ton ressenti ? » (4 pastilles, AUCUNE valeur par défaut)
 *    dans la fenêtre de résultat, et dans « Modifier le match ». Champ enregistré : m.ressenti.
 *    Si on ne touche rien, rien n'est enregistré : les statistiques ne comptent que les vraies réponses.
 *    Les anciens champs feeling / rating restent dans les données, mais ne sont plus affichés ni comptés.
 * 2. Compteur : sur « Tout l'historique », la case MATCHS montre les matchs de l'année en cours
 *    (« MATCHS 2027 ») et repart donc à 0 tout seul chaque 1er janvier. Le total reste affiché dessous.
 *    Rien n'est effacé : historique, victoires et statistiques ne changent pas.
 * 3. La case « FORME MOY. » devient « MEILLEURE SÉRIE » : la plus longue série de victoires de la période.
 */
(function () {
    const RS = [
        { k: 'forme', fr: 'En forme', nl: 'Topvorm', icon: 'bolt' },
        { k: 'normal', fr: 'Normal', nl: 'Normaal', icon: 'thumb' },
        { k: 'moyen', fr: 'Moyen', nl: 'Matig', icon: 'meh' },
        { k: 'fatigue', fr: 'Fatigué', nl: 'Moe', icon: 'battery' }
    ];
    function rsOf(k) { return RS.find(function (r) { return r.k === k; }) || null; }
    function rsLabel(k) { const r = rsOf(k); return r ? ppL(r.fr, r.nl) : ''; }

    // ----- Pastilles (choix unique, on peut retirer son choix) -----
    function chips(selected, onPick) {
        const wrap = document.createElement('div');
        wrap.className = 'flex flex-wrap gap-1.5 justify-center';
        RS.forEach(function (r) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'pp-lp-chip pp-rs-chip' + (selected === r.k ? ' is-on' : '');
            b.setAttribute('aria-pressed', selected === r.k ? 'true' : 'false');
            b.innerHTML = ppSvg(PP_ICON[r.icon], 13) + '<span>' + ppEsc(ppL(r.fr, r.nl)) + '</span>';
            b.onclick = function () {
                const on = !b.classList.contains('is-on');
                wrap.querySelectorAll('.pp-rs-chip').forEach(function (x) { x.classList.remove('is-on'); x.setAttribute('aria-pressed', 'false'); });
                if (on) { b.classList.add('is-on'); b.setAttribute('aria-pressed', 'true'); }
                onPick(on ? r.k : null);
            };
            wrap.appendChild(b);
        });
        return wrap;
    }

    // ----- 1a. Fenêtre de résultat -----
    function feedbackBlock(match) {
        const card = document.getElementById('feedback-card');
        if (!card) return;
        let box = document.getElementById('pp-rs-feedback');
        if (box) box.remove();
        box = document.createElement('div');
        box.id = 'pp-rs-feedback';
        box.className = 'space-y-1.5 pt-1';
        const q = document.createElement('p');
        q.className = 'text-[12px] font-bold text-padel-navy';
        q.textContent = ppL('Ton ressenti ?', 'Hoe voelde je je?');
        const hint = document.createElement('p');
        hint.className = 'text-[11px] text-padel-muted';
        hint.textContent = ppL('Facultatif · un seul choix', 'Optioneel · één keuze');
        box.appendChild(q);
        box.appendChild(hint);
        box.appendChild(chips(match.ressenti || null, function (k) {
            const m = matches.find(function (x) { return x.id === match.id; });
            if (!m) return;
            if (k) m.ressenti = k; else delete m.ressenti;
            saveAllData();
            try { renderMatches(); } catch (e) {}
            try { updateStats(); } catch (e) {}
        }));
        // Juste sous le résumé du match (avant « Où as-tu perdu des points ? »)
        const summary = card.querySelector('#feedback-score-text');
        const anchor = summary ? summary.closest('.input-bg') : null;
        if (anchor && anchor.nextSibling) card.insertBefore(box, anchor.nextSibling);
        else card.insertBefore(box, card.querySelector('button[onclick*="closeResultFeedbackModal"]'));
    }
    const _prevFeedback = showResultFeedback;
    showResultFeedback = function (match) {
        _prevFeedback.apply(this, arguments);
        if (match) feedbackBlock(match);
    };
    window.showResultFeedback = showResultFeedback;

    // ----- 1b. « Modifier le match » -----
    let editVal = null;
    function editBlock(show) {
        const comments = document.getElementById('match-comments');
        if (!comments) return;
        let box = document.getElementById('pp-rs-edit');
        if (!show) { if (box) box.style.display = 'none'; return; }
        if (!box) {
            box = document.createElement('div');
            box.id = 'pp-rs-edit';
            box.className = 'w-full max-w-full box-border space-y-1.5';
            const holder = comments.closest('div') || comments.parentNode;
            holder.parentNode.insertBefore(box, holder.nextSibling);
        }
        box.style.display = 'block';
        box.innerHTML = '';
        const l = document.createElement('label');
        l.className = 'block text-[11px] font-semibold text-padel-muted';
        l.textContent = ppL('Ton ressenti (Optionnel)', 'Hoe voelde je je? (Optioneel)');
        box.appendChild(l);
        const row = chips(editVal, function (k) { editVal = k; });
        row.classList.remove('justify-center');
        box.appendChild(row);
    }
    const _prevOpenEdit = openEditMatchModal;
    openEditMatchModal = function (id) {
        _prevOpenEdit.apply(this, arguments);
        const m = matches.find(function (x) { return x.id === id; });
        editVal = m && m.ressenti ? m.ressenti : null;
        editBlock(true);
    };
    window.openEditMatchModal = openEditMatchModal;
    const _prevReset = resetMatchModalForm;
    resetMatchModalForm = function () {
        _prevReset.apply(this, arguments);
        editVal = null;
        editBlock(false);
    };
    window.resetMatchModalForm = resetMatchModalForm;
    const _prevSubmit = submitExpressMatch;
    submitExpressMatch = function () {
        const editId = editingMatchId;
        const val = editVal;
        const r = _prevSubmit.apply(this, arguments);
        if (editId) {
            const m = matches.find(function (x) { return x.id === editId; });
            if (m) {
                if (val) m.ressenti = val; else delete m.ressenti;
                saveAllData();
                try { renderMatches(); } catch (e) {}
            }
        }
        return r;
    };
    window.submitExpressMatch = submitExpressMatch;

    // ----- 1c. Carte du match : le ressenti seulement s'il a été choisi -----
    window.ppRessentiChip = function (m) {
        const r = m && rsOf(m.ressenti);
        if (!r) return '<span></span>';
        return '<span class="flex items-center gap-1.5 text-[12px] font-semibold text-padel-muted min-w-0">' + ppSvg(PP_ICON[r.icon], 13) + '<span>' + ppEsc(ppL(r.fr, r.nl)) + '</span></span>';
    };

    // ----- 2 et 3. Cases du bloc bleu -----
    function tsOf(m) {
        if (m.timestamp) return m.timestamp;
        const p = (m.date || '').split('/');
        return p.length === 3 ? new Date(+p[2], +p[1] - 1, +p[0]).getTime() : (m.id || 0);
    }
    function bestStreak(list) {
        const sorted = list.slice().sort(function (a, b) { return tsOf(a) - tsOf(b) || (a.id || 0) - (b.id || 0); });
        let best = 0, cur = 0;
        sorted.forEach(function (m) {
            if (m.result === 'VICTOIRE') { cur++; if (cur > best) best = cur; } else cur = 0;
        });
        return best;
    }
    function typeFiltered() {
        // Même filtre Amicaux / Compétitions (et club, v5.2) que le reste, mais sans la période
        const saved = currentTimePeriod;
        currentTimePeriod = 'all';
        let list;
        try { list = getFilteredMatches(); } finally { currentTimePeriod = saved; }
        return list;
    }
    function renderHeroTiles() {
        const year = new Date().getFullYear();
        const totalEl = document.getElementById('stat-total-matches');
        if (totalEl) {
            const label = totalEl.previousElementSibling;
            let sub = document.getElementById('pp-total-sub');
            if (!sub) {
                sub = document.createElement('span');
                sub.id = 'pp-total-sub';
                sub.className = 'text-[11px] font-semibold whitespace-nowrap';
                sub.style.opacity = '.85';
                totalEl.parentNode.appendChild(sub);
            }
            if (currentTimePeriod === 'all') {
                const all = typeFiltered();
                const thisYear = all.filter(function (m) { return new Date(tsOf(m)).getFullYear() === year; }).length;
                totalEl.innerText = String(thisYear);
                if (label) label.textContent = ppL('MATCHS ', 'MATCHEN ') + year;
                sub.textContent = ppL(all.length + ' au total', all.length + ' in totaal');
                sub.style.display = all.length !== thisYear ? '' : 'none';
            } else {
                if (label) label.textContent = ppL('MATCHS', 'MATCHEN');
                sub.style.display = 'none';
            }
        }
        const avgEl = document.getElementById('stat-avg-feeling');
        if (avgEl) {
            const label = avgEl.previousElementSibling;
            if (label) label.textContent = ppL('MEILLEURE SÉRIE', 'BESTE REEKS');
            const n = bestStreak(getFilteredMatches());
            avgEl.innerHTML = n ? n + '<span>&nbsp;' + ppL('V', 'W') + '</span>' : '-';
            avgEl.title = ppL('Plus longue série de victoires sur la période', 'Langste reeks overwinningen in deze periode');
        }
    }
    const _prevUpdate = updateStats;
    updateStats = function () {
        _prevUpdate.apply(this, arguments);
        renderHeroTiles();
    };
    window.updateStats = updateStats;

    window.PP_RESSENTI = RS;
    window.ppRessentiLabel = rsLabel;
    window.ppTsOf = tsOf;
    window.ppBestStreak = bestStreak;
})();
