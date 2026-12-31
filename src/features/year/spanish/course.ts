// The Spanish course: twelve topics on the path, nothing locked. Phrases are for actually
// talking to someone, easiest first. Keys are stored with the user's progress, so never rename one.

import type { LucideIcon } from 'lucide-react'
import { BookOpen, Briefcase, CalendarHeart, Coffee, Footprints, Hand, Laptop, Leaf, LifeBuoy, Lightbulb, MessagesSquare, Speech } from 'lucide-react'
import type { Phrase } from '@/types/year'

const p = (key: string, es: string, en: string): Phrase => ({ key, es, en })

export interface Unit {
  key: string
  title: string
  icon: LucideIcon
  phrases: Phrase[]
}

export const UNITS: Unit[] = [
  {
    key: 'hello', title: 'First hello', icon: Hand,
    phrases: [
      p('hola-que-tal', 'Hola, ¿qué tal?', 'Hi, how’s it going?'),
      p('como-te-llamas', '¿Cómo te llamas?', 'What’s your name?'),
      p('me-llamo', 'Me llamo…', 'My name is…'),
      p('mucho-gusto', 'Mucho gusto.', 'Nice to meet you.'),
      p('de-donde-eres', '¿De dónde eres?', 'Where are you from?'),
      p('soy-de-la-india', 'Soy de la India.', 'I’m from India.'),
      p('y-tu', '¿Y tú?', 'And you?'),
    ],
  },
  {
    key: 'lost', title: 'When you’re lost', icon: LifeBuoy,
    phrases: [
      p('estoy-aprendiendo', 'Estoy aprendiendo español.', 'I’m learning Spanish.'),
      p('hablo-un-poco', 'Hablo un poco de español.', 'I speak a little Spanish.'),
      p('mas-despacio', '¿Puedes hablar más despacio?', 'Can you speak more slowly?'),
      p('no-entiendo', 'No entiendo.', 'I don’t understand.'),
      p('como-se-dice', '¿Cómo se dice esto en español?', 'How do you say this in Spanish?'),
      p('otra-vez', '¿Otra vez, por favor?', 'Again, please?'),
    ],
  },
  {
    key: 'days', title: 'Your days', icon: Briefcase,
    phrases: [
      p('a-que-te-dedicas', '¿A qué te dedicas?', 'What do you do for work?'),
      p('trabajo-en', 'Trabajo en tecnología.', 'I work in tech.'),
      p('tiempo-libre', '¿Qué haces en tu tiempo libre?', 'What do you do in your free time?'),
      p('trabajo-desde-casa', 'Hoy trabajo desde casa.', 'I’m working from home today.'),
      p('que-tal-el-trabajo', '¿Qué tal el trabajo?', 'How’s work?'),
    ],
  },
  {
    key: 'running', title: 'Running', icon: Footprints,
    phrases: [
      p('me-gusta-correr', 'Me gusta correr.', 'I like running.'),
      p('corro-mananas', 'Corro por las mañanas.', 'I run in the mornings.'),
      p('hoy-corri', 'Hoy corrí cinco kilómetros.', 'Today I ran five kilometres.'),
      p('proxima-carrera', 'Mi próxima carrera es en febrero.', 'My next race is in February.'),
      p('me-duelen-las-piernas', 'Me duelen las piernas.', 'My legs hurt.'),
      p('vale-la-pena', 'Vale la pena.', 'It’s worth it.'),
      p('poco-a-poco', 'Poco a poco.', 'Little by little.'),
      p('quieres-correr', '¿Quieres correr conmigo?', 'Do you want to run with me?'),
    ],
  },
  {
    key: 'table', title: 'At the table', icon: Coffee,
    phrases: [
      p('no-como-carne', 'No como carne ni pescado.', 'I don’t eat meat or fish.'),
      p('sin-carne', '¿Tiene algo sin carne?', 'Do you have anything without meat?'),
      p('para-mi', 'Para mí, un café con leche.', 'For me, a coffee with milk.'),
      p('la-cuenta', 'La cuenta, por favor.', 'The bill, please.'),
      p('esta-rico', '¡Está muy rico!', 'It’s delicious!'),
      p('que-recomiendas', '¿Qué me recomiendas?', 'What do you recommend?'),
    ],
  },
  {
    key: 'catch-up', title: 'Catching up', icon: MessagesSquare,
    phrases: [
      p('que-tal-finde', '¿Qué tal el fin de semana?', 'How was the weekend?'),
      p('que-hiciste', '¿Qué hiciste ayer?', 'What did you do yesterday?'),
      p('cuentame-mas', 'Cuéntame más.', 'Tell me more.'),
      p('de-verdad', '¿De verdad?', 'Really?'),
      p('que-interesante', '¡Qué interesante!', 'How interesting!'),
      p('y-luego', '¿Y luego qué pasó?', 'And then what happened?'),
      p('por-que', '¿Por qué te gusta?', 'Why do you like it?'),
      p('desde-cuando', '¿Desde cuándo?', 'Since when?'),
    ],
  },
  {
    key: 'opinions', title: 'Yes, no, maybe', icon: Speech,
    phrases: [
      p('estoy-de-acuerdo', 'Estoy de acuerdo.', 'I agree.'),
      p('creo-que-si', 'Creo que sí, pero puede que no.', 'I think so, but maybe not.'),
      p('depende', 'Depende.', 'It depends.'),
      p('no-pasa-nada', 'No pasa nada.', 'It’s no problem.'),
      p('lo-siento', 'Lo siento, me equivoqué.', 'Sorry, I made a mistake.'),
    ],
  },
  {
    key: 'feelings', title: 'How you feel', icon: Leaf,
    phrases: [
      p('un-poco-de-verguenza', 'Tengo un poco de vergüenza.', 'I feel a bit shy.'),
      p('necesito-un-momento', 'Necesito un momento.', 'I need a moment.'),
      p('respira', 'Respira hondo.', 'Take a deep breath.'),
      p('hace-buen-tiempo', 'Hoy hace buen tiempo.', 'The weather’s nice today.'),
      p('tengo-que-irme', 'Tengo que irme.', 'I have to go.'),
      p('me-alegro', 'Me alegro de verte.', 'I’m glad to see you.'),
      p('hasta-luego', '¡Hasta luego!', 'See you later!'),
    ],
  },
  {
    key: 'plans', title: 'Making plans', icon: CalendarHeart,
    phrases: [
      p('te-apetece-un-cafe', '¿Te apetece tomar un café?', 'Do you fancy a coffee?'),
      p('quedamos-el-sabado', '¿Quedamos el sábado?', 'Shall we meet on Saturday?'),
      p('este-finde-no-puedo', 'Este finde no puedo, pero el próximo sí.', 'I can’t this weekend, but I can the next.'),
      p('te-aviso', 'Te aviso cuando salga.', 'I’ll let you know when I leave.'),
      p('llego-en-diez', 'Llego en diez minutos.', 'I’ll be there in ten minutes.'),
      p('ganas-de-verte', 'Tenía muchas ganas de verte.', 'I was really looking forward to seeing you.'),
    ],
  },
  {
    key: 'story', title: 'Tell a story', icon: BookOpen,
    phrases: [
      p('algo-curioso', 'El otro día me pasó algo curioso.', 'Something odd happened to me the other day.'),
      p('no-me-lo-creia', 'Al principio no me lo creía.', 'At first I couldn’t believe it.'),
      p('a-punto-de-salir', 'Estaba a punto de salir cuando empezó a llover.', 'I was about to leave when it started to rain.'),
      p('ya-nos-conociamos', 'Resulta que ya nos conocíamos.', 'It turns out we already knew each other.'),
      p('nada-igual', 'Nunca había visto nada igual.', 'I’d never seen anything like it.'),
      p('todo-salio-bien', 'Al final todo salió bien.', 'In the end it all went well.'),
    ],
  },
  {
    key: 'work', title: 'Talking work', icon: Laptop,
    phrases: [
      p('proyecto-nuevo', 'Estoy trabajando en un proyecto nuevo.', 'I’m working on a new project.'),
      p('resolver-problemas', 'Lo que más me gusta es resolver problemas.', 'What I like most is solving problems.'),
      p('una-idea', 'Se me ha ocurrido una idea.', 'I’ve had an idea.'),
      p('echar-una-mano', '¿Me puedes echar una mano?', 'Can you give me a hand?'),
      p('toda-la-manana', 'Llevo toda la mañana con esto.', 'I’ve been on this all morning.'),
      p('para-manana', 'Vamos a dejarlo para mañana.', 'Let’s leave it for tomorrow.'),
    ],
  },
  {
    key: 'say-more', title: 'Say what you think', icon: Lightbulb,
    phrases: [
      p('no-tan-dificil', 'No creo que sea tan difícil.', 'I don’t think it’s that hard.'),
      p('no-lo-veo-asi', 'Entiendo lo que dices, pero no lo veo así.', 'I get what you’re saying, but I don’t see it that way.'),
      p('tienes-razon', 'Tienes razón, no lo había pensado.', 'You’re right, I hadn’t thought of that.'),
      p('ojala-mas-tiempo', 'Ojalá tuviera más tiempo.', 'I wish I had more time.'),
      p('si-pudiera', 'Si pudiera, viviría cerca del mar.', 'If I could, I’d live near the sea.'),
      p('me-da-igual', 'Me da igual, lo que tú prefieras.', 'I don’t mind, whatever you prefer.'),
    ],
  },
]

