/* ============================================================
   ORACOLO DEL DISSENSO — logica della pagina principale
   Tutto statico: legge i JSON in /data e costruisce le sezioni.
   I grafici li disegna js/grafici.js, condiviso con la pagina dei dati.
   Nessuna libreria esterna.
   ============================================================ */

const IMG = (slug, n, min = false) =>
  `assets/carte/${String(n).padStart(2, '0')}-${slug}${min ? '-min' : ''}.webp`;

const stato = { carte: [], perNumero: new Map(), lingua: 'it' };

/* ---------- le carte in due lingue ----------
   Dal 10/11/2026 ogni carta in data/carte.json porta accanto ai campi italiani
   i gemelli in inglese (nome_en, testo_en, spiegazione_en…). Il sito resta in
   italiano: cambia solo quello che si legge aprendo una carta, perché è lì che
   sta il testo, e la scelta vale anche per le carte aperte dopo.
   Se un campo inglese manca, si ricade sull'italiano invece di lasciare un
   buco: una traduzione incompleta non deve rompere la pagina. */
const INGLESE = {
  dritta: 'Upright', rovescia: 'Reversed', reale: 'In the real world',
  copia: 'Copy the link to this card', copiato: 'Link copied',
  passa: 'Leggi in italiano', nota: 'The 22 cards can also be read in Italian.',
};
const ITALIANO = {
  dritta: 'Dritta', rovescia: 'Rovescia', reale: 'Nel mondo reale',
  copia: 'Copia il link a questa carta', copiato: 'Link copiato',
  passa: 'Read in English', nota: 'Le 22 carte si possono leggere anche in inglese.',
};
const etichette = () => (stato.lingua === 'en' ? INGLESE : ITALIANO);

function inLingua(c, campo) {
  const en = c[campo + '_en'];
  if (stato.lingua !== 'en') return c[campo];
  if (Array.isArray(en)) return en.length ? en : c[campo];
  return en || c[campo];
}

/* La lingua scelta resta per la visita, e anche per quelle dopo: chi legge in
   inglese non deve ripremere il tasto a ogni carta. Se il browser blocca la
   memoria (finestra anonima, impostazioni), si riparte dall'italiano. */
function leggiLinguaSalvata() {
  try {
    if (localStorage.getItem('oracolo-lingua') === 'en') stato.lingua = 'en';
  } catch (e) { /* senza memoria si resta in italiano */ }
}

function cambiaLingua() {
  stato.lingua = stato.lingua === 'en' ? 'it' : 'en';
  try { localStorage.setItem('oracolo-lingua', stato.lingua); } catch (e) {}
  document.querySelectorAll('[data-lingua]').forEach((b) => {
    b.textContent = etichette().passa;
  });
  document.querySelectorAll('[data-lingua-nota]').forEach((n) => {
    n.textContent = etichette().nota;
  });
  const aperta = document.getElementById('scheda');
  if (aperta && aperta.open && stato.cartaAperta != null) {
    riempiScheda(stato.perNumero.get(stato.cartaAperta));
  }
}

async function carica(nome) {
  // `no-cache` non vuol dire «non usare la cache»: vuol dire «chiedi sempre al
  // server se è cambiato». Senza, chi ha già visitato il sito continuerebbe a
  // vedere i numeri del sondaggio vecchi anche dopo un aggiornamento.
  const r = await fetch(`data/${nome}.json`, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`data/${nome}.json non trovato`);
  return r.json();
}

/* ---------- barra di avanzamento + nav ---------- */

function avanzamento() {
  const barra = document.getElementById('barra');
  const nav = document.getElementById('nav');
  const soglia = document.getElementById('soglia');

  const aggiorna = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    barra.style.width = `${max > 0 ? (scrollY / max) * 100 : 0}%`;
    nav.classList.toggle('visibile', scrollY > soglia.offsetHeight * 0.6);
  };
  addEventListener('scroll', aggiorna, { passive: true });
  aggiorna();
}

/* ---------- ventaglio della soglia ---------- */

function ventaglio() {
  const carte = document.querySelectorAll('.soglia__ventaglio img');
  addEventListener('scroll', () => {
    const p = Math.min(1, scrollY / innerHeight);
    carte.forEach((c) => {
      const i = Number(c.dataset.v) - 3;      // −2 … +2
      c.style.transform =
        `rotate(${i * 13 + i * 22 * p}deg) translateY(${Math.abs(i) * 0.5 + p * 6}rem) scale(${1 - p * .15})`;
      c.style.opacity = String(Math.max(0, .26 - p * .26));
    });
  }, { passive: true });
}

/* ============================================================
   SEZIONE — sondaggio
   ============================================================ */

/* Il tasto «+» che apre e chiude un blocco di testo.
   Il blocco arriva APERTO: se JavaScript non parte, o non parte in tempo,
   il testo si legge lo stesso. E' questo codice a chiuderlo, e solo dopo
   aver messo il tasto per riaprirlo: cosi' non si puo' arrivare a una
   pagina con del testo nascosto e niente per tirarlo fuori.
   `blocco` deve avere gia' un id: e' quello che il tasto dichiara di
   comandare, ed e' come i lettori di schermo capiscono che le due cose
   sono la stessa. */
