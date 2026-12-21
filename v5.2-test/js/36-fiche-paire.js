/* PadelPulse v5.2 : fiche d'une paire d'adversaires
 *
 * S'ouvre en touchant la carte « Paire la plus difficile » de l'accueil, ou une paire dans
 * « Ses partenaires contre toi » (fiche d'un joueur). Même fenêtre que la fiche joueur :
 * - bilan contre la paire, accès à la fiche de chacun des deux joueurs ;
 * - « Pourquoi je perds contre eux » : points perdus, tags des défaites, mes partenaires contre eux,
 *   mes conseils à travailler, bouton « Préparer un plan de jeu (IA) » ;
 * - commentaires des matchs, puis la liste des matchs contre eux.
 * Une paire = les deux mêmes adversaires dans le même match, dans n'importe quel ordre.
 */
(function () {
    function esc(s) { return ppEsc(String(s == null ? '' : s)); }
    function enc(n) { return encodeURIComponent(n).replace(/'/g, '%27'); }
    function block(title, inner, cls) {
        return '<div class="pp-sheet-block ' + (cls || '') + '"><p class="text-[11px] font-bold text-padel-muted uppercase tracking-wider mb-1.5">' + title + '</p>' + inner + '</div>';
    }
    function bars(map, total) {
        return Object.keys(map).sort(function (a, b) { return map[b] - map[a]; }).map(function (k) {
            const pct = Math.round(map[k] / Math.max(1, total) * 100);
            return '<div class="space-y-0.5"><div class="flex justify-between text-[12px]"><span class="text-padel-navy font-semibold">' + esc(window.ppLostLabel ? ppLostLabel(k) : k) + '</span>' +
                '<span class="text-padel-muted font-bold">' + map[k] + '×</span></div><div class="pp-bar"><span style="width:' + pct + '%"></span></div></div>';
        }).join('');
    }

    let pair = null;
    let showAll = false;

    function render() {
        if (!pair) return;
        const keys = pair.map(normName);
        const list = sortByDateDesc(matches.filter(function (m) {
            const opp = oppNamesOf(m).map(normName);
            return keys.every(function (k) { return opp.indexOf(k) !== -1; });
        }));
        document.getElementById('player-sheet-title').innerText = pair[0] + ' & ' + pair[1];
        const box = document.getElementById('player-sheet-content');
        if (!list.length) { box.innerHTML = '<p class="text-xs text-padel-muted text-center py-5">' + esc(ppL('Aucun match enregistré', 'Geen matchen opgeslagen')) + '</p>'; return; }
        let html = '';

        // Les deux joueurs
        html += '<div class="grid grid-cols-2 gap-2">' + pair.map(function (n) {
            const info = playersDatabase[n] || {};
            return '<button type="button" onclick="openPlayerHistory(decodeURIComponent(\'' + enc(n) + '\'))" class="input-bg rounded-xl border border-padel-border p-2.5 text-left min-w-0 active:scale-[0.99] transition">' +
                '<span class="block text-[13px] font-extrabold text-padel-navy truncate">' + esc(n) + '</span>' +
                '<span class="block text-[11px] text-padel-muted">' + esc((info.rank ? info.rank + ' · ' : '') + ppL('Voir sa fiche ›', 'Fiche bekijken ›')) + '</span></button>';
        }).join('') + '</div>';

        // Pourquoi je perds contre eux
        const lost = list.filter(function (m) { return m.result === 'DÉFAITE'; });
        let why = '<p class="text-[13px] text-padel-navy font-bold mb-2">' + esc(ppL(
            lost.length + ' défaite' + (lost.length > 1 ? 's' : '') + ' sur ' + list.length + ' match' + (list.length > 1 ? 's' : '') + ' contre eux',
            lost.length + ' ' + (lost.length > 1 ? 'nederlagen' : 'nederlaag') + ' op ' + list.length + ' ' + (list.length > 1 ? 'matchen' : 'match') + ' tegen hen')) + '</p>';
        if (lost.length) {
            const lp = {}; let filled = 0;
            lost.forEach(function (m) {
                const k = window.ppLostKeys ? ppLostKeys(m) : (m.lostPoints || []);
                if (k.length) filled++;
                k.forEach(function (x) { lp[x] = (lp[x] || 0) + 1; });
            });
            if (filled) why += '<p class="text-[11px] font-semibold text-padel-muted mb-1">' + esc(ppL('Où tu as perdu des points', 'Waar je punten verloor')) +
                ' <span class="font-normal">(' + esc(ppL(filled + ' défaite' + (filled > 1 ? 's' : '') + ' renseignée' + (filled > 1 ? 's' : ''), filled + ' ingevuld')) + ')</span></p>' +
                '<div class="space-y-1.5 mb-2.5">' + bars(lp, filled) + '</div>';
            const tags = {};
            lost.forEach(function (m) { (m.tags || []).forEach(function (t) { if (t !== 'Faute directe') tags[t] = (tags[t] || 0) + 1; }); });
            const tk = Object.keys(tags).sort(function (a, b) { return tags[b] - tags[a]; }).slice(0, 3);
            if (tk.length) why += '<p class="text-[11px] font-semibold text-padel-muted mb-1">' + esc(ppL('Tags de ces défaites', 'Tags van deze nederlagen')) + '</p>' +
                '<div class="flex flex-wrap gap-1.5 mb-2.5 text-[12px]">' + tk.map(function (t) { return '<span class="pp-lp-tag">' + esc(typeof window.t === 'function' ? window.t(t) : t) + ' · ' + tags[t] + '×</span>'; }).join('') + '</div>';
        }
        const mates = {};
        list.forEach(function (m) { const p = (m.partner || '').trim(); if (p) (mates[p] = mates[p] || []).push(m); });
        const mk = Object.keys(mates).sort(function (a, b) { return mates[b].length - mates[a].length; }).slice(0, 4);
        if (mk.length) why += '<p class="text-[11px] font-semibold text-padel-muted mb-1">' + esc(ppL('Tes partenaires contre eux', 'Je partners tegen hen')) + '</p>' +
            '<div class="space-y-1">' + mk.map(function (p) {
                return '<div class="flex justify-between gap-2 text-[12px]"><span class="text-padel-navy font-semibold truncate">' + esc(p) + '</span><span class="text-padel-muted font-bold shrink-0">' + esc(summaryText(mates[p])) + '</span></div>';
            }).join('') + '</div>';
        const tips = window.ppGetTips ? ppGetTips().filter(function (t) { return t.status !== 'done'; }).slice(0, 3) : [];
        if (tips.length) why += '<div class="mt-2.5"><p class="text-[11px] font-semibold text-padel-muted mb-1">' + esc(ppL('Tes conseils à travailler', 'Je tips om te oefenen')) + '</p><div class="space-y-1">' +
            tips.map(function (t) { return '<p class="text-[12px] text-padel-navy leading-snug">' + (t.theme ? '<span class="meta-chip mr-1">' + esc(t.theme) + '</span>' : '') + esc(t.text) + '</p>'; }).join('') + '</div></div>';
        why += '<button type="button" onclick="ppPairPlan()" class="pp-ai-btn mt-3">' +
            ppSvg('<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>', 14) +
            '<span>' + esc(ppL('Préparer un plan de jeu (IA)', 'Spelplan voorbereiden (AI)')) + '</span></button>';
        html += block(esc(ppL('Pourquoi je perds contre eux', 'Waarom ik van hen verlies')), why, 'pp-why');

        // Commentaires
        const com = list.filter(function (m) { return (m.comments || '').trim(); });
        if (com.length) {
            const shown = showAll ? com : com.slice(0, 4);
            let c = '<div class="space-y-1.5">' + shown.map(function (m) {
                return '<div class="input-bg rounded-xl border border-padel-border p-2.5 space-y-1"><div class="flex items-center gap-2">' +
                    '<span class="res-square ' + resultClass(m) + '" style="width:22px;height:22px;border-radius:7px;font-size:12px;flex-shrink:0">' + resultLetter(m) + '</span>' +
                    '<span class="text-[11px] text-padel-muted truncate">' + esc(matchDayStr(m) + ' · ' + ppL('avec ', 'met ') + (m.partner || '-') + ' · ' + (m.score || '')) + '</span></div>' +
                    '<p class="text-[13px] text-padel-navy leading-snug whitespace-pre-line break-words">' + esc(m.comments.trim()) + '</p></div>';
            }).join('') + '</div>';
            if (com.length > 4) c += '<button type="button" onclick="ppPairToggleComments()" class="text-[12px] font-bold text-padel-terracotta mt-1.5">' +
                esc(showAll ? ppL('Voir moins', 'Minder tonen') : ppL('Voir les ' + com.length + ' commentaires', 'Alle ' + com.length + ' opmerkingen tonen')) + '</button>';
            html += block(esc(ppL('Commentaires des matchs', 'Opmerkingen bij de matchen')) + ' (' + com.length + ')', c);
        }

        html += playerSection(ppL('Contre', 'Tegen'), list, false);
        box.innerHTML = '<div class="space-y-4">' + html + '</div>';
    }

    window.openPairHistory = function (a, b) {
        pair = [a, b];
        showAll = false;
        openPlayerName = null;
        render();
        document.getElementById('modal-player').style.display = 'flex';
        const box = document.getElementById('player-sheet-content');
        if (box) box.scrollTop = 0;
    };
    window.ppPairToggleComments = function () { showAll = !showAll; render(); };
    window.ppPairPlan = function () {
        if (!pair || !window.ppBuildGamePlan) return;
        ppOpenAiExport(ppL('Plan de jeu contre ', 'Spelplan tegen ') + pair[0] + ' & ' + pair[1], ppBuildGamePlan(pair.slice()));
    };

    // La fiche d'un joueur remplace la fiche paire ; fermer oublie la paire
    const _prevOpen = openPlayerHistory;
    openPlayerHistory = function () { pair = null; return _prevOpen.apply(this, arguments); };
    window.openPlayerHistory = openPlayerHistory;
    const _prevClose = closePlayerHistory;
    closePlayerHistory = function () { pair = null; return _prevClose.apply(this, arguments); };
    window.closePlayerHistory = closePlayerHistory;
    // Après une modification de match, la fiche paire ouverte se met à jour
    const _prevWeekly = renderWeeklySchedule;
    renderWeeklySchedule = function () { _prevWeekly.apply(this, arguments); if (pair) render(); };
    window.renderWeeklySchedule = renderWeeklySchedule;
})();
