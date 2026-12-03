// Referencias externas por letra. NO se copian al repositorio: se cargan desde la fuente original, con crédito.
//
// Fotos: INSOR (Instituto Nacional para Sordos), Diccionario de LSC, categoría "Alfabeto":
//   https://educativo.insor.gov.co/catdiccionario/alfabeto/
// Video: canal SEÑANTES, "Abecedario (Abc) en Lengua de Señas Colombiana (LSC)", con un capítulo por letra:
//   https://www.youtube.com/watch?v=7SmEeoNeZXY

export const INSOR_PAGE = "https://educativo.insor.gov.co/catdiccionario/alfabeto/";
export const VIDEO_ID = "7SmEeoNeZXY";
export const VIDEO_PAGE = `https://www.youtube.com/watch?v=${VIDEO_ID}`;

const U = "https://educativo.insor.gov.co/wp-content/uploads/";
export const PHOTOS = {
  A: `${U}2020/12/letraa.jpg`,
  B: `${U}2020/12/04-b.jpg`,
  C: `${U}2021/02/letrac.jpg`,
  D: `${U}2021/02/letrad-1.jpg`,
  E: `${U}2021/02/letrae.jpg`,
  F: `${U}2021/02/letraf.jpg`,
  G: `${U}2021/02/letrag-1.jpg`,
  H: `${U}2021/02/letrah-1.jpg`,
  I: `${U}2021/02/letrai.jpg`,
  J: `${U}2021/02/letraj-1.jpg`,
  K: `${U}2021/02/letrak.jpg`,
  L: `${U}2021/02/letral.jpg`,
  M: `${U}2021/02/letram.jpg`,
  N: `${U}2021/02/letran.jpg`,
  Ñ: `${U}2021/02/letrann-1.jpg`,
  O: `${U}2021/02/letrao.jpg`,
  P: `${U}2021/02/letrap.jpg`,
  Q: `${U}2021/02/letraq.jpg`,
  R: `${U}2021/02/letrar.jpg`,
  S: `${U}2021/02/letras-1.jpg`,
  T: `${U}2021/02/letrat.jpg`,
  U: `${U}2021/02/letrau.jpg`,
  V: `${U}2021/02/letrav.jpg`,
  W: `${U}2021/02/letraw.jpg`,
  X: `${U}2021/02/letrax.jpg`,
  Y: `${U}2021/02/letray.jpg`,
  Z: `${U}2021/02/letraz-2.jpg`,
};

// Capítulos del video (segundos): [inicio, fin]
const CHAPTERS = [
  ["A", "00:52"], ["B", "01:10"], ["C", "01:19"], ["D", "01:22"], ["E", "01:53"], ["F", "02:06"],
  ["G", "02:15"], ["H", "02:31"], ["I", "02:45"], ["J", "03:00"], ["K", "03:14"], ["L", "03:59"],
  ["M", "04:18"], ["N", "04:46"], ["Ñ", "04:53"], ["O", "05:07"], ["P", "05:18"], ["Q", "05:48"],
  ["R", "06:02"], ["S", "06:14"], ["T", "06:26"], ["U", "07:13"], ["V", "07:18"], ["W", "07:21"],
  ["X", "07:44"], ["Y", "08:07"], ["Z", "08:20"], ["fin", "08:32"],
];
const sec = (t) => t.split(":").reduce((a, b) => a * 60 + Number(b), 0);
export const VIDEO_TIMES = Object.fromEntries(
  CHAPTERS.slice(0, -1).map(([id, t], i) => [id, [sec(t), sec(CHAPTERS[i + 1][1])]]),
);

export const videoEmbedUrl = (id) => {
  const [start, end] = VIDEO_TIMES[id];
  return `https://www.youtube-nocookie.com/embed/${VIDEO_ID}?start=${start}&end=${end}&autoplay=1&mute=1&rel=0&modestbranding=1&playsinline=1`;
};