function tastoPiu(blocco, etichette) {
  const tasto = el('button', 'btn btn--ghost tasto-piu');
  tasto.type = 'button';
  tasto.setAttribute('aria-controls', blocco.id);

  const mostra = (aperto) => {
    blocco.hidden = !aperto;
    tasto.setAttribute('aria-expanded', String(aperto));
    // il segno fa da etichetta, quindi il lettore di schermo ha bisogno
    // di una frase vera al posto suo
    tasto.setAttribute('aria-label', aperto ? etichette.chiudi : etichette.apri);
    tasto.textContent = aperto ? '−' : '+';
  };

  mostra(false);
  tasto.addEventListener('click', () => mostra(blocco.hidden));
  return tasto;
}

/* Il «+» che apre il resto della visione, in apertura di sito. */
function piuVisione() {
  const oltre = document.getElementById('visione-oltre');
  if (!oltre) return;
  const tasto = tastoPiu(oltre, {
    apri: 'Leggi il resto della nostra visione',
    chiudi: 'Chiudi il resto della nostra visione',
  });
  tasto.classList.add('visione__piu');
  oltre.after(tasto);
}

function sezioneSondaggio(d) {
  const s = document.getElementById('dati');
  const intro = el('div', 'capitolo__intro');
  intro.innerHTML =
    `<p class="capitolo__numero">${esc(s.dataset.capitolo)}</p>` +
    `<p class="occhiello">${esc(d.meta.occhiello)}</p>` +
    badge(d.placeholder, 'dati parziali — questionario ancora aperto') +
    `<h2 class="titolo-grosso">${esc(d.meta.titolo)}</h2>` +
    `<p class="lead">${esc(d.meta.sommario)}</p>`;
  s.append(intro);

  // Il numero grande apre il capitolo, attaccato al sommario: è il dato che dà
  // la misura di tutti gli altri. La riga «N rispondenti · questionario ancora
  // aperto» che stava qui sotto diceva le stesse due cose in grigio piccolo,
  // due schermate prima del numero che le dice in grande.
  const apre = d.sezioni.flatMap((sez) => sez.blocchi).find((b) => b.apertura);
  if (apre) {
    const box = el('div', 'apertura');
    box.append(bloccoGrande(apre, 'blocco--apertura'));
    if (apre.azioni) box.append(tastiAzioni(apre.azioni));
    s.append(box);
  }

  const scrolly = el('div', 'scrolly');

  // Le parti marcate `inPagina: false` si leggono solo nella pagina di tutti
  // i dati: qui resta il minimo che si scorre in una schermata.
  const inPagina = d.sezioni.filter((sez) => sez.inPagina !== false);
  // Il tasto in fondo porta a tutti i numeri del sondaggio, non solo a quelli
  // della parte che si è appena letta.
  const domande = d.sezioni
    .flatMap((sez) => sez.blocchi).filter((b) => !b.soloInPagina).length;

  /* Un solo grafico per parte, quello che racconta la storia; tutti gli
     altri stanno nella pagina dei dati, da cui si stampa anche il PDF dei
     risultati completi.
     Dal 05/12/2026 il titolo della parte non ha piu' una fascia sua: sta
     nella colonna di sinistra, accanto al grafico, e il sottotitolo e' il
     titolo del grafico stesso. Prima il titolo grande, il suo sommario e la
     figura occupavano due schermate per dire una cosa sola, e il commento
     del grafico ripeteva il titolo appena letto. */
  inPagina.forEach((sez) => {
    const b = perLaHome(sez.blocchi.find((x) => x.evidenza) || sez.blocchi[0]);
    const blocco = el('div', 'blocco blocco--parte');
    blocco.append(
      el('div', 'blocco__testo',
        `<h3 class="sottosezione__titolo">${esc(sez.titolo)}</h3>` +
        `<p class="sottosezione__testo">${esc(b.titolo)}</p>`),
      el('div', 'blocco__figura'));
    blocco.querySelector('.blocco__figura').append(costruisciGrafico(b));

    /* La legenda «giornalisti / attivisti» nasce attaccata sopra le barre:
       li' stava a un passo dal grafico e sembrava una sua riga. Qui la si
       sposta sotto il sottotitolo, nella colonna di sinistra, che era anche
       la piu' corta delle due. Si muove solo in home: nella pagina di tutti
       i dati il grafico resta come l'ha costruito js/grafici.js. */
    const legenda = blocco.querySelector('.temi__legenda');
    if (legenda) blocco.querySelector('.blocco__testo').append(legenda);

    scrolly.append(blocco);

    // Una parte può avere i suoi inviti; altrimenti non mette niente, perché
    // il rimando ai numeri completi è uno solo e chiude il capitolo.
    if (sez.azioni) scrolly.append(tastiAzioni(sez.azioni));
  });
  /* Un tasto solo, in fondo a tutto: le fasce qui sopra sono un assaggio, e
     la porta ai numeri completi va aperta una volta sola.
     Dal 06/12/2026 sta DENTRO alla colonna del grafico, attaccato alle
     barre. Prima era una riga a parte sotto al blocco: fra il grafico e il
     tasto passavano il fondo del blocco e l'inizio della riga nuova, cioe'
     mezza schermata di nero per un tasto che e' la coda del grafico, non un
     capitolo a se'. */
  const vaia = el('p', 'sottosezione__vaia sottosezione__vaia--chiusura',
    `<a class="btn btn--ghost" href="dati.html">Vedi tutte le risposte</a>` +
    `<span>tutte le ${domande} domande del questionario, con i numeri ` +
    `in tabella</span>`);
  const figure = scrolly.querySelectorAll('.blocco--parte .blocco__figura');
  (figure.length ? figure[figure.length - 1] : scrolly).append(vaia);
  s.append(scrolly);

  osservaGrafici([...s.querySelectorAll('.blocco')]);
}

