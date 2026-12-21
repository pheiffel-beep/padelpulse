/* PadelPulse v5.2 : écran « Tous les joueurs »
 *
 * Avant : « Voir plus (41 de plus) » dépliait toute la liste dans l'accueil ; la page devenait très
 * longue et « Réduire » se retrouvait tout en bas.
 * Maintenant :
 * - L'accueil ne change pas (aperçu des 3 premiers joueurs).
 * - « Voir plus » ouvre la carte « Bilan Joueurs & Ratios » en plein écran : flèche retour en haut,
 *   recherche et filtres Tous / Partenaires / Adversaires fixés en haut pendant le défilement.
 * - Un petit bouton « ↑ » apparaît quand on a beaucoup défilé.
 * - La flèche retour (ou le bouton retour d'Android) ramène exactement au même endroit de l'accueil.
 */
(function () {
    let open = false;
    let savedScroll = [0, 0];
    let card = null, head = null, upBtn = null;

    function getCard() {
        const list = document.getElementById('partners-list');
        return list ? list.closest('.card-bg') : null;
    }
    function scroller() { return document.getElementById('main-content'); }

    function build() {
        card = getCard();
        if (!card || head) return;
        head = document.createElement('div');
        head.className = 'pp-full-head';
        head.innerHTML =
            '<button type="button" class="pp-full-back" aria-label="' + ppEsc(ppL('Retour', 'Terug')) + '">' +
            '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" class="pointer-events-none"><path d="m15 18-6-6 6-6"/></svg></button>' +
            '<span class="flex-1 min-w-0"><span class="block text-[16px] font-extrabold text-padel-navy truncate">' + ppEsc(ppL('Tous les joueurs', 'Alle spelers')) + '</span>' +
            '<span class="pp-full-count block text-[11px] text-padel-muted"></span></span>';
        head.querySelector('button').onclick = function () { history.state && history.state.ppPlayers ? history.back() : close(); };
        card.insertBefore(head, card.firstChild);
        // Recherche + filtres : fixés en haut
        const search = document.getElementById('player-search-input');
        const tools = search ? search.closest('.space-y-2') : null;
        if (tools) tools.classList.add('pp-full-tools');
        upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'pp-up-btn';
        upBtn.setAttribute('aria-label', ppL('Remonter en haut', 'Naar boven'));
        upBtn.innerHTML = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" class="pointer-events-none"><path d="m18 15-6-6-6 6"/></svg>';
        upBtn.onclick = function () { card.scrollTo({ top: 0, behavior: 'smooth' }); };
        card.appendChild(upBtn);
        card.addEventListener('scroll', function () {
            if (!open) return;
            upBtn.classList.toggle('is-on', card.scrollTop > 400);
        }, { passive: true });
    }

    function updateCount() {
        if (!head) return;
        const n = document.querySelectorAll('#partners-list > div').length;
        head.querySelector('.pp-full-count').textContent = n ? ppL(n + ' joueur' + (n > 1 ? 's' : ''), n + ' ' + (n > 1 ? 'spelers' : 'speler')) : '';
    }

    function openFull() {
        build();
        if (!card) return;
        const sc = scroller();
        savedScroll = [sc ? sc.scrollTop : 0, window.scrollY || (document.scrollingElement ? document.scrollingElement.scrollTop : 0)];
        open = true;
        showAllPlayers = true;
        card.classList.add('pp-fullplayers');
        document.body.classList.add('pp-full-open');
        renderPlayersStats();
        card.scrollTop = 0;
        upBtn.classList.remove('is-on');
        try { history.pushState({ ppPlayers: true }, ''); } catch (e) {}
    }
    function close() {
        if (!open) return;
        open = false;
        showAllPlayers = false;
        card.classList.remove('pp-fullplayers');
        document.body.classList.remove('pp-full-open');
        renderPlayersStats();
        const sc = scroller();
        if (sc) sc.scrollTop = savedScroll[0];
        window.scrollTo(0, savedScroll[1]);
    }
    window.addEventListener('popstate', function () { if (open) close(); });

    // « Voir plus » ouvre le plein écran (le bouton « Réduire » n'existe plus)
    toggleAllPlayers = function () { if (open) { history.state && history.state.ppPlayers ? history.back() : close(); } else openFull(); };
    window.toggleAllPlayers = toggleAllPlayers;

    // Changer de filtre ne doit pas replier la liste en plein écran
    const _prevFilter = setPlayerFilter;
    setPlayerFilter = function () {
        _prevFilter.apply(this, arguments);
        if (open) { showAllPlayers = true; renderPlayersStats(); }
    };
    window.setPlayerFilter = setPlayerFilter;

    const _prevRender = renderPlayersStats;
    renderPlayersStats = function () {
        if (open) showAllPlayers = true;
        _prevRender.apply(this, arguments);
        if (open) updateCount();
    };
    window.renderPlayersStats = renderPlayersStats;

    window.ppClosePlayersFull = close;
})();
