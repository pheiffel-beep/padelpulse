/* PadelPulse v5.2 : filtre des statistiques par club
 *
 * - Dans le bloc bleu de l'accueil, à côté de la période : « Tous les clubs » ou un club précis.
 * - Le filtre s'applique à tout ce qui utilise la sélection de l'accueil (cases, cartes, série,
 *   progression, bilan, dernières parties), comme Amicaux / Compétitions.
 * - Il n'apparaît que si au moins 2 clubs ont été encodés. Il n'est pas mémorisé : au prochain
 *   lancement, on revient à « Tous les clubs ».
 */
(function () {
    let clubFilter = '';

    function clubOf(m) { return (m.location || '').trim(); }
    function sameClub(a, b) { return a.toLowerCase() === b.toLowerCase(); }

    const _prevGet = getFilteredMatches;
    getFilteredMatches = function () {
        const list = _prevGet.apply(this, arguments);
        if (!clubFilter) return list;
        return list.filter(function (m) { return sameClub(clubOf(m), clubFilter); });
    };
    window.getFilteredMatches = getFilteredMatches;

    function clubsList() {
        const map = {};
        matches.forEach(function (m) {
            const c = clubOf(m);
            if (!c) return;
            const k = c.toLowerCase();
            if (!map[k]) map[k] = { name: c, n: 0 };
            map[k].n++;
        });
        return Object.values(map).sort(function (a, b) { return b.n - a.n || a.name.localeCompare(b.name, 'fr'); });
    }

    function renderSelect() {
        const period = document.getElementById('time-period-select');
        if (!period) return;
        const holder = period.parentNode;
        let sel = document.getElementById('pp-club-select');
        const list = clubsList();
        if (clubFilter && !list.some(function (c) { return sameClub(c.name, clubFilter); })) clubFilter = '';
        if (list.length < 2 && !clubFilter) { if (sel) sel.style.display = 'none'; return; }
        if (!sel) {
            holder.classList.add('pp-hero-selects');
            sel = document.createElement('select');
            sel.id = 'pp-club-select';
            sel.className = 'hero-select';
            sel.setAttribute('aria-label', ppL('Club', 'Club'));
            sel.onchange = function () {
                clubFilter = sel.value;
                sel.classList.toggle('is-set', !!clubFilter);
                updateStats(); renderMatches();
            };
            holder.appendChild(sel);
        }
        sel.style.display = '';
        sel.innerHTML = '';
        const all = document.createElement('option');
        all.value = '';
        all.textContent = ppL('Tous les clubs', 'Alle clubs');
        sel.appendChild(all);
        list.forEach(function (c) {
            const o = document.createElement('option');
            o.value = c.name;
            o.textContent = c.name + ' (' + c.n + ')';
            sel.appendChild(o);
        });
        sel.value = clubFilter;
        sel.classList.toggle('is-set', !!clubFilter);
    }

    const _prevUpdate = updateStats;
    updateStats = function () {
        renderSelect();
        _prevUpdate.apply(this, arguments);
    };
    window.updateStats = updateStats;

    window.ppClubFilter = function () { return clubFilter; };
})();