/* I tasti sotto un blocco o sotto una parte. L'ultimo è quello pieno: è
   l'azione vera, gli altri sono rimandi. */
function tastiAzioni(azioni) {
  return el('p', 'sottosezione__vaia sottosezione__vaia--azioni',
    azioni.map((a, i) =>
      `<a class="btn${i === azioni.length - 1 ? '' : ' btn--ghost'}" href="${esc(a.dove)}"` +
      (a.esterno ? ' target="_blank" rel="noopener noreferrer"' : '') +
      `>${esc(a.testo)}</a>`).join(''));
}

/* La versione da homepage di un blocco. Se il blocco dice `primiInHome: N`,
   del grafico si mostrano solo le prime N posizioni: una classifica di undici
   voci, in anteprima, non si legge: si scorre. Nella pagina di tutti i dati
   il grafico resta intero — qui si lavora su una copia, non sull'originale. */
function perLaHome(b) {
  const quante = b && b.primiInHome;
  if (!quante || !b.grafico || !b.grafico.serie) return b;
  const g = Object.assign({}, b.grafico, {
    serie: b.grafico.serie.slice(0, quante),
  });
  // La nota «restano fuori N risposte» conta rispetto al grafico intero:
  // sotto tre voci su undici direbbe una cosa falsa. Va con l'originale,
  // nella pagina di tutti i dati.
  delete g.senzaTema;
  return Object.assign({}, b, { grafico: g });
}

function bloccoGrande(b, extra) {
  const alto = b.grafico.tipo === 'temi' || b.grafico.tipo === 'confronto' ||
    (b.grafico.serie && b.grafico.serie.length > 9);
  const blocco = el('div', 'blocco' + (alto ? ' blocco--largo' : '') +
    (extra ? ' ' + extra : ''));
  // Un blocco senza commento mostra il solo titolo e il grafico: il numero
  // parla da sé. Il segnaposto «testo da scrivere» non si stampa più in
  // pagina — quando il testo arriverà comparirà da solo.
  blocco.append(
    el('div', 'blocco__testo',
      `<h4>${esc(b.titolo)}</h4>` +
      (b.testo ? `<p>${esc(b.testo)}</p>` : '')),
    el('div', 'blocco__figura'));
  blocco.querySelector('.blocco__figura').append(costruisciGrafico(b));
  return blocco;
}


/* ============================================================
   SEZIONE — decreto
   ============================================================ */

/* Alla stampa i cassetti si aprono da soli: su carta un articolo chiuso è un
   articolo perso, e chi stampa vuole il decreto intero. Dopo la stampa
   tornano come erano. */
addEventListener('beforeprint', () => {
  document.querySelectorAll('.articolo__box:not([open])').forEach((d) => {
    d.dataset.riapri = '1';
    d.open = true;
  });
});
addEventListener('afterprint', () => {
  document.querySelectorAll('.articolo__box[data-riapri]').forEach((d) => {
    delete d.dataset.riapri;
    d.open = false;
  });
});

/* Gli articoli citano le norme vere: nei JSON i collegamenti si scrivono come
   [testo](indirizzo). Si escapa prima e si sostituisce dopo, così dal file dei
   contenuti non può arrivare HTML, e passano solo gli indirizzi http/https. */
function conLink(t) {
  return esc(t).replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    (_, testo, url) =>
      `<a href="${url}" target="_blank" rel="noopener noreferrer">${testo}</a>`);
}

/* I commi di un articolo, numerati come in un decreto vero. Le lettere a), b)
   stanno su righe proprie dentro il comma che le introduce: nel JSON sono
   separate da un a capo. */
function commiArticolo(testo) {
  const commi = Array.isArray(testo) ? testo : [testo];
  return '<ol class="commi">' + commi.map((c) => {
    const righe = String(c).split('\n');
    return `<li><p>${conLink(righe[0])}</p>` +
      (righe.length > 1
        ? `<p class="commi__lettere">${righe.slice(1).map(conLink).join('<br>')}</p>`
        : '') + '</li>';
  }).join('') + '</ol>';
}

/* NON PIU' USATA dal 05/12/2026 (vedi sezioneDecreto): resta perche'
   rimettere il preambolo in homepage sia questione di una riga.
   Epigrafe e primi paragrafi del preambolo; il testo intero sta in una
   pagina sua, per non seppellire gli articoli sotto la ricostruzione
   storica. Quanti paragrafi mostrare lo dice meta.estratto. */