export const SPANISH_DECK: Phrase[] = UNITS.flatMap((u) => u.phrases)

/** Other answers that are just as right. Accents, case and punctuation are handled when judging. */
export const ALSO_RIGHT: Record<string, string[]> = {
  'mucho-gusto': ['encantado', 'encantada'],
  'soy-de-la-india': ['soy de india'],
  'mas-despacio': ['puede hablar más despacio', 'puedes hablar más lento'],
  'otra-vez': ['por favor otra vez'],
  'a-que-te-dedicas': ['en qué trabajas'],
  'trabajo-desde-casa': ['trabajo desde casa hoy', 'hoy estoy trabajando desde casa'],
  'hoy-corri': ['corrí cinco kilómetros hoy', 'hoy he corrido cinco kilómetros'],
  'corro-mananas': ['por las mañanas corro', 'corro por la mañana'],
  'para-mi': ['un café con leche para mí'],
  'la-cuenta': ['por favor la cuenta'],
  'hace-buen-tiempo': ['hace buen tiempo hoy'],
  'tengo-que-irme': ['me tengo que ir'],
  'quedamos-el-sabado': ['nos vemos el sábado'],
  'te-apetece-un-cafe': ['te apetece un café'],
  'llego-en-diez': ['en diez minutos llego'],
  'algo-curioso': ['me pasó algo curioso el otro día'],
  'todo-salio-bien': ['al final salió todo bien', 'todo salió bien al final'],
  'echar-una-mano': ['puedes echarme una mano'],
}

