# 🤟 Aprende LSC: alfabeto en Lengua de Señas Colombiana

Programa web que **enseña y evalúa el alfabeto dactilológico de la Lengua de Señas Colombiana (LSC)** usando la cámara: mira tu mano, te dice qué dedo corregir y te pone nota.

**▶️ Pruébalo:** https://dabs77.github.io/senas-lsc/

Todo corre en el navegador con [MediaPipe Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker). El video **no sale de tu equipo**.

## Modos

| Modo | Qué hace |
|---|---|
| 📖 **Aprender** | Eliges una letra, ves la ilustración y la instrucción, y una lista de condiciones se pone en ✅ / ❌ en vivo con la corrección exacta ("Estira el meñique", "Junta la punta del pulgar con la del medio"…). Al sostenerla bien ~1 s, pasa a la siguiente. |
| 🎯 **Practicar** | Letras al azar, con más frecuencia las que más te cuestan. Cuenta tu racha. |
| 🔤 **Deletrear** | Palabras (HOLA, COLOMBIA, AREPA, NIÑO…) letra por letra. |
| 📝 **Examen** | 10 letras al azar, 12 s cada una. Nota de 0 a 5, tiempo por letra y qué repasar. Guarda el historial. |
| 🔬 **Laboratorio** | Muestra lo que "ve" el programa (ángulos de cada articulación, orientación de la palma, contactos) y te deja **grabar tus propias referencias** (o las de tu profesor) para que te reconozca mejor. Se pueden exportar e importar en JSON. |

El progreso (estrellas por letra, mejor racha, exámenes) se guarda en tu navegador.

## Referencias de cada letra

Cada letra tiene tres vistas:

- **📷 Foto:** foto oficial de una mano real haciendo la letra, del [Diccionario de LSC del INSOR](https://educativo.insor.gov.co/catdiccionario/alfabeto/), con flechas en las letras con movimiento. Se carga directamente desde el sitio del INSOR (no se copia en este repositorio). Con **🪞 Espejo** se invierte para que se vea igual que tu mano en la cámara.
- **▶️ Video:** el fragmento de esa letra del video [Abecedario en Lengua de Señas Colombiana](https://www.youtube.com/watch?v=7SmEeoNeZXY) del canal SEÑANTES, que explica cada letra con trucos y subtítulos. Se reproduce incrustado desde YouTube.
- **🖐 3D:** esquema generado por la app (sirve si no hay internet o si las otras fuentes cambian).

En el **Examen** no se muestran referencias ni pistas.

## El alfabeto

Son 27 letras (A–Z y Ñ). **G, H, J, Ñ, S y Z llevan movimiento** (↻ en la app):

- **G:** el índice se dobla hacia abajo
- **H:** índice y medio se inclinan hacia abajo
- **J:** el meñique dibuja una J
- **Ñ:** la N se sacude de lado a lado
- **S:** el índice dibuja una S
- **Z:** índice y medio dibujan una Z

Ojo si vienes del alfabeto americano (ASL): en LSC son distintas, entre otras, la **U** (índice y meñique, como cuernos), la **F** (índice y pulgar arriba, juntos), la **T** (tres dedos arriba e índice horizontal tocando el pulgar), la **Q** (dedos rectos unidos en pico), la **P** (apunta hacia abajo), la **S** (índice que dibuja una S) y la **Z** (con dos dedos).

**Fuentes:**
- INSOR / Instituto Caro y Cuervo, [*Diccionario básico de la Lengua de Señas Colombiana*](https://web.archive.org/web/20220616190927/http://www.insor.gov.co/descargar/diccionario_basico_completo.pdf) (2006), alfabeto manual p. 573.
- FENASCOL, [*Lengua de Señas Colombiana, Tomo 1*](https://fenascol.org.co/wp-content/uploads/2022/01/Tomo-1-LSC-Fenascol.pdf) (contraportada).
- Tesis de la [U. Distrital](https://repository.udistrital.edu.co/items/e3ab4dd2-11ac-4f5e-8c40-7e056af2f193), la UPN y la Univalle sobre reconocimiento del alfabeto dactilológico colombiano. Las letras con movimiento salen de estas tesis.

Las ilustraciones de la app son una mano 3D sintética generada por código (no son fotos). Si ves una diferencia con la forma que te enseñaron, la mejor referencia es una persona sorda o un intérprete. Puedes grabar esa versión en el Laboratorio.

## Cómo evalúa

1. MediaPipe da 21 puntos 3D de la mano en cada cuadro.
2. `hand.js` calcula cuánto se dobla cada articulación (nudillo, medio, punta), la orientación de la palma, dónde está el pulgar respecto a la palma, qué puntas se tocan, la abertura entre dedos y si están cruzados.
3. Cada letra (`letters.js`) es una lista de condiciones con puntaje de 0 a 1 y una corrección en español. La letra se da por buena cuando todas se cumplen y se sostiene ~0.8 s.
4. Las letras con movimiento además comparan la trayectoria de un dedo con una plantilla (J, S, Z), detectan un cambio de forma (G, H) o cuentan vaivenes (Ñ).
5. Si grabaste referencias, se comparan con un vector de 27 rasgos de tu mano (vecino más cercano).

## Pruebas

```bash
node test/selftest.mjs     # cada letra sintética pasa sus reglas y no se confunde (mano derecha e izquierda)
node test/robustness.mjs   # 60 variaciones con ruido por letra: % aceptadas y % confundidas
```

Con ±10° de ruido en las articulaciones y ±15° en la orientación, las reglas aceptan ~98% de las variaciones y se confunden con otra letra ~1% de las veces. Una mano real es más difícil que una sintética: si una letra te cuesta, mira el Laboratorio y graba tu referencia.

## Correr localmente

```bash
git clone https://github.com/Dabs77/senas-lsc.git
cd senas-lsc
python3 -m http.server 8000   # la cámara necesita https o localhost
# abre http://localhost:8000
```

Sin dependencias ni compilación.

## Licencia

MIT