function preamboloEsteso(p, pagina) {
  const box = el('section', 'preambolo');
  box.innerHTML =
    `<p class="occhiello">${esc(p.meta.occhiello)}</p>` +
    `<h3 class="preambolo__titolo">${esc(p.meta.titolo)}</h3>` +
    (p.epigrafe
      ? `<figure class="epigrafe">
           <blockquote>${esc(p.epigrafe.testo)}</blockquote>
           <figcaption>${esc(p.epigrafe.autore)}</figcaption>
         </figure>`
      : '') +
    p.paragrafi.slice(0, p.meta.estratto || 2)
      .map((t, i) => `<p${i === 0 ? ' class="lead"' : ''}>${esc(t)}</p>`).join('') +
    `<p class="preambolo__oltre">
       <a class="btn" href="${esc(pagina)}">Continua a leggere</a>
       <span>${p.paragrafi.length - (p.meta.estratto || 2)} paragrafi ancora ·
       la ricostruzione completa, dal 2001 a oggi</span>
     </p>`;
  return box;
}

function sezioneDecreto(d) {
  const s = document.getElementById('vera-sicurezza');

  const testata = el('div', 'gazzetta__testata');
  testata.innerHTML =
    `<p class="capitolo__numero">${esc(s.dataset.capitolo)}</p>` +
    `<p class="occhiello">${esc(d.meta.occhiello)}</p>` +
    `<p class="gazzetta__riga">${esc(d.meta.gazzetta)}</p>` +
    `<h2>${esc(d.meta.titolo)}</h2>` +
    `<p class="gazzetta__riga">${esc(d.meta.sottotitolo)}</p>`;
  s.append(testata);

  const somm = el('div', 'gazzetta__sommario');
  somm.innerHTML =
    badge(d.placeholder, 'bozza in revisione') +
    `<p class="lead">${esc(d.meta.sommario)}</p>` +
    `<p class="avvertenza">${esc(d.meta.avvertenza)}</p>`;

  s.append(somm);

  /* 05/12/2026: il preambolo «Il filo nero» non apre piu' il capitolo. Stava
     fra il sommario e gli articoli e rimandava a un'altra pagina proprio
     mentre si stava per entrare nel decreto. Il testo non e' stato buttato:
     vive per intero in preambolo.html. Per rimetterlo qui si ridanno a
     `preambolo` le sue chiavi in data/decreto.json e si rimette la chiamata a
     preamboloEsteso(), che e' ancora qui sopra. */

  /* Il «visto e considerato» e' stato tolto il 28/08/2026: dopo il filo nero
     si entra diritti negli articoli. */

  // capi e articoli
  const lista = el('div', 'articoli');
  if (d.capi.some((c) => c.articoli.some((a) => !a.testo))) {
    lista.append(el('p', 'articoli__nota',
      'Le rubriche degli articoli sono definitive. I testi verranno scritti con chi ' +
      'partecipa ai focus group e con le altre redazioni della rete Civitates.'));
  } else if (d.placeholder) {
    lista.append(el('p', 'articoli__nota',
      'Questi testi sono una prima stesura, in revisione con le redazioni della rete ' +
      'Civitates e con chi partecipa ai focus group. Apri un articolo per leggerlo.'));
  }
  /* 10/12/2026: i capi arrivano chiusi. Prima il decreto si apriva tutto
     insieme — tre capi, ventidue articoli, ognuno con la sua carta — e per
     arrivare in fondo alla pagina si scorreva per minuti. Ora di ogni capo
     si legge il titolo, e gli articoli si aprono col «+», lo stesso tasto
     che apre il resto della visione in apertura di sito. */
  d.capi.forEach((capo, i) => {
    const c = el('section', 'capo');
    const testata = el('header', 'capo__testata',
      `<div>` +
      `<p class="capo__numero">${esc(capo.numero)}</p>` +
      `<h3 class="capo__titolo">${esc(capo.titolo)}</h3>` +
      `</div>`);
    c.append(testata);

    const corpo = el('div', 'capo__articoli');
    corpo.id = `capo-${i + 1}-articoli`;
    testata.append(tastoPiu(corpo, {
      apri: `Apri gli articoli del ${capo.numero}: ${capo.titolo}`,
      chiudi: `Chiudi gli articoli del ${capo.numero}: ${capo.titolo}`,
    }));

    capo.articoli.forEach((a) => {
      const carta = stato.perNumero.get(a.carta);
      corpo.append(el('article', 'articolo',
        `<div>
           <p class="articolo__num">Art. ${a.n}</p>
           <h4 class="articolo__rubrica">${esc(a.rubrica)}</h4>
           ${a.testo
             ? `<details class="articolo__box">
                  <summary>Leggi il testo dell'articolo</summary>
                  ${commiArticolo(a.testo)}
                </details>`
             : `<p class="in-attesa">testo in stesura</p>`}
           ${a.risponde
             ? `<p class="articolo__risponde"><b>Ribalta</b>${esc(a.risponde)}</p>`
             : ''}
         </div>` +
        (carta
          ? `<aside class="articolo__carta">
               <img src="${IMG(carta.slug, carta.n, true)}" alt="Carta ${esc(carta.nome)}" data-carta="${carta.n}" loading="lazy">
               <p>${esc(a.chiosa)}</p>
             </aside>`
          : '<span></span>')));
    });
    c.append(corpo);
    lista.append(c);
  });
  s.append(lista);

  // In coda agli articoli, non prima: si chiede di far girare un decreto
  // dopo averlo fatto leggere. Il blocco è lo stesso di decreto.html e sta
  // in js/condividi.js, così le due pagine non divergono.
  if (window.bloccoCondividi) {
    const c = window.bloccoCondividi(d.condividi);
    if (c) s.append(c);
  }
}

/* ============================================================
   SEZIONE — voci
   ============================================================ */

