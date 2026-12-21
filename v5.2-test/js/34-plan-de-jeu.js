/* PadelPulse v5.2 : « Pourquoi je perds » complet + plan de jeu à demander à une IA
 *
 * Dans la fiche d'un joueur (Bilan joueurs → toucher un joueur) :
 * - l'encadré « Pourquoi je perds contre lui/elle » montre aussi tes conseils encore à travailler ;
 * - bouton « Préparer un plan de jeu (IA) » : l'app rédige un texte qui commence par
 *   « Crée-moi un plan de jeu… » avec ton historique contre ce joueur (bilan, scores, points perdus,
 *   tags, commentaires, conseils). Tu le copies ou le partages vers l'IA de ton choix.
 *   Rien n'est envoyé automatiquement : l'app reste sans compte et sans serveur.
 * La même fenêtre sert au bouton « Demander un plan d'entraînement à une IA » de « Mon bilan ».
 */
(function () {
    function esc(s) { return ppEsc(String(s == null ? '' : s)); }
    function dateKey(m) { return window.ppTsOf ? ppTsOf(m) : (m.timestamp || 0); }
    function resWord(m) {
        if (m.result === 'VICTOIRE') return ppL('Victoire', 'Overwinning');
        if (m.result === 'DÉFAITE') return ppL('Défaite', 'Nederlaag');
        return ppL('Match nul', 'Gelijkspel');
    }
    function isFemale(name) {
        const info = (typeof playersDatabase !== 'undefined' && playersDatabase[name]) || {};
        return info.gender === 'F' || /D$/i.test(info.rank || '');
    }
    function openTips() {
        return window.ppGetTips ? ppGetTips().filter(function (t) { return t.status !== 'done'; })
            .sort(function (a, b) { return (a.status === 'doing' ? 0 : 1) - (b.status === 'doing' ? 0 : 1) || (b.ts || 0) - (a.ts || 0); }) : [];
    }

    // ---------- Fenêtre « Texte pour l'IA » ----------
    function ensureModal() {
        let m = document.getElementById('pp-ai-modal');
        if (m) return m;
        m = document.createElement('div');
        m.id = 'pp-ai-modal';
        m.className = 'fixed inset-0 bg-slate-900/70 backdrop-blur-sm flex items-end sm:items-center justify-center';
        m.style.cssText = 'display:none;z-index:70';
        m.innerHTML =
            '<div class="card-bg w-full max-w-[420px] rounded-t-3xl sm:rounded-3xl border border-padel-border p-4 pb-6 space-y-3 shadow-2xl max-h-[90vh] flex flex-col">' +
            '<div class="flex justify-between items-center gap-2 shrink-0"><h3 id="pp-ai-title" class="font-extrabold text-[15px] text-padel-navy truncate"></h3>' +
            '<button type="button" id="pp-ai-x" class="w-9 h-9 shrink-0 rounded-full input-bg text-padel-muted flex items-center justify-center" aria-label="' + esc(ppL('Fermer', 'Sluiten')) + '"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" class="pointer-events-none"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>' +
            '<p class="text-[12px] text-padel-muted leading-snug shrink-0">' + esc(ppL(
                'Copie ce texte et colle-le dans l’IA de ton choix (ChatGPT, Claude, Gemini…). Tu peux le modifier avant. Rien n’est envoyé automatiquement.',
                'Kopieer deze tekst en plak hem in de AI van je keuze (ChatGPT, Claude, Gemini…). Je kunt hem eerst aanpassen. Er wordt niets automatisch verstuurd.')) + '</p>' +
            '<textarea id="pp-ai-text" class="w-full input-bg border border-padel-border rounded-xl p-2.5 text-[12px] text-padel-navy leading-snug flex-1 min-h-[220px]" style="resize:none"></textarea>' +
            '<p id="pp-ai-msg" class="text-[12px] font-bold text-emerald-600 text-center shrink-0" style="display:none"></p>' +
            '<div class="grid grid-cols-2 gap-2 shrink-0">' +
            '<button type="button" id="pp-ai-copy" class="w-full input-bg border border-padel-border text-padel-navy font-extrabold py-2.5 rounded-xl text-[13px]">' + esc(ppL('Copier', 'Kopiëren')) + '</button>' +
            '<button type="button" id="pp-ai-share" class="w-full bg-padel-terracotta hover:bg-padel-terracottaHover text-white font-extrabold py-2.5 rounded-xl text-[13px]">' + esc(ppL('Partager', 'Delen')) + '</button></div></div>';
        document.body.appendChild(m);
        m.addEventListener('click', function (e) { if (e.target === m) close(); });
        m.querySelector('#pp-ai-x').onclick = close;
        m.querySelector('#pp-ai-copy').onclick = copy;
        m.querySelector('#pp-ai-share').onclick = share;
        return m;
    }
    function close() { const m = document.getElementById('pp-ai-modal'); if (m) m.style.display = 'none'; }
    function msg(t) { const p = document.getElementById('pp-ai-msg'); if (!p) return; p.textContent = t; p.style.display = t ? '' : 'none'; }
    function text() { const t = document.getElementById('pp-ai-text'); return t ? t.value : ''; }
    async function copy() {
        const v = text();
        let ok = false;
        try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(v); ok = true; } } catch (e) {}
        if (!ok) {
            const t = document.getElementById('pp-ai-text');
            try { t.focus(); t.select(); t.setSelectionRange(0, v.length); ok = document.execCommand('copy'); } catch (e) {}
            try { t.blur(); } catch (e) {}
        }
        msg(ok ? ppL('Texte copié : colle-le dans ton IA.', 'Tekst gekopieerd: plak hem in je AI.') : ppL('Copie impossible : sélectionne le texte et copie-le à la main.', 'Kopiëren lukt niet: selecteer de tekst en kopieer hem zelf.'));
    }
    async function share() {
        const v = text();
        try {
            if (typeof ppIsNative === 'function' && ppIsNative() && ppHasPlugin('Share')) {
                await window.Capacitor.Plugins.Share.share({ title: 'PadelPulse', text: v });
                return;
            }
            if (navigator.share) { await navigator.share({ text: v }); return; }
        } catch (e) {
            if (e && (e.name === 'AbortError' || /cancel/i.test(String(e.message || e)))) return;
        }
        copy();
    }
    window.ppOpenAiExport = function (title, body) {
        const m = ensureModal();
        m.querySelector('#pp-ai-title').textContent = title;
        m.querySelector('#pp-ai-text').value = body;
        msg('');
        m.style.display = 'flex';
        m.querySelector('#pp-ai-text').scrollTop = 0;
    };

    // ---------- Texte « plan de jeu » contre un joueur ----------
    // name : un joueur (texte) ou une paire (tableau de 2 noms)
    function buildPrompt(name) {
        const isPair = Array.isArray(name);
        const names = isPair ? name : [name];
        const keys = names.map(normName);
        const key = keys[0];
        const fem = !isPair && isFemale(name);
        const him = isPair ? ppL('eux', 'hen') : (fem ? ppL('elle', 'haar') : ppL('lui', 'hem'));
        const against = sortByDateDesc(matches.filter(function (m) {
            const opp = oppNamesOf(m).map(normName);
            return keys.every(function (k) { return opp.indexOf(k) !== -1; });
        }));
        const label = isPair ? names.map(function (n) { const i = playersDatabase[n] || {}; return n + (i.rank ? ' (' + i.rank + ')' : ''); }).join(' & ') : name;
        const info = isPair ? {} : (playersDatabase[name] || {});
        const L = [];
        L.push(ppL(
            'Crée-moi un plan de jeu pour mon prochain match de padel contre ' + (isPair ? 'la paire ' : '') + label + (info.rank ? ' (niveau ' + info.rank + ')' : '') + '. Voici mon historique contre ' + him + ', noté dans mon carnet PadelPulse.',
            'Maak een spelplan voor mijn volgende padelmatch tegen ' + (isPair ? 'het duo ' : '') + label + (info.rank ? ' (niveau ' + info.rank + ')' : '') + '. Hier is mijn geschiedenis tegen ' + him + ', bijgehouden in mijn PadelPulse-boek.'));
        L.push('');
        L.push(ppL('Bilan : ', 'Balans: ') + summaryText(against));
        // Ses partenaires
        const pairs = {};
        against.forEach(function (m) {
            const mate = oppNamesOf(m).filter(function (o) { return normName(o) !== key; })[0] || '';
            if (mate && !/^(adversaires?|tegenstanders?)( ?\d)?$/i.test(mate)) (pairs[mate] = pairs[mate] || []).push(m);
        });
        const pk = isPair ? [] : Object.keys(pairs).sort(function (a, b) { return pairs[b].length - pairs[a].length; }).slice(0, 4);
        if (pk.length) L.push(ppL('Ses partenaires : ', 'Partners: ') + pk.map(function (p) { return name + ' & ' + p + ' (' + summaryText(pairs[p]) + ')'; }).join(' ; '));
        // Mon côté
        const sides = {};
        against.forEach(function (m) {
            if (!m.courtPosition) return;
            const s = sides[m.courtPosition] = sides[m.courtPosition] || { t: 0, w: 0 };
            s.t++; if (m.result === 'VICTOIRE') s.w++;
        });
        const sk = Object.keys(sides);
        if (sk.length) L.push(ppL('Mon côté sur le terrain : ', 'Mijn kant op het terrein: ') + sk.map(function (s) {
            return (s === 'Gauche' ? ppL('gauche', 'links') : ppL('droite', 'rechts')) + ' (' + sides[s].t + ' ' + ppL('matchs', 'matchen') + ', ' + sides[s].w + ' ' + ppL(sides[s].w > 1 ? 'gagnés' : 'gagné', 'gewonnen') + ')';
        }).join(', '));
        // Points perdus (défaites)
        const lp = {};
        against.filter(function (m) { return m.result === 'DÉFAITE'; }).forEach(function (m) {
            (window.ppLostKeys ? ppLostKeys(m) : (m.lostPoints || [])).forEach(function (k) { lp[k] = (lp[k] || 0) + 1; });
        });
        const lk = Object.keys(lp).sort(function (a, b) { return lp[b] - lp[a]; });
        if (lk.length) L.push(ppL('Où j’ai perdu des points dans mes défaites contre ' + him + ' : ', 'Waar ik punten verloor in mijn nederlagen tegen ' + him + ': ') +
            lk.map(function (k) { return (window.ppLostLabel ? ppLostLabel(k) : k) + ' (' + lp[k] + '×)'; }).join(', '));
        if (isPair) {
            const mates = {};
            against.forEach(function (m) { const p = (m.partner || '').trim(); if (p) (mates[p] = mates[p] || []).push(m); });
            const mk = Object.keys(mates).sort(function (a, b) { return mates[b].length - mates[a].length; }).slice(0, 4);
            if (mk.length) L.push(ppL('Mes partenaires contre eux : ', 'Mijn partners tegen hen: ') + mk.map(function (p) { return p + ' (' + summaryText(mates[p]) + ')'; }).join(' ; '));
        }
        // Matchs (10 derniers)
        L.push('');
        L.push(ppL('Mes derniers matchs contre ' + him + ' :', 'Mijn laatste matchen tegen ' + him + ':'));
        against.slice(0, 10).forEach(function (m) {
            let line = '- ' + matchDayStr(m) + ' · ' + resWord(m) + ' ' + (m.score || '') + ' · ' + ppL('avec ', 'met ') + (m.partner || '-') + ' · vs ' + (m.opponents || '-');
            if (m.location) line += ' · ' + m.location;
            if (m.type === 'competition') line += ' · ' + ppL('compétition', 'competitie');
            const tags = (m.tags || []).map(function (t) { return typeof window.t === 'function' ? window.t(t) : t; });
            if (tags.length) line += ' · tags : ' + tags.join(', ');
            if (m.ressenti && window.ppRessentiLabel) line += ' · ' + ppL('ressenti : ', 'gevoel: ') + ppRessentiLabel(m.ressenti).toLowerCase();
            if ((m.comments || '').trim()) line += ' · ' + ppL('mon commentaire : ', 'mijn opmerking: ') + '« ' + m.comments.trim().replace(/\s+/g, ' ') + ' »';
            L.push(line);
        });
        // Conseils
        const tips = openTips();
        if (tips.length) {
            L.push('');
            L.push(ppL('Conseils reçus que je travaille en ce moment :', 'Tips die ik nu oefen:'));
            tips.slice(0, 6).forEach(function (t) { L.push('- ' + (t.theme ? t.theme + ' : ' : '') + t.text); });
        }
        L.push('');
        L.push(ppL(
            'Donne-moi : 1) ce qui explique probablement mes défaites contre ' + him + ', 2) une tactique simple pour ce match (placement, coups à privilégier et à éviter, service et retour), 3) trois points d’attention à garder en tête pendant le match. Réponds de façon courte et concrète.',
            'Geef me: 1) wat mijn nederlagen tegen ' + him + ' waarschijnlijk verklaart, 2) een eenvoudige tactiek voor deze match (positie, slagen om te kiezen en te vermijden, opslag en return), 3) drie aandachtspunten tijdens de match. Antwoord kort en concreet.'));
        return L.join('\n');
    }

    // ---------- Ajouts dans la fiche ----------
    const AI_ICON = '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>';
    const _prevRender = renderPlayerHistory;
    renderPlayerHistory = function () {
        _prevRender.apply(this, arguments);
        if (!openPlayerName) return;
        const box = document.getElementById('player-sheet-content');
        if (!box) return;
        const key = normName(openPlayerName);
        const against = matches.filter(function (m) { return oppNamesOf(m).some(function (o) { return normName(o) === key; }); });
        if (!against.length) return;
        const him = isFemale(openPlayerName) ? ppL('elle', 'haar') : ppL('lui', 'hem');
        let why = box.querySelector('.pp-sheet-block.pp-why');
        // Conseils à travailler (dans l'encadré « Pourquoi je perds »)
        const tips = openTips();
        if (why && tips.length) {
            const d = document.createElement('div');
            d.className = 'mt-2.5';
            d.innerHTML = '<p class="text-[11px] font-semibold text-padel-muted mb-1">' + esc(ppL('Tes conseils à travailler', 'Je tips om te oefenen')) + '</p>' +
                '<div class="space-y-1">' + tips.slice(0, 3).map(function (t) {
                    return '<p class="text-[12px] text-padel-navy leading-snug">' + (t.theme ? '<span class="meta-chip mr-1">' + esc(t.theme) + '</span>' : '') + esc(t.text) + '</p>';
                }).join('') + '</div>';
            why.appendChild(d);
        }
        if (!why) {
            // Pas de défaite contre ce joueur : petit encadré pour le bouton seul
            why = document.createElement('div');
            why.className = 'pp-sheet-block pp-why';
            why.innerHTML = '<p class="text-[11px] font-bold text-padel-muted uppercase tracking-wider mb-1.5">' + esc(ppL('Prochain match contre ', 'Volgende match tegen ') + him) + '</p>';
            const first = box.firstChild;
            const wrap = first && first.classList && first.classList.contains('space-y-4') ? first : null;
            if (wrap) wrap.appendChild(why); else box.insertBefore(why, box.firstChild);
        }
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pp-ai-btn mt-3';
        b.innerHTML = ppSvg(AI_ICON, 14) + '<span>' + esc(ppL('Préparer un plan de jeu (IA)', 'Spelplan voorbereiden (AI)')) + '</span>';
        const name = openPlayerName;
        b.onclick = function () { ppOpenAiExport(ppL('Plan de jeu contre ', 'Spelplan tegen ') + name, buildPrompt(name)); };
        why.appendChild(b);
    };
    window.renderPlayerHistory = renderPlayerHistory;
    window.ppBuildGamePlan = buildPrompt;
})();
