// Visor de la revista: StPageFlip (MIT) sobre las imágenes de paginas/, con los enlaces del PDF
// como zonas clickeables. Los datos salen de datos.json (los genera `revista web`).
(async function () {
  const libro = document.getElementById("libro");
  const cargando = document.getElementById("cargando");
  const entrada = document.getElementById("pagina");
  const total = document.getElementById("total");

  const datos = await (await fetch("datos.json")).json();
  const n = datos.paginas;
  total.textContent = "/ " + n;
  entrada.max = n;

  const GRANDE = 600; // % de página al cuadrado: más que eso (~6 % del área) se muestra como botón
  const etiqueta = (url) =>
    /wa\.me|whatsapp/i.test(url) ? "WhatsApp ↗" :
    /instagram/i.test(url) ? "Instagram ↗" :
    /facebook/i.test(url) ? "Facebook ↗" :
    /^mailto:/i.test(url) ? "Mail ↗" : "Ver más ↗";
  const nombre = (i) => "paginas/" + String(i + 1).padStart(3, "0") + ".webp";

  // Una hoja por página, con sus zonas de enlace.
  const hojas = [];
  for (let i = 0; i < n; i++) {
    const hoja = document.createElement("div");
    hoja.className = "hoja";
    if (i === 0 || i === n - 1) hoja.dataset.density = "hard";
    const img = document.createElement("img");
    img.alt = "Página " + (i + 1);
    img.dataset.src = nombre(i);
    img.decoding = "async";
    hoja.appendChild(img);
    for (const z of datos.enlaces[i] || []) {
      const a = document.createElement("a");
      if (z.url && z.w * z.h > GRANDE) {
        // Un enlace que tapa todo un aviso no deja arrastrar la hoja (StPageFlip no gira si el
        // gesto empieza sobre un enlace): va como botón chico en la esquina del aviso.
        a.className = "zona-boton";
        a.style.right = (100 - z.x - z.w) + "%";
        a.style.bottom = (100 - z.y - z.h) + "%";
        a.textContent = etiqueta(z.url);
      } else {
        a.className = "zona";
        a.style.left = z.x + "%";
        a.style.top = z.y + "%";
        a.style.width = z.w + "%";
        a.style.height = z.h + "%";
      }
      if (z.url) {
        a.href = z.url;
        a.target = "_blank";
        a.rel = "noopener";
        a.title = z.url.replace(/^https?:\/\//, "").replace(/^mailto:/, "");
      } else {
        a.href = "#pagina=" + z.pagina;
        a.title = "Ir a la página " + z.pagina;
        a.addEventListener("click", (e) => {
          e.preventDefault();
          ir(z.pagina);
        });
      }
      hoja.appendChild(a);
    }
    hojas.push(hoja);
    libro.appendChild(hoja);
  }

  // Carga perezosa: solo las páginas cerca de la que se está viendo.
  function cargarCerca(i) {
    for (let j = Math.max(0, i - 3); j <= Math.min(n - 1, i + 4); j++) {
      const img = hojas[j].querySelector("img");
      if (img.dataset.src) {
        img.src = img.dataset.src;
        delete img.dataset.src;
      }
    }
  }

  const desdeHash = () => {
    const m = location.hash.match(/pagina=(\d+)/);
    return m ? Math.min(Math.max(parseInt(m[1], 10), 1), n) : 1;
  };
  const inicio = desdeHash() - 1;
  cargarCerca(inicio);

  const pf = new St.PageFlip(libro, {
    width: datos.ancho,
    height: datos.alto,
    size: "stretch",
    minWidth: 240,
    maxWidth: datos.ancho,
    minHeight: 340,
    maxHeight: datos.alto,
    showCover: true,
    usePortrait: true,
    mobileScrollSupport: false,
    maxShadowOpacity: 0.4,
    flippingTime: 650,
    startPage: inicio,
  });
  pf.loadFromHTML(hojas);

  function ajustarAlto() {
    // El libro ocupa el escenario: alto disponible y ancho según una o dos páginas.
    const esc = libro.parentElement.getBoundingClientRect();
    const dos = window.innerWidth > window.innerHeight * 0.9 && window.innerWidth > 640;
    const prop = datos.alto / datos.ancho;
    const anchoPorAlto = (esc.height - 8) / prop * (dos ? 2 : 1);
    libro.style.width = Math.min(esc.width, anchoPorAlto) + "px";
  }

  function mostrar(i) {
    const pags = pf.getOrientation() === "landscape" && i > 0 && i < n - 1
      ? (i % 2 === 1 ? [i, i + 1] : [i - 1, i]) : [i];
    entrada.value = pags[0] + 1;
    entrada.title = pags.map((p) => p + 1).join("–");
    history.replaceState(null, "", "#pagina=" + (pags[0] + 1));
    cargarCerca(i);
  }

  function ir(pagina) {
    const i = Math.min(Math.max(pagina, 1), n) - 1;
    cargarCerca(i);
    pf.flip(i);
  }

  pf.on("flip", (e) => mostrar(e.data));
  pf.on("changeOrientation", () => mostrar(pf.getCurrentPageIndex()));
  pf.on("init", () => {
    cargando.remove();
    mostrar(pf.getCurrentPageIndex());
  });

  document.getElementById("anterior").onclick = () => pf.flipPrev();
  document.getElementById("siguiente").onclick = () => pf.flipNext();
  document.getElementById("indice").onclick = () => ir(datos.indice || 3);
  document.getElementById("pantalla").onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  };
  entrada.addEventListener("change", () => ir(parseInt(entrada.value, 10) || 1));
  document.addEventListener("keydown", (e) => {
    if (e.target === entrada) return;
    if (e.key === "ArrowRight" || e.key === "PageDown") pf.flipNext();
    else if (e.key === "ArrowLeft" || e.key === "PageUp") pf.flipPrev();
    else if (e.key === "Home") ir(1);
    else if (e.key === "End") ir(n);
  });
  window.addEventListener("hashchange", () => {
    const p = desdeHash();
    if (p - 1 !== pf.getCurrentPageIndex()) ir(p);
  });

  let espera;
  window.addEventListener("resize", () => {
    clearTimeout(espera);
    espera = setTimeout(() => { ajustarAlto(); pf.update(); }, 150);
  });
  ajustarAlto();
  pf.update();
})();