/* Il lettore di una testimonianza.
   I video nostri («file») usano il lettore del browser: nessun tracciatore,
   nessun banner cookie, e l'aspetto resta quello del sito.
   Quelli su YouTube o Vimeo non vengono caricati subito: prima si vede solo
   la copertina, e l'inquadratura esterna si inserisce dopo il clic. Su un
   sito che parla di sorveglianza non si mandano dati a Google prima ancora
   che qualcuno abbia deciso di guardare. */
function lettoreVideo(v, titolo) {
  if (v.tipo === 'file') {
    const el_ = el('video', 'video');
    el_.controls = true;
    el_.preload = 'none';
    el_.playsInline = true;
    if (v.poster) el_.poster = v.poster;
    el_.innerHTML =
      `<source src="${esc(v.src)}" type="video/mp4">` +
      `<p>Il tuo browser non riesce a mostrare questo video. ` +
      `<a href="${esc(v.src)}">Scaricalo</a> per vederlo.</p>`;
    return el_;
  }

  const url = v.tipo === 'vimeo'
    ? `https://player.vimeo.com/video/${encodeURIComponent(v.id)}?autoplay=1`
    : `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}?autoplay=1`;
  const dove = v.tipo === 'vimeo' ? 'Vimeo' : 'YouTube';
  const facciata = el('button', 'video video--esterno');
  facciata.type = 'button';
  /* La scritta sotto il tasto e' stata tolta il 05/12/2026: appesantiva una
     scheda che deve invitare a guardare. L'informazione non e' sparita, si e'
     spostata dove non da' fastidio: chi naviga con un lettore di schermo la
     sente, e chi passa il mouse sopra la legge. Il comportamento non cambia:
     prima del clic con YouTube non parla nessuno. */
  facciata.setAttribute('aria-label',
    `Guarda: ${titolo}. Il video viene caricato da ${dove}.`);
  facciata.title = `Il video viene caricato da ${dove}`;
  if (v.poster) facciata.style.backgroundImage = `url("${v.poster}")`;
  facciata.innerHTML = `<span class="video__play" aria-hidden="true">▶</span>`;
  facciata.addEventListener('click', () => {
    const f = el('iframe', 'video');
    f.src = url;
    f.title = titolo;
    f.allow = 'autoplay; fullscreen; picture-in-picture';
    f.allowFullscreen = true;
    f.loading = 'lazy';
    facciata.replaceWith(f);
  });
  return facciata;
}

function sezioneVoci(d) {
  const s = document.getElementById('voci');
  const intro = el('div', 'capitolo__intro');
  intro.innerHTML =
    `<p class="capitolo__numero">${esc(s.dataset.capitolo)}</p>` +
    `<p class="occhiello">${esc(d.meta.occhiello)}</p>` +
    badge(d.placeholder, 'documentario in lavorazione') +
    `<h2 class="titolo-grosso">${esc(d.meta.titolo)}</h2>` +
    `<p class="lead">${esc(d.meta.sommario)}</p>`;
  s.append(intro);

  const griglia = el('div', 'voci__griglia');

  const scheda = (p, etichetta, classi, descrizione) => {
    const c = el('article', 'pillola' + classi + (p.video ? ' pillola--pronta' : ''));
    if (p.video) c.append(lettoreVideo(p.video, p.titolo));
    const rigaSopra = [etichetta, p.durata].filter(Boolean).map(esc).join(' · ');
    c.insertAdjacentHTML('beforeend',
      `<div class="pillola__testo">` +
      // la durata di un video ancora da girare non si conosce: se manca,
      // resta la sola etichetta invece di un trattino appeso nel vuoto
      // Etichetta e durata, separate dal puntino solo se ci sono tutte e
      // due. Se mancano entrambe non si stampa nemmeno la riga vuota, che
      // lascerebbe uno spazio sopra al titolo senza motivo.
      (rigaSopra ? `<span class="pillola__durata">${rigaSopra}</span>` : '') +
      `<h4>${esc(p.titolo)}</h4>` +
      (descrizione ? `<p class="pillola__chi">${esc(descrizione)}</p>` : '') +
      (p.video ? '' : `<span class="pillola__stato">in lavorazione</span>`) +
      `</div>`);
    return c;
  };

  /* Gli articoli gia' pubblicati altrove: non hanno un lettore video ma
     un'immagine e un link che porta al pezzo. Fino al 04/12/2026 stavano
     per primi, perche' il documentario era un segnaposto ed erano l'unica
     cosa guardabile del capitolo: ora che il film c'e', apre lui. */
  const schedaArticolo = (a) => {
    const c = el('a', 'pillola pillola--articolo pillola--pronta');
    c.href = a.link;
    c.target = '_blank';
    c.rel = 'noopener noreferrer';
    c.innerHTML =
      `<img class="pillola__cover" src="${esc(a.cover)}" alt="" loading="lazy">` +
      `<div class="pillola__testo">` +
      `<span class="pillola__durata">${esc(a.occhiello || 'articolo')}</span>` +
      `<h4>${esc(a.titolo)}</h4>` +
      `<p class="pillola__chi">${esc(a.descrizione)}</p>` +
      `<span class="pillola__vai">Leggi l'articolo</span>` +
      `</div>`;
    return c;
  };

  // Apre il documentario: è il lavoro nostro, ed è quello che la sezione
  // promette nel sommario. L'etichetta si scrive nel JSON ed è una scelta
  // editoriale: lasciandola vuota resta la sola durata, che è come sta
  // adesso (il titolo dice già che cos'è, scriverci sopra «documentario»
  // era ripetersi).
  griglia.append(scheda(d.documentario, d.documentario.etichetta || '',
    ' pillola--grande', d.documentario.descrizione));

  // Poi le inchieste uscite sui giornali, staccate da un titoletto: il film
  // e' roba nostra, questi sono pezzi usciti altrove, e senza una riga in
  // mezzo sembravano tutti la stessa cosa.
  if ((d.articoli || []).length) {
    griglia.append(el('h3', 'voci__stacco', esc(d.meta.inchieste || 'Inchieste')));
    d.articoli.forEach((a) => griglia.append(schedaArticolo(a)));
  }
  // dal 06/11/2026 l'elenco è vuoto: niente video brevi in pagina. Il codice
  // resta, così tornare indietro è questione di riempire il JSON.
  (d.pillole || []).forEach((p) => {
    // chi parla: nome e ruolo, o solo quello dei due che c'è. Nei segnaposto
    // non c'è nessuno dei due e la riga sparisce del tutto.
    const chi = [p.persona, p.ruolo].filter(Boolean).join(' — ');
    griglia.append(scheda(p, 'pillola', '', chi));
  });
  s.append(griglia);
}

