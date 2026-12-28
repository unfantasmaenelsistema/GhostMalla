# CLOUDTAN: Arquitectos de la Nube

**CLOUDTAN** es un juego de mesa de estrategia estilo Catán temático de **ciberseguridad e infraestructura cloud**, 100% client-side (sin backend ni claves de API externas) y listo para desplegar en **GitHub Pages**.

---

## 1. Objetivo del juego

Compite contra otros arquitectos (humanos o CPU) para construir la red de infraestructura más sólida y resiliente. **Gana inmediatamente el primer jugador que alcance 10 Puntos de Victoria (PV)** durante su turno.

---

## 2. El tablero hexagonal

El mapa se genera aleatoriamente en cada partida siguiendo la geometría oficial:

- **19 hexágonos de terreno** dispuestos en anillos `3 - 4 - 5 - 4 - 3`:
  - **Fibra** *(Madera — 4 hexágonos, verde bosque)*: cables y nodos ópticos.
  - **Silicio / Chips** *(Arcilla — 3 hexágonos, terracota)*: obleas de silicio y pistas de cobre.
  - **Ancho de Banda** *(Oveja — 4 hexágonos, cian/verde lima)*: antenas y espectro.
  - **Energía** *(Trigo — 4 hexágonos, amarillo dorado)*: granjas solares y distribución eléctrica.
  - **Cripto / GPU** *(Piedra — 3 hexágonos, gris azulado)*: racks de cómputo.
  - **Zona Muerta / Blackhole** *(Desierto — 1 hexágono, gris oscuro)*: no produce recursos; aquí inicia el **Bot DDoS** (Ladrón).
- **Fichas numéricas (2 al 12, sin 7)**: los números **6 y 8** están resaltados en rojo y muestran 5 puntos de probabilidad. El generador evita colocar un 6 y un 8 adyacentes.
- **54 vértices** clicables para desplegar **Nodos** y **Clústeres**.
- **72 aristas** clicables para tender **Enlaces de Fibra**.
- **9 puertos marítimos** en el borde exterior:
  - **4 puertos genéricos (3:1)**: entrega 3 cartas del mismo recurso por 1 de cualquier otro.
  - **5 puertos especializados (2:1)**: uno por cada recurso (entrega 2 del recurso del puerto por 1 de cualquier otro).

---

## 3. Cómo jugar

### Configuración inicial
Al abrir el juego puedes elegir:
- Entre **3 y 4 jugadores**.
- Nombres personalizados.
- Colores clásicos (**Rojo**, **Azul**, **Naranja**, **Blanco**).
- Control **Humano** o **CPU (IA)** para cada plaza.

Si ya tienes una partida guardada en el navegador, aparecerá el botón **Continuar partida**.

### Fase de despliegue inicial (Orden Serpiente)
- **Ronda 1** (`1 → 2 → 3 → 4`): cada jugador coloca **1 Nodo** en cualquier vértice que cumpla la **regla de distancia** (no puede haber otro Nodo o Clúster en los vértices adyacentes) y **1 Enlace de Fibra** conectado a ese Nodo.
- **Ronda 2** (`4 → 3 → 2 → 1`): cada jugador coloca su **2.º Nodo** + **2.º Enlace**, y recibe inmediatamente **1 carta de recurso por cada hexágono adyacente** (excepto Blackhole) a ese segundo Nodo.

### Estructura de cada turno
1. **Tirar 2 dados**:
   - **Resultado 2–6 o 8–12**: todos los hexágonos con ese número (salvo el bloqueado por el **Bot DDoS**) producen **1 recurso** por cada Nodo adyacente y **2 recursos** por cada Clúster adyacente.
   - **Resultado 7 (¡Ataque DDoS!)**:
     1. Todo jugador con **más de 7 cartas** en la mano debe descartar la mitad (redondeando hacia abajo).
     2. El jugador activo mueve el **Bot DDoS** a otro hexágono para bloquear su producción.
     3. Roba **1 carta aleatoria** a un rival que tenga un Nodo o Clúster adyacente al nuevo hexágono bloqueado.
