import { shuffle } from './engine';
import type { Rng } from './engine';
import type { GameState, Shield } from './types';

export interface Question {
  id: string;
  topic: Shield;
  text: string;
  /** La primera es la correcta; se barajan al enseñarlas */
  options: [string, string, string];
  why: string;
}

export const QUESTIONS: Question[] = [
  { id: 'mfa1', topic: 'mfa', text: '¿Cuál de estas combinaciones es doble factor de verdad?', options: ['Una contraseña y una llave de seguridad', 'Una contraseña y una pregunta secreta sobre ti', 'Dos contraseñas distintas y muy largas'], why: 'Los factores tienen que ser de tipo distinto: algo que sabes, algo que tienes o algo que eres.' },
  { id: 'mfa2', topic: 'mfa', text: 'Recibes en el móvil una petición para aprobar un acceso que no has pedido. ¿Qué haces?', options: ['Rechazarla y cambiar la contraseña', 'Aprobarla para que deje de aparecer el aviso', 'Ignorarla, porque caduca ella sola'], why: 'Si llega el aviso, alguien ya tiene tu contraseña. Hay que rechazarlo, cambiarla y avisar.' },
  { id: 'mfa3', topic: 'mfa', text: '¿Qué método resiste mejor una página de acceso falsa?', options: ['Una llave de seguridad o passkey', 'Un código recibido por SMS', 'Un código de seis cifras de una aplicación'], why: 'La llave comprueba el dominio y no responde en una web falsa. Los códigos se pueden teclear en ella.' },
  { id: 'ddos1', topic: 'filtro', text: '¿Qué busca un ataque DDoS?', options: ['Dejar el servicio sin capacidad para responder', 'Copiar la base de datos sin que nadie lo note', 'Averiguar la contraseña de administración'], why: 'Es un ataque a la disponibilidad: agota la conexión o los servidores con peticiones.' },
  { id: 'ddos2', topic: 'filtro', text: 'El ataque llena por completo tu conexión a Internet. ¿Dónde hay que filtrar?', options: ['Antes, en el proveedor o en una red de distribución', 'En el cortafuegos de la oficina, al recibir el tráfico', 'En cada servidor, con un antivirus actualizado'], why: 'Si la línea ya está llena, filtrar al final no sirve: el tráfico legítimo tampoco llega.' },
  { id: 'ddos3', topic: 'filtro', text: '¿Qué hace un límite de peticiones (rate limiting)?', options: ['Frena a quien pide demasiado en poco tiempo', 'Reparte las visitas entre varios servidores', 'Cifra las peticiones para que no se lean'], why: 'Pone un tope por cliente. Repartir la carga ayuda, pero es otra técnica: el balanceo.' },
  { id: 'bak1', topic: 'copias', text: 'En la regla 3-2-1, ¿qué significa el 1?', options: ['Una copia en otro lugar', 'Una copia al día como mínimo', 'Una persona responsable de las copias'], why: 'Tres copias, en dos soportes y una fuera, para que un incendio o un ransomware no se las lleve todas.' },
  { id: 'bak2', topic: 'copias', text: '¿Cómo sabes que una copia de seguridad sirve?', options: ['Restaurándola de vez en cuando', 'Viendo que el programa no da errores', 'Comprobando que el archivo ocupa lo esperado'], why: 'Solo una restauración de prueba demuestra que los datos se recuperan, y cuánto se tarda.' },
  { id: 'bak3', topic: 'copias', text: '¿Por qué no basta con un disco de copias siempre conectado al servidor?', options: ['El ransomware también puede cifrarlo', 'Los discos conectados no admiten copias completas', 'La copia tarda más que en la nube'], why: 'Lo que el servidor puede escribir, el atacante también. Hace falta una copia desconectada o inmutable.' },
  { id: 'sai1', topic: 'sai', text: '¿Para qué sirve sobre todo un SAI?', options: ['Dar tiempo a arrancar el generador o apagar en orden', 'Mantener el edificio con luz durante varios días', 'Reducir el consumo eléctrico de los servidores'], why: 'Las baterías duran minutos. Cubren el hueco hasta el generador o permiten un apagado ordenado.' },
  { id: 'sai2', topic: 'sai', text: 'Un servidor tiene dos fuentes de alimentación. ¿Cómo se conectan?', options: ['Cada una a un circuito distinto', 'Las dos a la misma regleta', 'Una conectada y la otra guardada de repuesto'], why: 'Si comparten circuito, un solo fallo apaga las dos y la redundancia no sirve.' },
  { id: 'sai3', topic: 'sai', text: 'Un centro de datos tiene un PUE de 2. ¿Qué indica?', options: ['Gasta en total el doble que sus equipos', 'Tiene dos líneas eléctricas independientes', 'Aguanta dos horas sin suministro'], why: 'El PUE divide la energía total entre la de los equipos. Con 2, la mitad se va en refrigeración y pérdidas.' },
  { id: 'par1', topic: 'parches', text: 'Hay cien actualizaciones pendientes. ¿Cuál va primero?', options: ['La que corrige un fallo que ya se está atacando', 'La más antigua de la lista, por orden de llegada', 'La del programa que usa más gente'], why: 'Lo urgente es lo que ya se explota, sobre todo si el equipo está expuesto a Internet. CISA publica una lista (KEV).' },
  { id: 'par2', topic: 'parches', text: 'Sale un fallo grave y todavía no hay parche. ¿Qué se puede hacer?', options: ['Aislar el equipo o desactivar la función afectada', 'Esperar, porque sin parche no hay defensa', 'Borrar los registros para no dar pistas'], why: 'Son medidas temporales de mitigación. Reducen el riesgo hasta que llegue la corrección.' },
  { id: 'par3', topic: 'parches', text: '¿Por qué se prueba un parche antes de instalarlo en todos los equipos?', options: ['Puede romper algo que hoy funciona', 'La ley obliga a esperar un mes', 'Así el fabricante cobra la licencia después'], why: 'Primero un grupo pequeño y con marcha atrás preparada. Probar no es excusa para retrasar los urgentes.' },
  { id: 'ani1', topic: 'anillo', text: '¿Qué gana una red con forma de anillo?', options: ['Si se corta un tramo, queda otro camino', 'Los datos viajan al doble de velocidad', 'Se gasta menos cable que en línea'], why: 'Entre dos puntos hay siempre dos caminos. Cerrar el anillo cuesta un tramo más, y es el que salva el corte.' },
  { id: 'ani2', topic: 'anillo', text: 'Contratas dos líneas para tener redundancia. ¿Qué conviene comprobar?', options: ['Que no vayan por la misma zanja', 'Que las dos sean del mismo operador', 'Que tengan exactamente la misma velocidad'], why: 'Dos líneas por el mismo conducto caen juntas con una sola excavadora.' },
  { id: 'ani3', topic: 'anillo', text: '¿Qué es un punto único de fallo?', options: ['Una pieza que, si cae, para todo el servicio', 'El primer equipo que se estropea cada año', 'Un error que solo aparece una vez'], why: 'Se busca preguntando qué pasa si falta cada pieza. Se elimina duplicándola o dando otro camino.' },
];

/** Pregunta aún no hecha sobre un tema, con las opciones barajadas */
export function pickQuestion(s: GameState, topic: Shield, rng: Rng = Math.random): (Question & { shown: string[] }) | null {
  const q = shuffle(QUESTIONS.filter((x) => x.topic === topic && !s.asked.includes(x.id)), rng)[0];
  return q ? { ...q, shown: shuffle(q.options, rng) } : null;
}
