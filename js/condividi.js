/* ============================================================
   CONDIVIDI — i modi per far girare il decreto
   ============================================================

   Un blocco solo, usato sia dalla home (sezione III) sia dalla pagina
   decreto.html. Sta in un file a parte perché le due pagine hanno script
   diversi e questo pezzo deve essere identico in tutte e due.

   I pulsanti possibili. Quali compaiono lo decide data/decreto.json:
   una voce senza la sua configurazione non viene costruita. Dal 06/12/2026
   sul sito ce ne sono due, il PDF e il link; gli altri restano qui pronti.
     1. il PDF impaginato come un decreto, da scaricare e stampare;
     2. una mail già scritta, con il link dentro;
     3. la condivisione: sul telefono apre il menu di sistema (WhatsApp,
        Telegram, Signal, qualunque cosa ci sia installata), sul computer
        copia il link negli appunti;
     4. Instagram: le due immagini gia' pronte, storia e post.

   Niente pulsanti dei social: quelli caricano codice di Facebook e X dentro
   la pagina, e su un sito che parla di sorveglianza è una contraddizione.
   La condivisione nativa fa la stessa cosa senza mandare dati a nessuno.

   Su Instagram, poi, un pulsante che «pubblica» non può esistere: Instagram
   non lo permette a nessun sito, e chi lo promette sta chiedendo la password.
   L'unica cosa vera che si può fare è dare l'immagine già pronta: sul
   telefono finisce diritta nel menu di condivisione, sul computer si
   scarica e si carica dopo.
   ============================================================ */

