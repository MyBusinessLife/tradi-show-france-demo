/* ==========================================================================
   TRADI-SHOW FRANCE — scripts du site
   1. Menu mobile
   2. Bandeau de consentement aux cookies
   3. Formulaire de contact
   4. Bouton « Ajouter à mon agenda »
   5. Filtres (pages agenda et galerie)
   6. Visionneuse de photos (page galerie)
   ========================================================================== */
(function () {
  'use strict';

  /* 1. Menu mobile
     ------------------------------------------------------------------------ */
  var burger = document.querySelector('.burger');
  var nav = document.getElementById('menu');

  function closeMenu() {
    if (!burger || !nav) return;
    nav.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Ouvrir le menu');
  }

  if (burger && nav) {
    burger.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    });

    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) closeMenu();
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) {
        closeMenu();
        burger.focus();
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth >= 1024) closeMenu();
    });
  }

  /* 2. Bandeau de consentement aux cookies
     Le choix est mémorisé six mois dans le navigateur (localStorage, clé « tsf-cookies »).
     Aucun outil de mesure d'audience n'est chargé tant que le visiteur n'a pas accepté.
     ------------------------------------------------------------------------ */
  var COOKIE_KEY = 'tsf-cookies';
  var COOKIE_VALIDITY = 183 * 24 * 60 * 60 * 1000; // six mois
  var banner = document.getElementById('bandeau-cookies');

  function readConsent() {
    try {
      var raw = window.localStorage.getItem(COOKIE_KEY);
      if (raw === null) return null;
      try {
        var value = JSON.parse(raw);
        // Le choix est redemandé au bout de six mois.
        if (value && value.date && Date.now() - Date.parse(value.date) > COOKIE_VALIDITY) return null;
        return { mesure: Boolean(value && value.mesure) };
      } catch (error) {
        return { mesure: false };
      }
    } catch (error) {
      return null;
    }
  }

  function applyConsent(consent) {
    window.tsfCookies = consent;
    document.dispatchEvent(new CustomEvent('tsf:cookies', { detail: consent }));
    if (consent && consent.mesure) {
      // À compléter : charger ici l'outil de mesure d'audience choisi par l'association.
    }
  }

  function saveConsent(mesure) {
    var consent = { mesure: Boolean(mesure) };
    try {
      window.localStorage.setItem(COOKIE_KEY, JSON.stringify({ mesure: consent.mesure, date: new Date().toISOString() }));
    } catch (error) {
      /* stockage indisponible : le choix vaut pour la page en cours */
    }
    applyConsent(consent);
    if (banner) banner.hidden = true;
  }

  if (banner) {
    var options = banner.querySelector('.cookie__options');
    var mesureBox = banner.querySelector('[data-cookies-mesure]');
    var customizeButton = banner.querySelector('[data-cookies-personnaliser]');
    var acceptButton = banner.querySelector('[data-cookies-accepter]');

    var setDetailed = function (detailed) {
      options.hidden = !detailed;
      customizeButton.textContent = detailed ? 'Tout refuser' : 'Personnaliser';
      acceptButton.textContent = detailed ? 'Enregistrer' : 'Tout accepter';
      banner.dataset.detail = detailed ? 'oui' : 'non';
    };

    var openBanner = function (detailed) {
      var current = readConsent();
      mesureBox.checked = Boolean(current && current.mesure);
      setDetailed(detailed);
      banner.hidden = false;
    };

    customizeButton.addEventListener('click', function () {
      if (banner.dataset.detail === 'oui') {
        saveConsent(false);
      } else {
        setDetailed(true);
        mesureBox.focus();
      }
    });

    acceptButton.addEventListener('click', function () {
      saveConsent(banner.dataset.detail === 'oui' ? mesureBox.checked : true);
    });

    document.addEventListener('click', function (event) {
      var trigger = event.target.closest('[data-cookies-ouvrir]');
      if (!trigger) return;
      event.preventDefault();
      openBanner(true);
    });

    var stored = readConsent();
    if (stored) {
      applyConsent(stored);
    } else {
      openBanner(false);
    }
  }

  /* 3. Formulaire de contact
     Si l'attribut data-endpoint du formulaire contient l'adresse d'un service d'envoi,
     le message y est transmis. Sinon, le logiciel de messagerie du visiteur s'ouvre
     avec le message pré-rempli.
     ------------------------------------------------------------------------ */
  var form = document.getElementById('formulaire-contact');

  if (form) {
    var status = form.querySelector('.form__status');
    var submitButton = form.querySelector('[type="submit"]');

    var setStatus = function (message, kind) {
      status.textContent = message;
      status.className = 'form__status' + (kind ? ' form__status--' + kind : '');
    };

    var markField = function (input, invalid) {
      var field = input.closest('.field');
      if (field) field.classList.toggle('field--error', invalid);
      input.setAttribute('aria-invalid', String(invalid));
    };

    form.addEventListener('input', function (event) {
      if (event.target.matches('input, textarea, select')) markField(event.target, false);
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();

      var data = new FormData(form);

      // Piège anti-spam : un robot remplit ce champ invisible, un visiteur non.
      if (data.get('site_web')) return;

      var nom = form.elements.nom;
      var email = form.elements.email;
      var message = form.elements.message;
      var consentement = form.elements.consentement;
      var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
      var firstInvalid = null;

      [[nom, nom.value.trim() !== ''], [email, emailOk], [message, message.value.trim() !== '']].forEach(function (check) {
        markField(check[0], !check[1]);
        if (!check[1] && !firstInvalid) firstInvalid = check[0];
      });

      if (firstInvalid) {
        setStatus('Merci de compléter les champs indiqués.', 'error');
        firstInvalid.focus();
        return;
      }

      if (!consentement.checked) {
        setStatus('Merci de cocher la case de consentement pour envoyer votre message.', 'error');
        consentement.focus();
        return;
      }

      var endpoint = form.dataset.endpoint;

      if (!endpoint) {
        var destinataire = form.getAttribute('action').replace(/^mailto:/, '');
        var sujet = '[Site] ' + data.get('objet') + ' — ' + nom.value.trim();
        var corps = message.value.trim() + '\n\n' + nom.value.trim() + '\n' + email.value.trim();
        window.location.href = 'mailto:' + destinataire + '?subject=' + encodeURIComponent(sujet) + '&body=' + encodeURIComponent(corps);
        setStatus('Votre logiciel de messagerie s\'ouvre avec votre message : il ne reste plus qu\'à l\'envoyer.', 'ok');
        return;
      }

      data.delete('site_web');
      submitButton.disabled = true;
      setStatus('Envoi en cours…', '');

      fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
        .then(function (response) {
          if (!response.ok) throw new Error('Réponse ' + response.status);
          form.reset();
          setStatus('Merci, votre message a bien été envoyé. Nous vous répondrons rapidement.', 'ok');
        })
        .catch(function () {
          setStatus('L\'envoi n\'a pas abouti. Vous pouvez nous écrire directement à contact@tradi-show-france.fr.', 'error');
        })
        .then(function () {
          submitButton.disabled = false;
        });
    });
  }

  /* 4. Bouton « Ajouter à mon agenda »
     Génère un fichier .ics à partir des attributs data-debut / data-fin (AAAA-MM-JJTHH:MM).
     ------------------------------------------------------------------------ */
  function icsDate(value) {
    var date = new Date(value);
    if (isNaN(date.getTime())) return null;
    return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  }

  function icsText(value) {
    return String(value || '').replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n');
  }

  document.addEventListener('click', function (event) {
    var link = event.target.closest('[data-agenda]');
    if (!link) return;
    event.preventDefault();

    var start = icsDate(link.dataset.debut);
    if (!start) return; // date non renseignée : rien à télécharger

    var end = icsDate(link.dataset.fin) || start;
    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//TRADI-SHOW FRANCE//Site internet//FR',
      'BEGIN:VEVENT',
      'UID:' + start + '-' + Math.random().toString(36).slice(2) + '@tradi-show-france.fr',
      'DTSTAMP:' + icsDate(new Date().toISOString()),
      'DTSTART:' + start,
      'DTEND:' + end,
      'SUMMARY:' + icsText(link.dataset.titre),
      'LOCATION:' + icsText(link.dataset.lieu),
      'URL:' + window.location.href,
      'END:VEVENT',
      'END:VCALENDAR'
    ];

    var blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var download = document.createElement('a');
    download.href = url;
    download.download = 'tradi-show-france.ics';
    document.body.appendChild(download);
    download.click();
    download.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });

  /* 5. Filtres (pages agenda et galerie)
     Chaque barre [data-filtres] filtre les éléments [data-type] de sa section.
     ------------------------------------------------------------------------ */
  document.querySelectorAll('[data-filtres]').forEach(function (filterBar) {
    var scope = filterBar.closest('section') || document;
    var filterButtons = filterBar.querySelectorAll('[data-filtre]');
    var filterCount = filterBar.querySelector('[data-compteur]');
    var filteredItems = scope.querySelectorAll('[data-type]');
    var groups = scope.querySelectorAll('.month');
    var emptyMessage = scope.querySelector('[data-vide]');
    var singular = filterBar.dataset.singulier || '';
    var plural = filterBar.dataset.pluriel || singular;

    var applyFilter = function (type) {
      var visible = 0;

      filteredItems.forEach(function (item) {
        var show = type === 'tous' || item.dataset.type === type;
        item.hidden = !show;
        if (show) visible += 1;
      });

      groups.forEach(function (group) {
        group.hidden = !group.querySelector('[data-type]:not([hidden])');
      });

      filterButtons.forEach(function (button) {
        button.setAttribute('aria-pressed', String(button.dataset.filtre === type));
      });

      if (filterCount) filterCount.textContent = visible + ' ' + (visible > 1 ? plural : singular);
      if (emptyMessage) emptyMessage.hidden = visible > 0;
    };

    filterBar.addEventListener('click', function (event) {
      var button = event.target.closest('[data-filtre]');
      if (button) applyFilter(button.dataset.filtre);
    });

    filterBar.hidden = false;
    applyFilter('tous');
  });

  /* 6. Visionneuse de photos (page galerie)
     Sans JavaScript, chaque lien ouvre simplement la photo en grand.
     ------------------------------------------------------------------------ */
  var lightbox = document.querySelector('[data-visionneuse]');

  if (lightbox && typeof lightbox.showModal === 'function') {
    var lightboxImage = lightbox.querySelector('img');
    var lightboxCaption = lightbox.querySelector('[data-legende]');
    var lightboxPosition = lightbox.querySelector('[data-position]');
    var photos = [];
    var currentPhoto = 0;
    var openerLink = null;

    var visiblePhotos = function () {
      return Array.prototype.filter.call(document.querySelectorAll('[data-photo]'), function (link) {
        return !link.closest('[hidden]');
      });
    };

    var showPhoto = function (index) {
      photos = visiblePhotos();
      if (!photos.length) return;
      currentPhoto = (index + photos.length) % photos.length;
      var link = photos[currentPhoto];
      var thumbnail = link.querySelector('img');
      var caption = link.parentNode.querySelector('figcaption');
      lightboxImage.src = link.getAttribute('href');
      lightboxImage.alt = thumbnail ? thumbnail.alt : '';
      lightboxCaption.textContent = caption ? caption.textContent : '';
      lightboxPosition.textContent = (currentPhoto + 1) + ' / ' + photos.length;
    };

    document.addEventListener('click', function (event) {
      var link = event.target.closest('[data-photo]');
      if (!link) return;
      event.preventDefault();
      openerLink = link;
      showPhoto(visiblePhotos().indexOf(link));
      lightbox.showModal();
    });

    lightbox.addEventListener('click', function (event) {
      if (event.target === lightbox || event.target.closest('[data-fermer]')) {
        lightbox.close();
      } else if (event.target.closest('[data-precedente]')) {
        showPhoto(currentPhoto - 1);
      } else if (event.target.closest('[data-suivante]')) {
        showPhoto(currentPhoto + 1);
      }
    });

    lightbox.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowLeft') showPhoto(currentPhoto - 1);
      if (event.key === 'ArrowRight') showPhoto(currentPhoto + 1);
    });

    lightbox.addEventListener('close', function () {
      lightboxImage.removeAttribute('src');
      if (openerLink) openerLink.focus();
    });
  }
})();
