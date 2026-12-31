/* ============================================================
   TAVERNA FENRIR — LÓGICA (final)
   ============================================================ */

const Taverna = (() => {

  let musicaLiberada = false;
  let audioRunaTocando = false;
  let salaAtual = null;
  let contoAtual = null;
  let abaAtual = 0;
  let scrollHall = 0;
  let entrandoAgora = false;
  let transicaoTimeout = null;

  const $ = id => document.getElementById(id);
  const $$ = sel => document.querySelectorAll(sel);

  const musica = () => $('musicaAmbiente');
  const boasVindas = () => $('boasVindas');
  const audioRuna = () => $('audioRuna');

  // FADE
  function fadeVolume(el, target, duration = 600) {
    if (!el) return;
    if (el._fade) clearInterval(el._fade);
    const steps = 20, stepTime = duration / steps;
    const start = el.volume, diff = target - start;
    let s = 0;
    el._fade = setInterval(() => {
      s++;
      if (s >= steps) { clearInterval(el._fade); el.volume = Math.max(0, Math.min(1, target)); return; }
      el.volume = Math.max(0, Math.min(1, start + diff * (s / steps)));
    }, stepTime);
  }

  function desbloquearAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      try {
        const ctx = new AC();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      } catch(e) {}
    }
  }

  function restaurarMusica() {
    const t = parseFloat(localStorage.getItem('tf_musica_tempo') || '0');
    if (t > 0 && isFinite(t)) { try { musica().currentTime = t; } catch(e) {} }
  }
  function salvarTempoMusica() {
    if (musica() && !musica().paused && musica().currentTime > 0) {
      localStorage.setItem('tf_musica_tempo', musica().currentTime.toFixed(2));
    }
  }

  // ENTRAR
  function finalizarEntrada() {
    const entrada = $('entrada');
    if (entrada) entrada.classList.add('hidden');
    const app = $('app');
    if (app) app.classList.add('visible');
    const nav = $('navbar');
    if (nav) nav.classList.add('visible');
    const player = $('playerMusicaBox');
    if (player) player.classList.add('visible');

    ativarHeroVideo();

    if (boasVindas()) {
      boasVindas().volume = CONFIG.volumes.boasVindas;
      boasVindas().play().catch(e => console.log('bv:', e.name));
    }

    setTimeout(() => {
      if (musicaLiberada && musica()) fadeVolume(musica(), CONFIG.volumes.musicaPadrao, 2000);
    }, CONFIG.delays.musicaSubir);

    entrandoAgora = false;
  }

  function entrar() {
    if (entrandoAgora) return;
    entrandoAgora = true;

    const video = document.getElementById('portalVideo');
    if (video) {
      video.currentTime = 0;
      video.play().catch(() => {});
    }

    desbloquearAudio();
    restaurarMusica();
    musicaLiberada = true;
    if (musica()) {
      musica().playbackRate = 1.0;
      musica().volume = CONFIG.volumes.musicaBaixa;
      musica().play().catch(e => console.log('mus:', e.name));
    }

    setTimeout(() => {
      const glow = $('glowEntrada');
      if (glow) {
        glow.classList.add('ativo');
        setTimeout(() => glow.classList.remove('ativo'), 1700);
      }
    }, 6500);

    setTimeout(finalizarEntrada, 7200);
  }

  function pularEntrada() {
    if (entrandoAgora) return;
    entrandoAgora = true;

    desbloquearAudio();
    restaurarMusica();
    musicaLiberada = true;
    if (musica()) {
      musica().playbackRate = 1.0;
      musica().volume = CONFIG.volumes.musicaBaixa;
      musica().play().catch(e => console.log('mus:', e.name));
    }

    finalizarEntrada();
  }

  function pularTransicao() {
    if (transicaoTimeout) {
      clearTimeout(transicaoTimeout);
      transicaoTimeout = null;
    }
    const wrap = $('transicaoWrap');
    if (wrap) wrap.classList.remove('active');
    const iframe = $('transicaoIframe');
    if (iframe) iframe.src = '';

    // Abre a sala que estava pendente
    const salaPendente = window._salaPendente;
    if (salaPendente) {
      window._salaPendente = null;
      const el = $('sala-' + salaPendente);
      if (el) el.classList.add('ativa');
      salaAtual = salaPendente;
      const btn = $('btnVoltar');
      if (btn) btn.classList.add('visible');
      window.scrollTo(0, 0);
      popularSlots();
      if (musicaLiberada && musica() && musica().paused) {
        musica().play().catch(() => {});
      }
      history.pushState({ sala: salaPendente }, '', '#' + salaPendente);
    }
  }

  function ativarHeroVideo() {
    // Vídeo local — já tem autoplay/muted/loop no HTML.
    // Aqui só garante que ele está tocando ao entrar no salão.
    const video = $('heroVideo');
    if (video && video.paused) {
      video.play().catch(() => {});
    }
  }

  // NAVEGAÇÃO
  function irParaPortal(id) {
    if (typeof gtag !== 'undefined') {
      gtag('event', 'page_view', { page_title: 'Sala: ' + id, page_location: window.location.origin + window.location.pathname + '#' + id });
    }
    const porta = PORTAS.find(p => p.id === id);
    if (!porta) return;
    const menu = $('menuLista');
    if (menu) menu.classList.remove('aberto');

    // Salva a posição do hall antes de sair
    scrollHall = window.scrollY;

    if (salaAtual) {
      const el = $('sala-' + salaAtual);
      if (el) el.classList.remove('ativa');
    }
    const hall = $('hall');
    if (hall) hall.style.display = 'none';

    const abrirSala = () => {
      const el = $('sala-' + id);
      if (el) el.classList.add('ativa');
      salaAtual = id;
      const btn = $('btnVoltar');
      if (btn) btn.classList.add('visible');
      window.scrollTo(0, 0);
      popularSlots();

      // Reassume a música depois da transição (YouTube do iframe pode ter roubado o áudio)
      if (musicaLiberada && musica() && musica().paused) {
        musica().play().catch(() => {});
      }

      history.pushState({ sala: id }, '', '#' + id);
    };

    if (!porta.video || porta.duracao <= 0) { abrirSala(); return; }

    const titulo = $('transicaoTitulo');
    if (titulo) titulo.textContent = porta.titulo;
    const iframe = $('transicaoIframe');
    if (iframe) iframe.src = `https://www.youtube.com/embed/${porta.video}?autoplay=1&mute=1&controls=0&modestbranding=1&playsinline=1&rel=0&fs=0&iv_load_policy=3`;
    const wrap = $('transicaoWrap');
    if (wrap) wrap.classList.add('active');

    window._salaPendente = id;
    transicaoTimeout = setTimeout(() => {
      transicaoTimeout = null;
      window._salaPendente = null;
      if (wrap) wrap.classList.remove('active');
      if (iframe) iframe.src = '';
      abrirSala();
    }, porta.duracao);
  }

  function voltarAoHall() {
    if (salaAtual) {
      const el = $('sala-' + salaAtual);
      if (el) el.classList.remove('ativa');
      salaAtual = null;
    }
    const hall = $('hall');
    if (hall) hall.style.display = 'block';
    const btn = $('btnVoltar');
    if (btn) btn.classList.remove('visible');
    if (audioRunaTocando && audioRuna()) {
      audioRuna().pause(); audioRunaTocando = false;
      if (musicaLiberada && musica()) fadeVolume(musica(), CONFIG.volumes.musicaPadrao);
    }
    // Restaura a posição que o hall estava
    requestAnimationFrame(() => {
      window.scrollTo(0, scrollHall);
    });
    history.pushState({ sala: null }, '', location.pathname);
  }

  function toggleMenu() {
    const menu = $('menuLista');
    if (menu) menu.classList.toggle('aberto');
  }

  window.addEventListener('popstate', () => {
    const mChamas = $('modalChamas');
    if (mChamas && mChamas.classList.contains('active')) { fecharChamas(); return; }
    const m0 = $('modalCard');
    if (m0 && m0.classList.contains('active')) { fecharCard(); return; }
    const m1 = $('historiaModal');
    if (m1 && m1.classList.contains('active')) { fecharHistoria(); return; }
    const m2 = $('modalHNC');
    if (m2 && m2.classList.contains('active')) { fecharHNC(); return; }
    const m3 = $('lightbox');
    if (m3 && m3.classList.contains('active')) { fecharLightbox(); return; }
    if (salaAtual) { voltarAoHall(); }
  });

  // PORTAS
  function renderizarPortas() {
    const grid = $('gridPortas');
    const menu = $('menuLista');
    if (!grid || !menu) return;
    grid.innerHTML = ''; menu.innerHTML = '';
    PORTAS.forEach((p, i) => {
      const btn = document.createElement('button');
      btn.className = 'porta runa-' + p.id;
      btn.innerHTML = `
        <img class="porta-img" src="assets/img/${p.img}" alt="">
        <span class="porta-num">${i+1}</span>
        <span class="porta-texto">
          <span class="porta-titulo">${p.titulo}</span>
          <p>${p.desc}</p>
          <span class="seta">ENTRAR →</span>
        </span>`;
      btn.onclick = () => irParaPortal(p.id);
      grid.appendChild(btn);
      const a = document.createElement('a');
      a.textContent = (i+1) + '. ' + p.titulo;
      a.onclick = () => irParaPortal(p.id);
      menu.appendChild(a);
    });
  }

  // RUNAS NO TEXTO
  function aplicarRunasNoTexto(html) {
    if (!html) return html;

    // Markdown básico: **negrito** → <strong>
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong class="texto-negrito">$1</strong>');

    const nomes = ['Runa', 'Halvar', 'Svala', 'Ulf', 'Bardo', 'Brokkr', 'Eitri', 'Thor', 'Fenrir', 'Odin', 'Freya', 'Loki'];
    nomes.forEach(nome => {
      const regex = new RegExp(`\\b${nome}\\b`, 'g');
      html = html.replace(regex, `<span class="nome-proprio">${nome}</span>`);
    });
    if (typeof RUNAS_TEXTO !== 'undefined') {
      Object.entries(RUNAS_TEXTO).forEach(([palavra, runa]) => {
        const regex = new RegExp(`\\b(${palavra})\\b`, 'gi');
        html = html.replace(regex, `<span class="runa-texto ${runa}">$1</span>`);
      });
    }
    return html;
  }

  window.aplicarRunasNoTexto = aplicarRunasNoTexto;

  // CURTIDAS
  function seedCount(id) {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997;
    return 3000 + (h % 500);
  }
  function lerCurtidas() { try { return JSON.parse(localStorage.getItem('tf_curtidas') || '{}'); } catch(e) { return {}; } }
  function lerCurtidasUser() { try { return JSON.parse(localStorage.getItem('tf_curtidas_user') || '[]'); } catch(e) { return []; } }
  function salvarCurtidas(o) { localStorage.setItem('tf_curtidas', JSON.stringify(o)); }
  function salvarCurtidasUser(a) { localStorage.setItem('tf_curtidas_user', JSON.stringify(a)); }

  function getCount(id) {
    const c = lerCurtidas();
    if (c[id] === undefined) { c[id] = seedCount(id); salvarCurtidas(c); }
    return c[id];
  }

  function curtir(id, icone, btn, contador, textoEl) {
    if (!icone || !btn || !contador || !textoEl) return;
    const ja = lerCurtidasUser();
    if (ja.includes(id)) return;
    const c = lerCurtidas();
    c[id] = (c[id] || 0) + 1;
    salvarCurtidas(c);
    ja.push(id);
    salvarCurtidasUser(ja);
    icone.textContent = 'ᛗ';
    btn.classList.add('ativo');
    setTimeout(() => { btn.classList.remove('ativo'); btn.classList.add('marcado'); }, 3000);
    contador.textContent = c[id].toLocaleString('pt-BR');
    textoEl.textContent = 'Sua marca foi gravada';
  }

  function atualizarCurtir(id, icone, btn, contador, textoEl) {
    if (!icone || !btn || !contador || !textoEl) return;
    const c = lerCurtidas();
    if (c[id] === undefined) { c[id] = seedCount(id); salvarCurtidas(c); }
    const ja = lerCurtidasUser().includes(id);
    if (ja) {
      icone.textContent = 'ᛗ';
      btn.classList.add('marcado');
      textoEl.textContent = 'Sua marca foi gravada';
    } else {
      icone.textContent = '♡';
      btn.classList.remove('ativo', 'marcado');
      textoEl.textContent = 'Acenda essa história';
    }
    contador.textContent = c[id].toLocaleString('pt-BR');
  }

  // ===== AUXILIARES PARA CURTIR FOTOS (arte conceitual) =====
  function curtirFoto(id, icone, btn, contador, textoEl) {
    curtir(id, icone, btn, contador, textoEl);
  }

  function atualizarCurtirFoto(id, icone, btn, contador, textoEl) {
    atualizarCurtir(id, icone, btn, contador, textoEl);
  }
  // ==========================================================

  function curtirConto() {
    if (!contoAtual) return;
    curtir(contoAtual.id, $('acaoCurtirIcone'), $('acaoCurtir'), $('acaoContador'), $('acaoTexto'));
  }
  function curtirHNC() {
    curtir('hnc', $('acaoCurtirIconeHNC'), $('acaoCurtirHNC'), $('acaoContadorHNC'), $('acaoTextoHNC'));
  }

  // COMPARTILHAR
  function compartilharConto() {
    if (!contoAtual) return;
    const url = window.location.origin + window.location.pathname + '#' + contoAtual.id;
    compartilhar(contoAtual.titulo + ' — Taverna Fenrir', url);
  }
  function compartilharHNC() {
    const url = window.location.origin + window.location.pathname + '#historia-nao-contada';
    compartilhar('A Saga Continua — Taverna Fenrir', url);
  }
  function compartilhar(titulo, url) {
    if (navigator.share) {
      navigator.share({ title: titulo, url: url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(url).then(() => alert('Link copiado!')).catch(() => {});
    }
  }

  // CONTOS
  function renderizarContos() {
    const abertura = $('contosAbertura');
    if (abertura && typeof CONTOS_ABERTURA !== 'undefined' && CONTOS_ABERTURA) {
      abertura.innerHTML = `<img src="assets/img/${CONTOS_ABERTURA}" alt="Contos" onerror="this.parentElement.innerHTML='<div class=imagem-abertura-placeholder>Suba assets/img/${CONTOS_ABERTURA}</div>'">`;
    }
    const lista = $('listaContos');
    if (!lista) return;
    lista.innerHTML = '';
    CONTOS.forEach(c => {
      const div = document.createElement('div');
      const classeEspecial = c.microcontos ? ' conto-card-chamas' : '';
      div.className = 'conto-card' + classeEspecial;
      div.onclick = () => abrirHistoria(c.id);
      const preview = c.abas ? c.abas[0].texto : c.texto;
      const previewLimpo = preview.replace(/<[^>]+>/g, '').substring(0, 140).replace(/\n/g, ' ') + '...';
      const fotoHTML = c.foto
        ? '<img src="assets/img/' + c.foto + '" alt="' + c.titulo + '" loading="lazy">'
        : '<div class="conto-card-placeholder">Imagem em produção</div>';
      div.innerHTML = `
        <div class="conto-card-foto">${fotoHTML}</div>
        <div class="conto-card-conteudo">
          <span class="conto-tag${c.microcontos ? ' tag-chamas' : ''}">${c.subtitulo}</span>
          <h3>${c.titulo}</h3>
          <p>${previewLimpo}</p>
          <span class="ler-conto">${c.microcontos ? 'Abrir os microcontos →' : 'Ler o conto →'}</span>
        </div>`;
      lista.appendChild(div);
    });
  }

  function renderizarMicrocontos() {
    const lista = $('listaMicrocontos');
    if (!lista) return;
    lista.innerHTML = '';
    MICROCONTOS.forEach(m => {
      const div = document.createElement('div');
      div.className = 'microconto';
      div.innerHTML = `<h4>${m.titulo}</h4><div class="texto">${aplicarRunasNoTexto(m.texto)}</div>`;
      lista.appendChild(div);
    });
  }

  // MODAL
  function abrirHistoria(id) {
    if (typeof gtag !== 'undefined') {
      const cObj = CONTOS.find(c => c.id === id);
      const tit = cObj ? cObj.titulo : id;
      gtag('event', 'page_view', { page_title: 'Conto: ' + tit, page_location: window.location.origin + window.location.pathname + '#' + id });
    }
    const c = CONTOS.find(x => x.id === id);
    if (!c) return;

    // Se for o card da Dança das Chamas, abre modal próprio
    if (c.microcontos) {
      abrirMicrocontos();
      return;
    }

    contoAtual = c;
    abaAtual = 0;

    const img = $('historiaImagemAbertura');
    if (img) {
      if (c.imagemAbertura) {
        img.innerHTML = `<img src="assets/img/${c.imagemAbertura}" alt="${c.titulo}" onerror="this.parentElement.innerHTML='<div class=historia-imagem-abertura-placeholder>Suba assets/img/${c.imagemAbertura}</div>'">`;
      } else { img.innerHTML = ''; }
    }

    const titulo = $('historiaTitulo');
    if (titulo) titulo.textContent = c.titulo;
    const sub = $('historiaSub');
    if (sub) sub.textContent = c.subtitulo;

    const navBolinhas = $('historiaAbasBolinhas');
    if (navBolinhas) {
      navBolinhas.innerHTML = '';
      if (c.abas && c.abas.length > 1) {
        c.abas.forEach((aba, i) => {
          const bolinha = document.createElement('span');
          if (i === 0) bolinha.className = 'ativa';
          bolinha.onclick = () => { abaAtual = i; renderizarAba(); };
          navBolinhas.appendChild(bolinha);
        });
        navBolinhas.style.display = 'flex';
      } else {
        navBolinhas.style.display = 'none';
      }
    }

    const btnProx = $('btnHistoriaProxima');
    if (btnProx) btnProx.textContent = (c.abas && c.abas.length > 1) ? 'Avançar →' : 'Fechar ✕';

    renderizarAba();

    const audioBox = $('historiaAudioBox');
    if (audioRuna()) { audioRuna().pause(); audioRuna().currentTime = 0; }
    const audioBtn = $('historiaAudioBtn');
    if (audioBtn) audioBtn.textContent = '▶';
    audioRunaTocando = false;
    if (musicaLiberada && musica()) fadeVolume(musica(), CONFIG.volumes.musicaPadrao);

    if (c.audio && audioRuna()) {
      if (audioBox) audioBox.classList.add('visible');
      audioRuna().src = c.audio;
    } else {
      if (audioBox) audioBox.classList.remove('visible');
    }

    atualizarCurtir(c.id, $('acaoCurtirIcone'), $('acaoCurtir'), $('acaoContador'), $('acaoTexto'));
    renderizarSelos('historiaSelos');
    renderizarRedes('historiaRedes');
    renderizarRedes('hncRedes');

    const modal = $('historiaModal');
    if (modal) {
      modal.classList.add('active');
      modal.scrollTop = 0;
    }
    history.pushState({ modal: id }, '', '#' + id);
  }

  function renderizarAba() {
    const c = contoAtual;
    if (!c) return;
    const texto = c.abas ? c.abas[abaAtual].texto : c.texto;
    let textoHtml = aplicarRunasNoTexto(texto);
    textoHtml = textoHtml.replace(/^([A-ZÁÉÍÓÚÂÊÔÃÕÇ])/, '<span class="drop-cap-inicio">$1</span>');
    const el = $('historiaTexto');
    if (el) el.innerHTML = textoHtml;

    const navBolinhas = $('historiaAbasBolinhas');
    if (navBolinhas) {
      navBolinhas.querySelectorAll('span').forEach((b, i) => {
        b.classList.toggle('ativa', i === abaAtual);
      });
    }

    const prop = $('historiaPropaganda');
    if (prop) {
      if (c.propaganda) {
        prop.innerHTML = `<img src="assets/img/${c.propaganda}" alt="Propaganda" onerror="this.parentElement.innerHTML='<div class=imagem-propaganda-placeholder>Suba assets/img/${c.propaganda}</div>'">`;
        prop.style.display = 'block';
      } else {
        prop.innerHTML = ''; prop.style.display = 'none';
      }
    }

    const linkBox = $('historiaLinkBox');
    if (linkBox && c.link && c.linkTexto) {
      const link = $('historiaLink');
      if (link) { link.href = c.link; link.textContent = c.linkTexto + ' →'; }
      linkBox.classList.add('visivel');
    } else if (linkBox) {
      linkBox.classList.remove('visivel');
    }
  }

  function fecharHistoria() {
    const modal = $('historiaModal');
    if (modal) modal.classList.remove('active');
    if (audioRuna()) { audioRuna().pause(); audioRuna().currentTime = 0; }
    audioRunaTocando = false;
    const btn = $('historiaAudioBtn');
    if (btn) btn.textContent = '▶';
    if (musicaLiberada && musica()) fadeVolume(musica(), CONFIG.volumes.musicaPadrao);
    contoAtual = null;
    abaAtual = 0;
  }

  function proximaAba() {
    if (contoAtual && contoAtual.abas && abaAtual < contoAtual.abas.length - 1) {
      abaAtual++;
      renderizarAba();
    } else {
      fecharHistoria();
    }
  }

  function toggleHistoriaAudio() {
    const btn = $('historiaAudioBtn');
    if (!btn || !audioRuna()) return;
    if (audioRunaTocando) {
      audioRuna().pause(); btn.textContent = '▶'; audioRunaTocando = false;
      if (musicaLiberada && musica()) fadeVolume(musica(), CONFIG.volumes.musicaPadrao);
    } else {
      audioRuna().volume = 1;
      audioRuna().play().catch(() => {});
      btn.textContent = '❚❚'; audioRunaTocando = true;
      if (musicaLiberada && musica()) fadeVolume(musica(), CONFIG.volumes.musicaBaixa);
    }
  }

  // SELOS
  function renderizarSelos(containerId) {
    const el = $(containerId);
    if (!el) return;
    el.innerHTML = '';
    SIMBOLOS.forEach(s => {
      const div = document.createElement('div');
      div.className = 'selo';
      div.innerHTML = `<img src="assets/img/selos/${s.id}.png" alt="${s.nome}" onerror="this.outerHTML='<div class=selo-icone-fallback>${s.icone}</div>'"><div class="selo-nome">${s.nome}</div>`;
      div.onclick = () => {
        fecharHistoria();
        setTimeout(() => {
          if (s.historia === 'historia') { abrirHistoriaNaoContada(); }
          else if (s.historia === 'sobre') { irParaPortal('sobre'); }
          else if (s.historia === 'brokkr') { irParaPortal('mitologia'); }
          else { irParaPortal('contos'); setTimeout(() => abrirHistoria(s.historia), 600); }
        }, 300);
      };
      el.appendChild(div);
    });
  }

  function renderizarSelosFooter() {
    const el = $('footerSelos');
    if (!el) return;
    el.innerHTML = '';
    SIMBOLOS.forEach(s => {
      const div = document.createElement('div');
      div.className = 'selo-footer';
      div.innerHTML = `<img src="assets/img/selos/${s.id}.png" alt="${s.nome}" onerror="this.outerHTML='<div class=selo-icone-fallback>${s.icone}</div>'"><span>${s.nome}</span>`;
      div.onclick = () => {
        if (s.historia === 'historia') { abrirHistoriaNaoContada(); }
        else if (s.historia === 'sobre') { irParaPortal('sobre'); }
        else if (s.historia === 'brokkr') { irParaPortal('mitologia'); }
        else { irParaPortal('contos'); setTimeout(() => abrirHistoria(s.historia), 600); }
      };
      el.appendChild(div);
    });
  }

  function renderizarLojasFooter() {
    const el = $('footerLojas');
    if (!el) return;
    el.innerHTML = '';
    const lojas = [
      { id: 'aneis', nome: 'Relíquias da Runa' },
      { id: 'facas', nome: 'A Forja da Runa' },
      { id: 'casacos', nome: 'Peles do Norte' },
      { id: 'heavymetal', nome: 'O Som da Taverna' },
      { id: 'arte', nome: 'Arte Conceitual' }
    ];
    lojas.forEach(l => {
      const div = document.createElement('div');
      div.className = 'footer-loja-item';
      div.textContent = l.nome;
      div.onclick = () => irParaPortal(l.id);
      el.appendChild(div);
    });
  }

  // REDES
  function renderizarRedes(containerId) {
    const el = $(containerId);
    if (!el) return;
    el.innerHTML = '';
    const r = CONFIG.redes;
    const svgs = {
      instagram: `<svg viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="5.5" stroke="#c9a227" stroke-width="2.2" fill="none"/><circle cx="12" cy="12" r="4.2" stroke="#c9a227" stroke-width="2.2" fill="none"/><circle cx="17.8" cy="6.2" r="1.5" fill="#c9a227"/></svg>`,
      facebook: `<svg viewBox="0 0 24 24"><path d="M16.5 12h-2.7v8h-3.3v-8H8.5V9.4h2v-1.5c0-2 1.2-3.4 3.4-3.4h2.2v2.6h-1.5c-.7 0-1.1.4-1.1 1v1.3h2.7L16.5 12z" fill="#c9a227"/></svg>`,
      tiktok: `<svg viewBox="0 0 24 24"><path d="M20 8.5a5 5 0 01-3-1V16a6 6 0 11-6-6v3.3a2.7 2.7 0 102.7 2.7V2.5h3.3a4 4 0 003.7 4V8.5z" fill="#c9a227"/></svg>`,
      youtube: `<svg viewBox="0 0 24 24"><rect x="1.5" y="4.5" width="21" height="15" rx="4" fill="none" stroke="#c9a227" stroke-width="2"/><path d="M10 8.5v7l6-3.5-6-3.5z" fill="#c9a227"/></svg>`
    };
    ['instagram','facebook','tiktok','youtube'].forEach(red => {
      const a = document.createElement('a');
      a.href = r[red]; a.target = '_blank'; a.rel = 'noopener';
      a.setAttribute('aria-label', red);
      a.innerHTML = svgs[red];
      el.appendChild(a);
    });
  }

  // SLOTS
  function popularSlots() {
    $$('.slot-grid').forEach(grid => {
      const prefix = grid.dataset.prefix;
      const count = parseInt(grid.dataset.count || '6');
      if (grid.dataset.pronto) return;
      grid.dataset.pronto = '1';
      const emptyMsg = document.createElement('p');
      emptyMsg.className = 'slot-empty';
      emptyMsg.innerHTML = `Espaço reservado — suba <em>${prefix}1.png</em> em <em>assets/img/</em>`;
      grid.appendChild(emptyMsg);
      let alguma = false;
      for (let i = 1; i <= count; i++) {
        const slot = document.createElement('div');
        slot.className = 'slot';
        const img = document.createElement('img');
        img.alt = prefix + i;
        let tentouJpg = false;
        img.onload = () => { slot.classList.add('visivel'); if (!alguma) { alguma = true; emptyMsg.style.display = 'none'; } };
        img.onerror = () => {
          if (!tentouJpg) { tentouJpg = true; img.src = `assets/img/${prefix}${i}.jpg`; }
          else { slot.remove(); }
        };
        img.src = `assets/img/${prefix}${i}.png`;
        slot.appendChild(img);

        // ===== ARTE CONCEITUAL: curtir + compartilhar =====
        if (prefix === 'conceito') {
          const acoes = document.createElement('div');
          acoes.className = 'foto-acoes';

          const botaoCurtir = document.createElement('button');
          botaoCurtir.className = 'foto-curtir';
          botaoCurtir.type = 'button';
          botaoCurtir.setAttribute('aria-label', `Curtir ${prefix}${i}`);

          const icone = document.createElement('span');
          icone.className = 'foto-curtir-icone';

          const contador = document.createElement('span');
          contador.className = 'foto-contador';

          const texto = document.createElement('span');
          texto.className = 'foto-status';

          botaoCurtir.appendChild(icone);
          botaoCurtir.appendChild(contador);

          botaoCurtir.onclick = event => {
            event.stopPropagation();
            curtirFoto(`${prefix}${i}`, icone, botaoCurtir, contador, texto);
          };

          const botaoCompartilhar = document.createElement('button');
          botaoCompartilhar.className = 'foto-compartilhar';
          botaoCompartilhar.type = 'button';
          botaoCompartilhar.textContent = '↗';
          botaoCompartilhar.setAttribute('aria-label', `Compartilhar ${prefix}${i}`);

          botaoCompartilhar.onclick = event => {
            event.stopPropagation();
            const url = window.location.origin + window.location.pathname + `#${prefix}${i}`;
            compartilhar(`Arte conceitual ${i} — Taverna Fenrir`, url);
          };

          acoes.appendChild(botaoCurtir);
          acoes.appendChild(botaoCompartilhar);
          acoes.appendChild(texto);

          slot.appendChild(acoes);

          atualizarCurtirFoto(`${prefix}${i}`, icone, botaoCurtir, contador, texto);
        }
        // ==================================================

        grid.appendChild(slot);
      }
    });
  }

  // SOBRE
  function renderizarSobreRuna() {
    const c = $('sobreRunaConteudo');
    if (!c) return;
    const s = SOBRE_RUNA;
    let html = `<div class="sobre-grid"><div class="sobre-retrato">
      <img src="assets/img/runa-retrato.jpg" alt="Runa" onerror="this.outerHTML='<div class=retrato-placeholder>Suba assets/img/runa-retrato.jpg</div>'">
    </div><div>
      <div class="ficha-tecnica">
        <p><strong>Nome:</strong> ${s.ficha.nome}</p>
        <p><strong>Idade:</strong> ${s.ficha.idade}</p>
        <p><strong>Origem:</strong> ${s.ficha.origem}</p>
        <p><strong>Ocupação:</strong> ${s.ficha.ocupacao}</p>
      </div>
      <h3 style="font-size:1.05rem;margin-bottom:10px">Aparência</h3>
      <ul class="lista-atributos">${s.aparencia.map(a => `<li>${a}</li>`).join('')}</ul>
      <h3 style="font-size:1.05rem;margin-bottom:10px">Personalidade</h3>
      <ul class="lista-atributos">${s.personalidade.map(a => `<li>${a}</li>`).join('')}</ul>
    </div></div>
    <div class="centro"><button class="btn-player-runa" onclick="Taverna.ouvirHistoriaRuna()">▶ Ouvir a Runa contar a história dela</button></div>
    <h3 class="hall-titulo" style="margin-top:50px">A história, contada por ela mesma</h3>
    <p class="hall-sub">Senta. A cadeira é sua. O hidromel está quente.</p>
    <div class="monologo">`;
    s.monologo.forEach(m => {
      const txt = aplicarRunasNoTexto(m.texto);
      if (m.tipo === 'p') html += `<p>${txt}</p>`;
      else if (m.tipo === 'citacao') html += `<p class="citacao">${txt}</p>`;
      else if (m.tipo === 'final') html += `<p class="citacao-final">${txt}</p>`;
      else if (m.tipo === 'assinatura') html += `<p class="assinatura">${txt}</p>`;
    });
    html += `</div>`;
    if (s.fotoPropaganda) {
      html += `
        <div class="imagem-propaganda sobre-propaganda">
          <img src="assets/img/${s.fotoPropaganda}" alt="Runa e o pingente" onerror="this.parentElement.innerHTML='<div class=imagem-propaganda-placeholder>Suba assets/img/${s.fotoPropaganda}</div>'">
        </div>
        <div class="sobre-link-centro">
          <a class="btn-venda" href="${s.linkPropaganda}" target="_blank" rel="noopener">${s.linkPropagandaTexto} →</a>
        </div>`;
    }
    c.innerHTML = html;
  }

  function ouvirHistoriaRuna() {
    const audio = audioRuna();
    const btn = document.querySelector('.btn-player-runa');
    if (!audio) return;
    if (audioRunaTocando) {
      audio.pause(); audio.currentTime = 0; audioRunaTocando = false;
      if (btn) btn.innerHTML = '▶ Ouvir a Runa contar a história dela';
      if (musicaLiberada && musica()) fadeVolume(musica(), CONFIG.volumes.musicaPadrao);
    } else {
      const srcFinal = SOBRE_RUNA.audio;
      if (!audio.src || !audio.src.endsWith(srcFinal)) audio.src = srcFinal;
      audio.volume = 1;
      if (audio.readyState >= 2) {
        tocarHistoriaRuna(audio, btn);
      } else {
        const onReady = () => {
          audio.removeEventListener('canplay', onReady);
          tocarHistoriaRuna(audio, btn);
        };
        audio.addEventListener('canplay', onReady);
        audio.load();
      }
    }
  }

  function tocarHistoriaRuna(audio, btn) {
    const p = audio.play();
    if (p !== undefined) {
      p.then(() => {
        audioRunaTocando = true;
        if (btn) btn.innerHTML = '❚❚ Pausar história';
        if (musicaLiberada && musica()) fadeVolume(musica(), CONFIG.volumes.musicaBaixa);
      }).catch(e => {
        console.error('Audio falhou:', e.name, e.message);
        audioRunaTocando = false;
        if (btn) btn.innerHTML = '▶ Ouvir a Runa contar a história dela';
      });
    }
  }

  // VIKING

  // VIKING + MITOLOGIA — CARDS FECHADOS
  function renderizarSecao(config, prefixo, cor) {
    const intro = $(prefixo + 'Intro');
    if (intro) intro.textContent = config.intro;
    renderizarImagemAbertura(prefixo + 'Abertura', config.imagem);

    // Texto de introdução (só Mitologia tem) + link de livros abaixo
    if (config.introTexto) {
      const introEl = $(prefixo + 'IntroTexto');
      if (introEl) {
        let html = aplicarRunasNoTexto(config.introTexto);
        html = html.split('\n\n').map(p => '<p>' + p + '</p>').join('');
        introEl.innerHTML = html;

        // Link de livros logo abaixo do texto de introdução
        if (config.link2 && config.linkTexto2) {
          const blocoLink = document.createElement('div');
          blocoLink.className = 'centro';
          blocoLink.style.marginTop = '30px';
          blocoLink.innerHTML = '<a class="btn-venda" href="' + config.link2 + '" target="_blank" rel="noopener">' + config.linkTexto2 + ' →</a>';
          introEl.insertAdjacentElement('afterend', blocoLink);
        }
      }
    }

    const c = $(prefixo + 'Grupos');
    if (!c) return;
    c.innerHTML = '';

    // Função auxiliar — renderiza um grupo
    const renderizarGrupo = (g) => {
      const div = document.createElement('div');
      div.className = 'grupo-mae';

      const titulo = document.createElement('h3');
      titulo.className = 'grupo-mae-titulo';
      titulo.textContent = g.titulo;
      div.appendChild(titulo);

      const sub = document.createElement('p');
      sub.className = 'grupo-mae-sub';
      sub.textContent = g.subtitulo;
      div.appendChild(sub);

      const grid = document.createElement('div');
      grid.className = 'cards cards-fechados';

      g.cards.forEach(cd => {
        const card = document.createElement('div');
        card.className = 'card card-fechado';
        card.style.setProperty('--cor-sala', cor);

        const textoLimpo = (cd.texto || '').replace(/\*\*/g, '').replace(/\n\n/g, ' ');
        const primeiroP = textoLimpo.split(/\n/)[0] || '';
        const gancho = primeiroP.length > 130
          ? primeiroP.substring(0, 130).trim() + '...'
          : primeiroP.trim();

        const fotoHTML = cd.foto
          ? '<img src="assets/img/' + cd.foto + '" alt="' + cd.titulo + '" loading="lazy">'
          : '<div class="card-fechado-placeholder">Imagem em produção</div>';

        card.innerHTML = `
          <div class="card-fechado-foto">
            ${fotoHTML}
          </div>
          <div class="card-fechado-conteudo">
            ${cd.subtitulo ? '<span class="card-fechado-tag">' + cd.subtitulo + '</span>' : ''}
            <h4>${cd.titulo}</h4>
            <p>${gancho}</p>
            <span class="card-fechado-cta">Ler a história →</span>
          </div>`;

        card.onclick = () => {
          abrirCard({
            id: (prefixo) + '-' + cd.titulo.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            titulo: cd.titulo,
            tag: cd.subtitulo || '',
            texto: cd.texto,
            voceSabia: cd.voceSabia,
            foto: cd.foto || null,
            fotoInterna: cd.fotoInterna || null
          }, cor);
        };

        grid.appendChild(card);
      });

      div.appendChild(grid);
      c.appendChild(div);
    };

    // 1. Grupos normais (exceto grupoFinal)
    const gruposNormais = config.grupos.filter(g => g.id !== config.grupoFinal);
    const gruposFinal = config.grupoFinal
      ? config.grupos.filter(g => g.id === config.grupoFinal)
      : [];

    gruposNormais.forEach(renderizarGrupo);

    // 2. Placeholder "próxima história"
    const forjada = document.createElement('div');
    forjada.className = 'historia-forjada';
    forjada.innerHTML = '<div class="historia-forjada-titulo">A próxima história</div><div class="historia-forjada-sub">ainda está sendo forjada</div>';
    c.appendChild(forjada);

    // 3. Grupo final (grupoFinal)
    gruposFinal.forEach(renderizarGrupo);

    // Propaganda (opcional) — só aparece se config.propaganda existir
    if (config.propaganda) {
      const prop = document.createElement('div');
      prop.className = 'imagem-propaganda';
      prop.innerHTML = '<img src="assets/img/' + config.propaganda + '" alt="Propaganda" onerror="this.parentElement.innerHTML=\'<div class=imagem-propaganda-placeholder>Suba assets/img/' + config.propaganda + '</div>\'">';
      c.appendChild(prop);
    }

    const botao = document.createElement('div');
    botao.className = 'centro';
    botao.style.marginTop = '30px';
    botao.innerHTML = '<a class="btn-venda" href="' + config.link + '" target="_blank" rel="noopener">' + config.linkTexto + ' →</a>';
    c.appendChild(botao);
  }


  // DANÇA DAS CHAMAS — carrossel de microcontos
  // ============================================================
  let chamasIndex = 0;

  function abrirMicrocontos() {
    if (typeof gtag !== 'undefined') {
      gtag('event', 'page_view', { page_title: 'Modal: Dança das Chamas', page_location: window.location.origin + window.location.pathname + '#chamas' });
    }
    const carrossel = $('chamasCarrossel');
    const bolinhas = $('chamasBolinhas');
    if (!carrossel || typeof MICROCONTOS === 'undefined') return;

    chamasIndex = 0;
    carrossel.innerHTML = '';
    if (bolinhas) bolinhas.innerHTML = '';

    MICROCONTOS.forEach((m, i) => {
      const slide = document.createElement('div');
      slide.className = 'chamas-slide' + (i === 0 ? ' ativa' : '');
      slide.dataset.index = i;
      slide.innerHTML = '<h3>' + m.titulo + '</h3><div class="chamas-texto">' + aplicarRunasNoTexto(m.texto) + '</div>';
      carrossel.appendChild(slide);

      if (bolinhas) {
        const b = document.createElement('span');
        if (i === 0) b.className = 'ativa';
        b.onclick = () => { chamasIndex = i; atualizarChamas(); };
        bolinhas.appendChild(b);
      }
    });

    const modal = $('modalChamas');
    if (modal) modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function atualizarChamas() {
    const carrossel = $('chamasCarrossel');
    const bolinhas = $('chamasBolinhas');
    if (!carrossel) return;

    carrossel.querySelectorAll('.chamas-slide').forEach((s, i) => {
      s.classList.toggle('ativa', i === chamasIndex);
    });
    if (bolinhas) {
      bolinhas.querySelectorAll('span').forEach((b, i) => {
        b.classList.toggle('ativa', i === chamasIndex);
      });
    }
    // Rola o modal pro topo ao trocar de slide
    const modal = $('modalChamas');
    if (modal) modal.scrollTop = 0;
  }

  function chamasAnterior() {
    if (typeof MICROCONTOS === 'undefined') return;
    chamasIndex = (chamasIndex - 1 + MICROCONTOS.length) % MICROCONTOS.length;
    atualizarChamas();
  }

  function chamasProxima() {
    if (typeof MICROCONTOS === 'undefined') return;
    chamasIndex = (chamasIndex + 1) % MICROCONTOS.length;
    atualizarChamas();
  }

  function fecharChamas() {
    const modal = $('modalChamas');
    if (modal) modal.classList.remove('active');
    document.body.style.overflow = '';
  }

  // VENDAS
  function renderizarVendas() {
    ['aneis','facas','casacos','heavymetal'].forEach(id => {
      const v = SALAS_VENDA[id];
      if (!v) return;
      const t = $(id + 'Titulo');
      const s = $(id + 'Subtitulo');
      const txt = $(id + 'Texto');
      const link = $(id + 'Link');
      if (t) t.textContent = v.titulo;
      if (s) s.textContent = v.subtitulo;
      renderizarImagemAbertura(id + 'Abertura', v.imagem);
      if (txt) txt.innerHTML = aplicarRunasNoTexto(v.texto);
      const prop = $(id + 'Propaganda');
      if (prop && v.propaganda) {
        prop.innerHTML = `<img src="assets/img/${v.propaganda}" alt="Propaganda" onerror="this.parentElement.innerHTML='<div class=imagem-propaganda-placeholder>Suba assets/img/${v.propaganda}</div>'">`;
      }
      if (link) { link.href = v.link; link.textContent = v.linkTexto + ' →'; }
    });
  }

  function renderizarImagemAbertura(containerId, src) {
    const el = $(containerId);
    if (!el || !src) return;
    el.innerHTML = `<img src="assets/img/${src}" alt="Abertura" onerror="this.parentElement.innerHTML='<div class=imagem-abertura-placeholder>Suba assets/img/${src}</div>'">`;
  }

  // HNC
  let sagaEtapa=0;
  function tocarSagaAudio(){const a=$('sagaAudio'); if(!a) return; sagaEtapa=1; a.src='assets/audio/card10-eu-disse.mp3'; if(musicaLiberada&&musica()) fadeVolume(musica(),CONFIG.volumes.musicaBaixa); a.onended=()=>{if(sagaEtapa===1){sagaEtapa=2;a.src='assets/audio/card10-nao-conto.mp3';a.play().catch(()=>{});}else{sagaEtapa=0;if(musicaLiberada&&musica()) fadeVolume(musica(),CONFIG.volumes.musicaPadrao);}}; a.play().catch(()=>{});}
  function pararSagaAudio(){const a=$('sagaAudio'); sagaEtapa=0; if(a){a.pause();a.currentTime=0;a.removeAttribute('src');} if(musicaLiberada&&musica()) fadeVolume(musica(),CONFIG.volumes.musicaPadrao);}
  function abrirHistoriaNaoContada() {
    if (typeof gtag !== 'undefined') {
      gtag('event', 'page_view', { page_title: 'Modal: A História Não Contada', page_location: window.location.origin + window.location.pathname + '#historia-nao-contada' });
    }
    const el = $('hncTexto');
    if (el) el.innerHTML = aplicarRunasNoTexto(HISTORIA_NAO_CONTADA.texto);
    renderizarRedes('hncRedes');
    atualizarCurtir('hnc', $('acaoCurtirIconeHNC'), $('acaoCurtirHNC'), $('acaoContadorHNC'), $('acaoTextoHNC'));
    const modal = $('modalHNC');
    if (modal) modal.classList.add('active');
    history.pushState({ hnc: true }, '', '#historia-nao-contada'); tocarSagaAudio();
  }
  function fecharHNC() { pararSagaAudio();
    const modal = $('modalHNC');
    if (modal) modal.classList.remove('active');
  }

  // ============================================================
  // MODAL DE CARD (Viking / Mitologia)
  // ============================================================
  let cardAtual = null;

  function abrirCard(dados, corSala) {
    if (typeof gtag !== 'undefined') {
      gtag('event', 'page_view', { page_title: 'Card: ' + (dados.titulo || 'Sem titulo'), page_location: window.location.origin + window.location.pathname + '#card-' + (dados.id || '') });
    }
    if (!dados) return;
    cardAtual = dados;

    const foto = $('cardModalFoto');
    if (foto) {
      const fonte = dados.fotoInterna || dados.foto;
      if (fonte) {
        foto.innerHTML = '<img src="assets/img/' + fonte + '" alt="' + dados.titulo + '">';
      } else {
        foto.innerHTML = '<div class="foto-placeholder">Imagem em produção —<br>a história está sendo forjada.</div>';
      }
    }

    const tag = $('cardModalTag');
    if (tag) {
      tag.textContent = dados.tag || '';
      tag.style.color = corSala;
      tag.style.borderColor = corSala;
      tag.style.display = dados.tag ? 'inline-block' : 'none';
    }

    const titulo = $('cardModalTitulo');
    if (titulo) titulo.textContent = dados.titulo || '';

    const texto = $('cardModalTexto');
    if (texto) texto.innerHTML = aplicarRunasNoTexto(dados.texto || '');

    const vs = $('cardModalVoceSabia');
    if (vs) {
      if (dados.voceSabia && dados.voceSabia !== '[A PREENCHER]') {
        vs.innerHTML = '<strong>💡 VOCÊ SABIA?</strong>' + aplicarRunasNoTexto(dados.voceSabia);
        vs.style.display = 'block';
      } else {
        vs.style.display = 'none';
      }
    }

    atualizarCurtir('card-' + dados.id, $('cardCurtirIcone'), $('cardCurtir'), $('cardContador'), $('cardTexto'));

    const modal = $('modalCard');
    if (modal) {
      modal.classList.add('active');
      modal.scrollTop = 0;
    }
    document.body.style.overflow = 'hidden';
  }

  function fecharCard() {
    const modal = $('modalCard');
    if (modal) modal.classList.remove('active');
    document.body.style.overflow = '';
    cardAtual = null;
  }

  function curtirCard() {
    if (!cardAtual) return;
    curtir('card-' + cardAtual.id, $('cardCurtirIcone'), $('cardCurtir'), $('cardContador'), $('cardTexto'));
  }

  function compartilharCard() {
    if (!cardAtual) return;
    const url = window.location.origin + window.location.pathname + '#card-' + cardAtual.id;
    compartilhar(cardAtual.titulo + ' — Taverna Fenrir', url);
  }


  // LIGHTBOX
  function abrirLightbox(src) {
    const img = $('lightboxImg');
    const box = $('lightbox');
    if (img) img.src = src;
    if (box) box.classList.add('active');
  }
  function fecharLightbox() {
    const box = $('lightbox');
    if (box) box.classList.remove('active');
  }

  function toggleMusica() {
    if (!musica()) return;
    if (musica().paused) { musica().play(); if ($('btnMusica')) $('btnMusica').textContent = '❚❚'; }
    else { musica().pause(); if ($('btnMusica')) $('btnMusica').textContent = '▶'; salvarTempoMusica(); }
  }

  function renderizarArteCarrossel() {
    const container = $('arteCarrossel');
    if (!container) return;

    const BLOCOS = [
      { id: 'v1',      runa: 'algiz',    sim: 'ᛉ', desc: 'Onde tudo começou. Os primeiros esboços, ainda sem saber quem ela era.', fotos: ['conceito1.jpg','conceito2.jpg','conceito3.jpg','conceito4.jpg'] },
      { id: 'v2',      runa: 'isa',      sim: 'ᛁ', desc: 'Segunda tentativa. O rosto apareceu, mas a alma ainda não.', fotos: ['conceito5.jpg','conceito6.jpg','conceito7.jpg','conceito8.jpg'] },
      { id: 'v3',      runa: 'kenaz',    sim: 'ᚲ', desc: 'Terceira versão. O traço ficou meu. Deixei de copiar referência.', fotos: ['conceito9.jpg','conceito10.jpg'] },
      { id: 'v4',      runa: 'mannaz',   sim: 'ᛗ', desc: 'A versão que virou referência. Foi aqui que ela começou a olhar de volta.', fotos: ['conceito11.jpg','conceito12.jpg','conceito13.jpg','conceito14.jpg','conceito15.jpg','conceito16.jpg'] },
      { id: 'v5',      runa: 'othala',   sim: 'ᛟ', desc: 'Refinamento final. Depois de tudo pronto, ela já respirava sozinha.', fotos: ['conceito17.jpg','conceito18.jpg','conceito19.jpg','conceito20.jpg','conceito21.jpg'] },
      { id: 'taverna', runa: 'thurisaz', sim: 'ᚦ', desc: 'O cenário. A porta feita de raiz, a casa que ela construiu.', fotos: ['conceito22.jpg','conceito23.jpg','conceito24.jpg'] },
      { id: 'bardo',   runa: 'wunjo',    sim: 'ᚹ', desc: 'Ainda faltava um pouco de vida nesse lugar. Aí nasceu a ideia de Bardo.', fotos: ['conceito25.jpg'] }
    ];

    function mudarFoto(blocoId, novoIndex) {
      const carrossel = document.querySelector('.arte-carrossel[data-bloco="' + blocoId + '"]');
      if (!carrossel) return;
      const fotos = carrossel.querySelectorAll('.arte-foto');
      fotos.forEach((f, i) => f.classList.toggle('ativa', i === novoIndex));
      const blocoEl = carrossel.closest('.arte-bloco');
      if (!blocoEl) return;
      blocoEl.querySelectorAll('.arte-bolinhas span').forEach((b, i) => b.classList.toggle('ativa', i === novoIndex));
    }

    function getFotoAtual(blocoId) {
      const carrossel = document.querySelector('.arte-carrossel[data-bloco="' + blocoId + '"]');
      if (!carrossel) return 0;
      const ativa = carrossel.querySelector('.arte-foto.ativa');
      return ativa ? parseInt(ativa.dataset.index) : 0;
    }

    container.innerHTML = '';

    BLOCOS.forEach((bloco, idx) => {
      const blocoEl = document.createElement('div');
      blocoEl.className = 'arte-bloco';

      const carrossel = document.createElement('div');
      carrossel.className = 'arte-carrossel';
      carrossel.dataset.bloco = bloco.id;

      bloco.fotos.forEach((foto, i) => {
        const fotoEl = document.createElement('div');
        fotoEl.className = 'arte-foto' + (i === 0 ? ' ativa' : '');
        fotoEl.dataset.index = i;
        fotoEl.innerHTML = '<img src="assets/img/' + foto + '" alt="Runa — ' + bloco.id + '" loading="lazy">';
        carrossel.appendChild(fotoEl);
      });

      blocoEl.appendChild(carrossel);

      if (bloco.fotos.length > 1) {
        const bolinhas = document.createElement('div');
        bolinhas.className = 'arte-bolinhas';
        bloco.fotos.forEach((_, i) => {
          const b = document.createElement('span');
          if (i === 0) b.className = 'ativa';
          b.dataset.index = i;
          b.onclick = () => mudarFoto(bloco.id, i);
          bolinhas.appendChild(b);
        });
        blocoEl.appendChild(bolinhas);

        const nav = document.createElement('div');
        nav.className = 'arte-nav';
        const prev = document.createElement('button');
        prev.textContent = '← Voltar';
        prev.onclick = () => {
          const atual = getFotoAtual(bloco.id);
          mudarFoto(bloco.id, (atual - 1 + bloco.fotos.length) % bloco.fotos.length);
        };
        const next = document.createElement('button');
        next.textContent = 'Avançar →';
        next.onclick = () => {
          const atual = getFotoAtual(bloco.id);
          mudarFoto(bloco.id, (atual + 1) % bloco.fotos.length);
        };
        nav.appendChild(prev);
        nav.appendChild(next);
        blocoEl.appendChild(nav);
      }

      const acoes = document.createElement('div');
      acoes.className = 'arte-acoes';

      const btnCurtir = document.createElement('button');
      btnCurtir.className = 'arte-balao arte-curtir';
      btnCurtir.setAttribute('aria-label', 'Curtir');
      const icone = document.createElement('span');
      icone.className = 'arte-icone';
      icone.textContent = '♡';
      btnCurtir.appendChild(icone);

      const contador = document.createElement('span');
      contador.className = 'arte-contador';

      const textoStatus = document.createElement('p');
      textoStatus.className = 'arte-status';
      textoStatus.style.display = 'none';

      const idCurto = 'arte-' + bloco.id;

      btnCurtir.onclick = () => {
        curtir(idCurto, icone, btnCurtir, contador, textoStatus);
        atualizarCurtir(idCurto, icone, btnCurtir, contador, textoStatus);
      };

      const btnShare = document.createElement('button');
      btnShare.className = 'arte-balao';
      btnShare.textContent = '↗';
      btnShare.setAttribute('aria-label', 'Compartilhar');
      btnShare.onclick = () => {
        const url = window.location.origin + window.location.pathname + '#' + idCurto;
        compartilhar('Arte conceitual — Taverna Fenrir', url);
      };

      acoes.appendChild(btnCurtir);
      acoes.appendChild(contador);
      acoes.appendChild(btnShare);
      blocoEl.appendChild(acoes);

      atualizarCurtir(idCurto, icone, btnCurtir, contador, textoStatus);

      const desc = document.createElement('p');
      desc.className = 'arte-descricao';
      desc.textContent = bloco.desc;
      blocoEl.appendChild(desc);

      container.appendChild(blocoEl);

      if (idx < BLOCOS.length - 1) {
        const runaEl = document.createElement('div');
        runaEl.className = 'arte-runa-sep ' + BLOCOS[idx + 1].runa;
        runaEl.textContent = BLOCOS[idx + 1].sim;
        container.appendChild(runaEl);
      }
    });
  }

  // INIT
  function init() {
    renderizarPortas(); const hv=$('heroVideo'); if(hv&&'IntersectionObserver' in window){new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)hv.play().catch(()=>{});else hv.pause();})).observe(hv);}
    renderizarContos();
    renderizarMicrocontos();
    renderizarSobreRuna();
    renderizarSecao(VIKING, 'universo', '#e8564a');
    renderizarSecao(MITOLOGIA, 'mitologia', '#d4915a');
    renderizarVendas();
    renderizarSelosFooter();
    renderizarLojasFooter();
    renderizarRedes('footerRedes');
    renderizarArteCarrossel();

    // Listener do áudio da Runa — só depois que tudo existe
    const a = audioRuna();
    if (a) {
      a.addEventListener('ended', () => {
        audioRunaTocando = false;
        const btn = $('historiaAudioBtn');
        if (btn) btn.textContent = '▶';
        if (musicaLiberada && musica()) fadeVolume(musica(), CONFIG.volumes.musicaPadrao);
      });
    }

    setInterval(salvarTempoMusica, 5000);
    window.addEventListener('beforeunload', salvarTempoMusica);
    document.addEventListener('visibilitychange', () => { if (document.hidden) salvarTempoMusica(); });

    document.addEventListener('click', (e) => {
      const menu = $('menuLista'), toggle = document.querySelector('.menu-toggle');
      if (!menu || !toggle) return;
      if (!menu.contains(e.target) && !toggle.contains(e.target)) menu.classList.remove('aberto');
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { fecharChamas(); fecharCard(); fecharHistoria(); fecharHNC(); fecharLightbox(); }
    });

    const m1 = $('modalHNC');
    if (m1) m1.addEventListener('click', (e) => { if (e.target.id === 'modalHNC') fecharHNC(); });
    const m2 = $('historiaModal');
    if (m2) m2.addEventListener('click', (e) => { if (e.target.id === 'historiaModal') fecharHistoria(); });
  }

  return {
    entrar, pularEntrada, pularTransicao, irParaPortal, voltarAoHall, toggleMenu,
    abrirHistoria, fecharHistoria, toggleHistoriaAudio, ouvirHistoriaRuna,
    curtirConto, curtirHNC, compartilharConto, compartilharHNC,
    abrirHistoriaNaoContada, fecharHNC,
    abrirCard, fecharCard, curtirCard, compartilharCard,
    abrirMicrocontos, fecharChamas, chamasAnterior, chamasProxima,
    abrirLightbox, fecharLightbox,
    toggleMusica, proximaAba, init
  };
})();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', Taverna.init);
} else {
  Taverna.init();
       }

