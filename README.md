<p align="center"><img src="public/logo.png" alt="Un Fantasma en el Sistema" width="110"></p>

# GhostMalla

Juego de estrategia sobre redes y ciberseguridad: cada empresa despliega su red en una ciudad de 24 distritos, consigue clientes y se protege de los incidentes que van a llegar. De 2 a 4 participantes en la misma pantalla; cualquiera puede ser la CPU.

**[Jugar en el navegador](https://unfantasmaenelsistema.github.io/GhostMalla/)** · sin instalar nada y sin registro

![Partida con tres empresas](docs/screenshots/juego.png)

| Un incidente | Pregunta de repaso | Móvil |
| --- | --- | --- |
| ![Ransomware: quién lo frena y quién no](docs/screenshots/incidente.png) | ![Pregunta sobre copias de seguridad](docs/screenshots/pregunta.png) | ![Partida en un móvil](docs/screenshots/movil.png) |

## Cómo se juega

En cada turno:

1. **Tira dos dados y elige un número.** Los distritos con ese número dan recursos a todas las empresas que tengan nodos en ellos.
2. **Construye, protege, firma o comercia.** Enlaces, nodos, CPD, medidas de seguridad, contratos y tratos con la banca o con las demás empresas.

**Los dobles son incidentes:** phishing, DDoS, ransomware, corte de fibra, apagón o vulnerabilidad crítica. Golpean a todas las empresas que no tengan la protección adecuada. El corte de fibra solo se evita con una red en **anillo**.

Dan puntos los nodos, los CPD, el anillo, las medidas de seguridad y los contratos. Cada contrato exige una protección concreta: el hospital pide copias; el banco, doble factor.

Cuando alguien llega a la meta (9, 13 o 17 puntos) se completa la ronda. Hay un máximo de 20 rondas.

**Consejo** propone una jugada y **Deshacer** revierte las construcciones. La partida se guarda sola en el navegador.

## Qué se aprende

- **Prevención:** qué medida frena cada incidente y cuánto cuesta no tenerla.
- **Redundancia:** por qué una red necesita dos caminos.
- **Probabilidad:** el mapa indica con qué frecuencia salen los números de cada cruce.
- **Repaso:** 18 preguntas con explicación. Acertar da un recurso.
- **Negociación:** los recursos de todos están a la vista.

## Límites

- Es una simplificación: ninguna medida protege del todo en la vida real.
- Se juega en un solo dispositivo; no hay partidas en red.

## Desarrollo

Hace falta [Bun](https://bun.sh/).

```bash
bun install
bun run dev      # http://localhost:3000
bun run lint     # tipos
bun run test     # reglas, CPU y partidas completas
bun run build
```

React, TypeScript, Vite y Tailwind. Sin servidor propio.

## Licencia

[MIT](LICENSE).

Proyecto educativo independiente de [Un Fantasma en el Sistema](https://www.unfantasmaenelsistema.com/), sin relación con los fabricantes de otros juegos de mesa.
