# Librerías alojadas en local (vendor)

Instaladas con `npm install --save-exact --ignore-scripts` en una carpeta temporal (borrada después). Solo se copian los `.min.js`, sin modificar. Sin CDNs: se sirven desde este mismo servidor.

| Archivo | Paquete | Versión exacta | Licencia | Integridad del paquete npm (package-lock) |
|---|---|---|---|---|
| `gsap.min.js` | `gsap` (`dist/gsap.min.js`) | 3.15.1 | GreenSock Standard «no charge» License · https://gsap.com/standard-license (gratuita, también para uso comercial) | `sha512-63yjWRFWj3QRP1UOuD8kcidCcy3nxb1mMRpwHr/xJRvPfm9GtWOXFAYUiL0ro1fgPq2nY53LR+98pAgy9BumBg==` |
| `ScrollTrigger.min.js` | `gsap` (`dist/ScrollTrigger.min.js`) | 3.15.1 | Igual que GSAP | (mismo paquete) |
| `three.module.min.js` | `three` (`build/three.module.min.js`) | 0.169.0 (r169) | MIT · `LICENSE-three.txt` al lado | copiado de la demo 01 de Estudio IA (origen: `5-Labs/oficina-jules/node_modules/three`) |
| `lenis.min.js` | `lenis` (`dist/lenis.min.js`) | 1.3.27 | MIT · © 2024 darkroom.engineering | `sha512-QIHNH4LIfWyLfgH/5K0aTGZgyFJJ7GfHNcaH/AIgyKjb8gstLh5siNGvrVqz1w5ClLXzOvllBVk7vby8JzUVPQ==` |

- GSAP y ScrollTrigger llevan su aviso de licencia en la cabecera `/*! … */` del `.min.js`; no se quita.
- `lenis.min.js` no trae cabecera, así que el texto MIT completo va al lado, en `LICENSE-lenis.txt` (copiado del paquete), como exige la licencia.
- Se cargan como scripts clásicos (`window.gsap`, `window.ScrollTrigger`, `window.Lenis`), con `defer` y en este orden: gsap → ScrollTrigger → lenis → `main.js`.
- `lenis.min.js` termina en `//# sourceMappingURL=lenis.min.js.map`; el `.map` no se copia a propósito (solo da un aviso si las herramientas de desarrollo están abiertas).
- Para actualizar: repetir la instalación con la versión nueva fijada, copiar los tres `.min.js`, actualizar esta tabla y subir el `?v=` de los `<script>`.
- 3.0: `three.module.min.js` es un módulo ES; lo importa `assets/js/rsa3d.js` con `import()` cuando la página queda libre o con la primera interacción (no entra en la carga inicial).