/** Someone says the phrase; one reply fits. The wrong ones fail on sense, tense or a false friend. */
export const REPLIES: Record<string, { right: string; wrong: [string, string]; en: string }> = {
  'como-te-llamas': { right: 'Me llamo Ana.', wrong: ['Son las tres.', 'Soy de Madrid.'], en: 'My name is Ana.' },
  'de-donde-eres': { right: 'Soy de la India.', wrong: ['Tengo hambre.', 'A las ocho.'], en: 'I’m from India.' },
  'a-que-te-dedicas': { right: 'Trabajo en tecnología.', wrong: ['Estoy en casa.', 'Muy bien, gracias.'], en: 'I work in tech.' },
  'tiempo-libre': { right: 'Me gusta correr.', wrong: ['Vivo muy cerca.', 'Tengo dos hermanos.'], en: 'I like running.' },
  'que-hiciste': { right: 'Corrí cinco kilómetros.', wrong: ['Mañana voy a correr.', 'Me gusta correr.'], en: 'I ran five kilometres.' },
  'quieres-correr': { right: 'Vale, ¿a qué hora?', wrong: ['Vale diez euros.', 'Corrió muy rápido.'], en: 'OK, what time?' },
  'que-recomiendas': { right: 'El gazpacho está muy rico.', wrong: ['La cuenta, por favor.', 'Ya he comido, gracias.'], en: 'The gazpacho is delicious.' },
  'que-tal-finde': { right: 'Muy tranquilo, ¿y el tuyo?', wrong: ['El sábado que viene.', 'Es a fin de mes.'], en: 'Very quiet, and yours?' },
  'quedamos-el-sabado': { right: 'El sábado no puedo, ¿y el domingo?', wrong: ['Nos quedamos sin café.', 'El sábado llovió.'], en: 'I can’t on Saturday, how about Sunday?' },
  'te-apetece-un-cafe': { right: 'Sí, me apetece mucho.', wrong: ['Sí, soy de Colombia.', 'No, todavía no ha llegado.'], en: 'Yes, I’d love one.' },
  'echar-una-mano': { right: 'Claro, ¿qué necesitas?', wrong: ['Tengo las manos frías.', 'Se me ha olvidado.'], en: 'Of course, what do you need?' },
}