/* ============================================================
   SEZIONE — mazzo
   ============================================================ */

function sezioneMazzo(carte) {
  const s = document.getElementById('oracolo');
  const intro = el('div', 'capitolo__intro');
  intro.innerHTML =
    `<p class="capitolo__numero">${esc(s.dataset.capitolo)}</p>` +
    `<p class="occhiello">Oracolo del dissenso</p>` +
    `<h2 class="titolo-grosso">Ventidue<br>arcani del presente</h2>` +
    `<p class="lead">Al posto delle figure tradizionali, i molti volti del Potere che
     ama censurare, sorvegliare e reprimere — e, all'opposto, le forze che a questo
     Potere resistono. Ogni carta è un archetipo del nostro presente, con la sua luce
     e la sua ombra.</p>` +
    // il tasto della lingua sta qui, prima delle carte, e nella scheda di ogni
    // carta: chi arriva in inglese lo trova senza dover aprire niente
    `<p class="mazzo__lingua">
       <button type="button" class="btn-ghost" data-lingua>${esc(etichette().passa)}</button>
       <span data-lingua-nota>${esc(etichette().nota)}</span>
     </p>`;
  s.append(intro);

  // Niente filtri fra «volti del potere» e «forze che resistono»: le carte
  // hanno troppe sfumature perché una divisione in due regga davvero.
  const griglia = el('div', 'mazzo__griglia');
  carte.forEach((c) => {
    const b = el('button', 'carta');
    b.type = 'button';
    b.dataset.carta = String(c.n);
    b.innerHTML =
      `<img src="${IMG(c.slug, c.n, true)}" alt="Carta ${esc(c.nome)}" loading="lazy">` +
      `<span class="carta__nome">${esc(c.nome)}</span>` +
      `<span class="carta__arcano">${esc(c.arcano)}</span>`;
    griglia.append(b);
  });
  s.append(griglia);

  // Subito dopo le carte: chi le ha appena guardate tutte e' anche chi puo'
  // volerle in mano.
  s.append(el('p', 'mazzo__acquista',
    '<a class="btn" href="acquista.html">Acquista un mazzo</a>'));
}

/* ============================================================
   INDIRIZZO DELLE SEZIONI
   Le sezioni si costruiscono da sole dopo che la pagina è arrivata: quando il
   browser prova a saltare all'ancora, lì dentro non c'è ancora niente e si
   resta in cima. Il salto va quindi rifatto a mano, a costruzione finita.
   ============================================================ */

/* I nomi di prima restano validi: i link già mandati in giro con #decreto o
   #mazzo continuano a funzionare, e diventano quelli nuovi da soli. */
const SEZIONI_RIBATTEZZATE = { decreto: 'vera-sicurezza', mazzo: 'oracolo' };

function sezioneNellIndirizzo() {
  const nome = location.hash.slice(1);
  if (!nome || nome.includes('/')) return null;   // #carta/… non è una sezione
  return document.getElementById(SEZIONI_RIBATTEZZATE[nome] || nome);
}

/* Quando un salto è appena partito, per un momento comanda lui: durante il
   viaggio si attraversano le sezioni di mezzo, e senza questa tregua
   l'indirizzo le inseguirebbe tutte prima di fermarsi su quella giusta. */
let saltoInCorso = 0;

function salta(s, secco = false) {
  saltoInCorso = Date.now();
  s.scrollIntoView(secco ? { behavior: 'instant' } : undefined);
}

function vaiAllaSezione() {
  const s = sezioneNellIndirizzo();
  if (!s) return;
  if (SEZIONI_RIBATTEZZATE[location.hash.slice(1)]) {
    history.replaceState(null, '', `#${s.id}`);
  }
  salta(s, true);
}

/* Il menù muove la pagina da sé invece di lasciar fare al browser: così
   l'indirizzo lo decidiamo noi e il salto funziona anche quando si clicca la
   voce della sezione in cui si sta già leggendo. */