(function (globale) {
  'use strict';

  function el(tag, classe, testo) {
    const n = document.createElement(tag);
    if (classe) n.className = classe;
    if (testo != null) n.textContent = testo;
    return n;
  }

  /* L'indirizzo da condividere. Se la configurazione non lo dice, si usa
     quello della pagina corrente, tolto l'eventuale #ancora. */
  function indirizzo(c) {
    if (c.pagina) return c.pagina;
    return location.origin + location.pathname;
  }

  function tasto(classe, etichetta, nota) {
    const b = el('span', 'condividi__tasto ' + classe);
    b.append(el('span', 'condividi__eti', etichetta));
    if (nota) b.append(el('span', 'condividi__nota', nota));
    return b;
  }

  /* ---- 1. il PDF ---- */
  function voceScarica(c) {
    const a = el('a', 'condividi__voce');
    a.href = c.pdf;
    a.setAttribute('download', '');
    a.append(tasto('condividi__tasto--pdf', c.etichette.pdf, c.note.pdf));
    return a;
  }

  /* ---- 2. la mail ---- */
  /* Come Instagram: compare solo se in data/decreto.json c'e' la sua
     configurazione. Togliere un tasto dal sito non richiede di toccare il
     codice, basta togliere le sue chiavi dal JSON. */
  function voceEmail(c) {
    const m = c.email;
    if (!m || !c.etichette.email) return null;
    const url = indirizzo(c);
    const corpo = (m.corpo || '').replace('{link}', url);
    const a = el('a', 'condividi__voce');
    a.href = 'mailto:?subject=' + encodeURIComponent(m.oggetto || '') +
             '&body=' + encodeURIComponent(corpo);
    a.append(tasto('condividi__tasto--mail', c.etichette.email, c.note.email));
    return a;
  }

  /* Copiare un testo negli appunti. La strada moderna (navigator.clipboard)
     non sempre c'è: manca sui siti aperti senza https e in qualche browser
     chiede un permesso che l'utente può aver negato. In quel caso si prova
     la strada vecchia, una casella di testo nascosta che si seleziona e si
     copia. Se non funziona nemmeno quella si restituisce false e chi chiama
     dice all'utente di copiare il link dalla barra degli indirizzi. */
  async function copia(testo) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(testo);
        return true;
      } catch (err) { /* si prova sotto */ }
    }
    try {
      const casella = document.createElement('textarea');
      casella.value = testo;
      casella.setAttribute('readonly', '');
      casella.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0';
      document.body.append(casella);
      casella.select();
      const riuscito = document.execCommand('copy');
      casella.remove();
      return riuscito;
    } catch (err) {
      return false;
    }
  }

  /* ---- 3. la condivisione ---- */
  function voceCondividi(c) {
    const url = indirizzo(c);
    const b = el('button', 'condividi__voce');
    b.type = 'button';
    const t = tasto('condividi__tasto--social', c.etichette.social, c.note.social);
    b.append(t);

    // Il messaggio di ritorno («link copiato») va annunciato anche a chi
    // usa uno screen reader: senza aria-live resterebbe muto.
    const avviso = el('span', 'condividi__fatto');
    avviso.setAttribute('aria-live', 'polite');
    b.append(avviso);

    function fatto(testo) {
      avviso.textContent = testo;
      b.classList.add('condividi__voce--fatto');
      setTimeout(() => {
        avviso.textContent = '';
        b.classList.remove('condividi__voce--fatto');
      }, 2600);
    }

    b.addEventListener('click', async () => {
      const dati = {
        title: c.social && c.social.titolo ? c.social.titolo : document.title,
        text: c.social && c.social.testo ? c.social.testo : '',
        url: url,
      };
      if (navigator.share) {
        try {
          await navigator.share(dati);
          return;
        } catch (err) {
          // L'utente ha chiuso il menu: non è un errore, non si dice nulla.
          if (err && err.name === 'AbortError') return;
        }
      }
      fatto(await copia(url) ? 'Link copiato' : 'Copia il link dalla barra in alto');
    });
    return b;
  }

  /* ---- 4. Instagram ---- */

  function nomeDi(url) {
    return url.split('/').pop().split('?')[0] || 'immagine.png';
  }

  function scarica(url) {
    const a = el('a');
    a.href = url;
    a.download = nomeDi(url);
    document.body.append(a);
    a.click();
    a.remove();
  }

  /* Per passare un'immagine al menu di condivisione del telefono non basta
     il suo indirizzo: serve il file vero, quindi va prima scaricato. */
  async function fileDa(url) {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error('immagine non raggiungibile');
    const b = await r.blob();
    return new File([b], nomeDi(url), { type: b.type || 'image/png' });
  }

  function voceInstagram(c) {
    const ig = c.instagram;
    if (!ig || !ig.storia) return null;
    const immagini = [ig.storia, ig.post].filter(Boolean);

    const b = el('button', 'condividi__voce');
    b.type = 'button';
    b.append(tasto('condividi__tasto--instagram',
                   c.etichette.instagram, c.note.instagram));
    const avviso = el('span', 'condividi__fatto');
    avviso.setAttribute('aria-live', 'polite');
    b.append(avviso);

    function fatto(testo) {
      avviso.textContent = testo;
      b.classList.add('condividi__voce--fatto');
      setTimeout(() => {
        avviso.textContent = '';
        b.classList.remove('condividi__voce--fatto');
      }, 3200);
    }

    /* Due file scaricati nello stesso istante: qualche browser ferma il
       secondo credendo sia una finestra non voluta. Mezzo secondo basta. */
    function scaricaTutte() {
      immagini.forEach((u, i) => setTimeout(() => scarica(u), i * 500));
      fatto(immagini.length > 1
        ? 'Due immagini scaricate: storia e post'
        : 'Immagine scaricata');
    }

    b.addEventListener('click', async () => {
      try {
        const files = await Promise.all(immagini.map(fileDa));
        if (navigator.canShare && navigator.canShare({ files })) {
          await navigator.share({
            files,
            text: (c.social && c.social.testo) || '',
          });
          return;
        }
      } catch (err) {
        // L'utente ha chiuso il menu: non e' un errore, non si dice nulla.
        if (err && err.name === 'AbortError') return;
        // Qualunque altro intoppo (rete, permessi): si scarica e basta.
      }
      scaricaTutte();
    });
    return b;
  }

  /* ---- il blocco intero ---- */
  function blocco(c) {
    if (!c || !c.pdf) return null;
    const s = el('section', 'condividi');
    if (c.titolo) s.append(el('h3', 'condividi__titolo', c.titolo));
    if (c.testo) s.append(el('p', 'condividi__intro', c.testo));
    const griglia = el('div', 'condividi__voci');
    // Ogni voce puo' rispondere null: compaiono solo quelle configurate.
    [voceScarica(c), voceEmail(c), voceCondividi(c), voceInstagram(c)]
      .filter(Boolean)
      .forEach((voce) => griglia.append(voce));
    s.append(griglia);
    return s;
  }

  globale.bloccoCondividi = blocco;
})(window);