2. **Comercio y construcción** (en cualquier orden tras tirar dados):
   - **Comercio con la Banca / Puertos**: `4:1` por defecto, `3:1` con un puerto genérico o `2:1` con el puerto específico del recurso.
   - **Comercio entre jugadores**: propón un intercambio (`ofreces X / pides Y`); los bots evalúan la oferta según sus necesidades reales y aceptan o rechazan.
   - **Construir**: usa los botones **Enlace**, **Nodo**, **Clúster** o **Desarrollo** siempre que tengas los recursos necesarios.
3. **Terminar turno**: el control pasa al siguiente jugador en sentido horario.

---

## 4. Tabla de costes y Puntos de Victoria

| Acción | Coste | Puntos de Victoria |
| :--- | :--- | :--- |
| **Enlace de Fibra** *(Carretera)* | 1 Fibra + 1 Silicio | 0 PV |
| **Nodo** *(Poblado)* | 1 Fibra + 1 Silicio + 1 Ancho de Banda + 1 Energía | 1 PV |
| **Clúster** *(Ciudad — mejora un Nodo)* | 2 Energía + 3 Cripto/GPU | 2 PV |
| **Carta de Desarrollo** | 1 Ancho de Banda + 1 Energía + 1 Cripto/GPU | Variable |

> **Nota:** Para construir un **Nodo** (tras el despliegue inicial) debe estar conectado a un **Enlace de Fibra** propio y respetar la regla de distancia.

---

## 5. Cartas de Desarrollo (mazo oficial de 25 cartas)

| Carta | Cantidad | Efecto |
| :--- | :---: | :--- |
| **Firewall Activo** *(Caballero)* | 14 | Mueve el Bot DDoS a otro hexágono y roba 1 carta a un rival adyacente. |
| **Certificación ISO** *(PV)* | 5 | Otorga **+1 PV oculto** hasta alcanzar los 10 PV y ganar. |
| **Tendido Rápido** *(Carreteras)* | 2 | Coloca **2 Enlaces de Fibra gratis** inmediatamente. |
| **Overclocking** *(Abundancia)* | 2 | Toma **2 recursos cualesquiera** de la banca al instante. |
| **Monopolio Cloud** *(Monopolio)* | 2 | Elige 1 recurso y todos los rivales te entregan sus cartas de ese tipo. |

**Regla oficial:** no se puede jugar una carta de desarrollo en el mismo turno en que se compra (salvo una **Certificación ISO** si con ella alcanzas 10 PV para ganar), y solo se puede jugar **1 carta por turno**.

---

## 6. Bonificaciones Especiales (+2 PV cada una)

- **Backbone Más Largo**: lo obtiene el primer jugador con al menos **5 Enlaces de Fibra continuos** (los Nodos/Clústeres rivales cortan la continuidad). Pasa al rival que lo supere estrictamente.
- **Mayor SOC**: lo obtiene el primer jugador con al menos **3 cartas de Firewall Activo** jugadas. Pasa al rival que lo supere estrictamente.

---

## 7. Controles, audio y guardado

- **Botón de silencio**: activa o desactiva los efectos de sonido sintetizados con Web Audio API (dados, recolección, construcción, alerta DDoS, comercio, cartas y victoria).
- **Guardado automático**: la partida se guarda automáticamente en `localStorage` tras cada acción y puede reanudarse al recargar la página.
- **Panel lateral**: incluye el turno actual, dados, mano de recursos, botones de acción, cartas de desarrollo jugables, **Tabla de costes desplegable**, marcador de PV (con insignias de *Backbone* y *SOC*) y registro de eventos.
- **Atajos de inicio**: en la pantalla inicial puedes pulsar `Enter` o `Espacio` para comenzar una partida rápida.

---

## 8. Desarrollo local y pruebas

```bash
# Instalar dependencias
npm install

# Ejecutar en modo desarrollo
npm run dev

# Ejecutar las pruebas unitarias de reglas y geometría
npx tsx --test src/game/rules.test.ts

# Comprobar tipos
npm run lint

# Compilar para producción (genera /dist con base './')
npm run build
```

---

## 9. Despliegue en GitHub Pages

El proyecto está configurado con `base: './'` en `vite.config.ts` para que todos los recursos funcionen correctamente desde cualquier subruta (`https://<usuario>.github.io/<repositorio>/`):

1. Ejecuta `npm run build` para generar la carpeta `dist/`.
2. Publica el contenido de `dist/` en la rama `gh-pages` (o usa un workflow de GitHub Actions con `actions/deploy-pages`).