function collegaMenu() {
  document.querySelectorAll('.nav a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const s = document.getElementById(a.getAttribute('href').slice(1));
      if (!s) return;
      e.preventDefault();
      if (location.hash !== `#${s.id}`) history.pushState(null, '', `#${s.id}`);
      salta(s);
    });
  });
}

/* L'indirizzo segue la lettura: in qualunque momento si copia la barra del
   browser, si ottiene il link al punto in cui si sta. Si usa replaceState e
   non un'ancora vera, così la cronologia non si riempie di passaggi e il
   tasto «indietro» continua a fare quello che ci si aspetta. */
let sezioneCorrente = null;   // dove si sta leggendo adesso

function seguiLaSezione(sez) {
  sezioneCorrente = sez;
  const dlg = document.getElementById('scheda');
  if (dlg.open || slugNellIndirizzo()) return;   // comanda la carta aperta
  if (Date.now() - saltoInCorso < 1200) return;  // comanda il salto appena partito
  const nuovo = sez ? `#${sez.id}` : location.pathname + location.search;
  if (location.hash !== (sez ? `#${sez.id}` : '')) history.replaceState(null, '', nuovo);
}

/* ============================================================
   SCHEDA CARTA
   Ogni carta ha un indirizzo suo — #carta/steve-bannon — così si può mandare
   a qualcuno senza dovergli dire «scorri fino al mazzo e cercala». Cambia
   mentre si sfoglia, senza ricaricare niente, e il tasto «indietro» del
   browser chiude la scheda invece di far uscire dal sito.
   ============================================================ */

const indirizzoCarta = (slug) => `#carta/${slug}`;

/* lo slug scritto nell'indirizzo, se c'è: #carta/steve-bannon → steve-bannon */
function slugNellIndirizzo() {
  const m = /^#carta\/([^/?#]+)$/.exec(location.hash);
  return m ? decodeURIComponent(m[1]) : null;
}

const linkAssoluto = (slug) => new URL(indirizzoCarta(slug), location.href).href;

/* Vero quando l'indirizzo della carta ce l'abbiamo messo noi aprendo la
   scheda: solo in quel caso, chiudendola, ha senso tornare indietro nella
   cronologia. Chi arriva da un link condiviso non ha un «prima» dove tornare. */
let indirizzoNostro = false;

/* La carta con cui si è atterrati arrivando da un link condiviso. Serve a
   portare il mazzo sotto la scheda: si scorre alla chiusura e non all'arrivo,
   perché finché la scheda è aperta la pagina dietro resta bloccata. */
let cartaDaLink = null;

function riempiScheda(c) {
  const v = etichette();
  const reale = inLingua(c, 'spiegazione');
  document.getElementById('scheda-corpo').innerHTML =
    `<img src="${IMG(c.slug, c.n)}" alt="Carta ${esc(c.nome)}">` +
    `<div class="scheda__testi" lang="${stato.lingua}">
       <p class="scheda__arcano">${esc(inLingua(c, 'arcano'))}</p>
       <h3>${esc(inLingua(c, 'nome'))}</h3>
       <p>${esc(inLingua(c, 'testo'))}</p>
       <div class="scheda__significati">
         <p><b>${esc(v.dritta)}</b>${esc(inLingua(c, 'dritta'))}</p>
         <p><b>${esc(v.rovescia)}</b>${esc(inLingua(c, 'rovescia'))}</p>
       </div>
       <p class="scheda__condividi">
         <button type="button" class="btn-ghost" data-copia="${esc(linkAssoluto(c.slug))}">
           ${esc(v.copia)}</button>
         <span class="scheda__link" hidden></span>
         <button type="button" class="btn-ghost scheda__lingua" data-lingua>${esc(v.passa)}</button>
       </p>` +
    // Sotto tutto il resto: prima la carta parla per immagini e archetipi,
    // poi si dice di cosa sta parlando davvero.
    (reale && reale.length
      ? `<div class="scheda__spiegazione">
           <h4>${esc(v.reale)}</h4>
           ${reale.map((t) => `<p>${esc(t)}</p>`).join('')}
         </div>`
      : '') +
    `</div>`;
}

function apriScheda(n, daIndirizzo = false) {
  const c = stato.perNumero.get(Number(n));
  if (!c) return;
  stato.cartaAperta = c.n;
  riempiScheda(c);
  if (!daIndirizzo && location.hash !== indirizzoCarta(c.slug)) {
    history.pushState({ carta: c.slug }, '', indirizzoCarta(c.slug));
    indirizzoNostro = true;
  }
  const dlg = document.getElementById('scheda');
  if (!dlg.open) dlg.showModal();
}

/* Allinea la scheda a quello che dice l'indirizzo. La chiama il tasto
   «indietro»/«avanti» del browser: è l'indirizzo a comandare, non il clic. */
function allineaAllIndirizzo() {
  const dlg = document.getElementById('scheda');
  const slug = slugNellIndirizzo();
  const c = slug && stato.carte.find((x) => x.slug === slug);
  // ci siamo mossi con la cronologia, non aprendo una scheda: qualunque
  // indirizzo ci sia adesso non l'abbiamo appena spinto noi
  indirizzoNostro = false;
  if (c) { apriScheda(c.n, true); return; }
  if (dlg.open) dlg.close();

  // Torna anche alla sezione, se l'indirizzo ne indica un'altra. Se indica
  // quella che si sta già leggendo non si salta: è il caso di chi chiude una
  // carta, e sbatterlo all'inizio della sezione gli farebbe perdere il segno.
  const s = sezioneNellIndirizzo();
  if (s && s !== sezioneCorrente) salta(s);
}

function collegaScheda() {
  const dlg = document.getElementById('scheda');
  document.getElementById('scheda-chiudi').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-carta]');
    if (t) apriScheda(t.dataset.carta);
  });

  // vale per il tasto ×, per il clic fuori e per Esc: tutti passano di qui
  dlg.addEventListener('close', () => {
    if (cartaDaLink !== null) {
      const posto = document.querySelector(`.carta[data-carta="${cartaDaLink}"]`);
      cartaDaLink = null;
      // un attimo dopo, non subito: chiudendo la finestra il browser rimette
      // la pagina dov'era prima di aprirla, e cancellerebbe il nostro salto
      if (posto) setTimeout(() => posto.scrollIntoView({ block: 'center', behavior: 'instant' }), 0);
    }
    if (indirizzoNostro) {
      indirizzoNostro = false;
      history.back();
    } else if (slugNellIndirizzo()) {
      history.replaceState(null, '', location.pathname + location.search);
    }
  });

  addEventListener('popstate', allineaAllIndirizzo);

  // il tasto della lingua: sta sia nella scheda sia sotto le carte, e sono lo
  // stesso interruttore — premerne uno aggiorna anche l'altro
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-lingua]')) cambiaLingua();
  });

  // «copia il link»: se il browser non lo permette (succede fuori da https),
  // il link viene scritto in chiaro, che è comunque copiabile a mano
  dlg.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-copia]');
    if (!b) return;
    const scritta = b.textContent.trim();
    try {
      await navigator.clipboard.writeText(b.dataset.copia);
      b.textContent = etichette().copiato;
      setTimeout(() => { b.textContent = scritta; }, 2000);
    } catch {
      const spia = dlg.querySelector('.scheda__link');
      spia.textContent = b.dataset.copia;
      spia.hidden = false;
    }
  });
}

/* La lettura interattiva — domanda, estrazione di tre carte e tavolo — è stata
   tolta il 27/08/2026: l'Oracolo si fa in presenza, con qualcuno che gira le
   carte davvero. Il codice resta nella storia del repository, se un domani si
   volesse rimetterlo. */

/* Sezione non ancora pubblicata: al posto del contenuto, l'intestazione (numero
   + titolo della sezione) e il messaggio "abbi pazienza". La voce resta nel
   menu e il segnaposto è alto abbastanza da funzionare come ancora. Per
   pubblicare davvero la sezione si rimette la sua funzione (es. sezioneVoci). */
function sezionePlaceholder(id, meta) {
  const s = document.getElementById(id);
  if (!s) return;
  const intro = el('div', 'capitolo__intro');
  intro.innerHTML =
    `<p class="capitolo__numero">${esc(s.dataset.capitolo || '')}</p>` +
    `<h2 class="titolo-grosso">${esc((meta && meta.occhiello) || '')}</h2>` +
    `<p class="lead capitolo__pazienza">Abbi ancora un po’ di pazienza: ` +
    `questa sezione sarà pubblicata a breve.</p>`;
  s.append(intro);
}

/* ============================================================
   avvio
   ============================================================ */

(async function avvia() {
  avanzamento();
  ventaglio();
  collegaScheda();
  leggiLinguaSalvata();
  piuVisione();

  try {
    // preambolo.json non si scarica piu' qui: da quando «Il filo nero» non
    // apre piu' il capitolo, in questa pagina non serve a niente. Lo legge
    // preambolo.html per conto suo.
    const [carte, sondaggio, decreto, voci] = await Promise.all([
      carica('carte'), carica('sondaggio'), carica('decreto'), carica('voci'),
    ]);
    stato.carte = carte;
    carte.forEach((c) => stato.perNumero.set(c.n, c));

    sezioneSondaggio(sondaggio);
    // Vera Sicurezza è tornata visibile il 20/11/2026, con i dieci articoli:
    // la consultazione fra le organizzazioni si è chiusa a fine ottobre.
    // La pagina decreto.html resta, e legge lo stesso data/decreto.json.
    sezioneDecreto(decreto);
    // Voci è tornata visibile il 05/11/2026, con le prime due testimonianze.
    sezioneVoci(voci);
    sezioneMazzo(carte);
    // dopo che le sezioni sono state riempite: prima le altezze non sono
    // ancora quelle definitive
    collegaMenu();
    vaiAllaSezione();
    evidenziaMenu(seguiLaSezione);

    // chi arriva da un link a una carta trova la scheda già aperta, e
    // chiudendola si ritrova davanti il mazzo invece che in cima alla pagina
    const slug = slugNellIndirizzo();
    const carta = slug && carte.find((c) => c.slug === slug);
    if (carta) {
      cartaDaLink = carta.n;
      apriScheda(carta.n, true);
    }
  } catch (err) {
    console.error(err);
    document.getElementById('dati').innerHTML =
      `<div class="colonna"><p class="occhiello">Errore</p>
       <p>Non riesco a leggere i dati: ${esc(err.message)}.
       La pagina va aperta da un server locale, non con doppio clic sul file.</p></div>`;
  }
})();
