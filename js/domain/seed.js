/* Hábitos de ejemplo para empezar. Todos son editables, pausables o eliminables desde la app. */
import { newHabit, dkey } from './domain.js';

const D = [1, 2, 3, 4, 5]; // lunes a viernes
const L = [1, 3, 5];

export function seedHabits() {
  const today = dkey(new Date());
  const h = (o) => newHabit({ startDate: today, ...o });
  const list = [
    // Salud
    h({ name: 'Horas de sueño', cat: 'salud', type: 'numeric', unit: 'h', goal: 7, minGoal: 6 }),
    h({ name: 'Hidratación', cat: 'salud', type: 'numeric', unit: 'vasos', goal: 8, minGoal: 5 }),
    h({ name: 'Alimentación consciente', cat: 'salud', minText: 'Una comida sin pantallas', idealText: 'Todas las comidas sin pantallas' }),
    h({ name: 'Bienestar del día', cat: 'salud', type: 'scale', desc: '1 = muy bajo, 5 = muy alto' }),
    h({ name: 'Autocuidado', cat: 'salud', minText: '5 minutos para mí', idealText: 'Un momento de autocuidado completo' }),
    // Belleza
    h({ name: 'Rutina facial de mañana', cat: 'belleza', time: '07:00', minText: 'Limpiar y protector solar', idealText: 'Rutina completa', stack: 'Después de cepillarme los dientes' }),
    h({ name: 'Rutina facial de noche', cat: 'belleza', time: '21:30', minText: 'Desmaquillar y limpiar', idealText: 'Rutina completa', stack: 'Después de cepillarme los dientes' }),
    h({ name: 'Cuidado corporal', cat: 'belleza', freq: 'days', days: L, minText: 'Hidratar el cuerpo', idealText: 'Exfoliar e hidratar' }),
    h({ name: 'Cuidado del cabello', cat: 'belleza', freq: 'weekly', timesPerWeek: 2 }),
    // Ejercicio
    h({ name: 'Entrenamiento', cat: 'ejercicio', type: 'duration', freq: 'days', days: L, goal: 45, minGoal: 15 }),
    h({ name: 'Baile', cat: 'ejercicio', type: 'duration', freq: 'weekly', timesPerWeek: 1, goal: 60, minGoal: 30 }),
    h({ name: 'Caminata', cat: 'ejercicio', type: 'duration', goal: 30, minGoal: 10 }),
    h({ name: 'Movilidad y estiramiento', cat: 'ejercicio', type: 'duration', goal: 10, minGoal: 5 }),
    // Espiritualidad
    h({ name: 'Meditación', cat: 'espiritualidad', type: 'duration', goal: 10, minGoal: 3 }),
    h({ name: 'Gratitud', cat: 'espiritualidad', type: 'text', desc: 'Una o más cosas por las que agradezco hoy' }),
    h({ name: 'Lectura espiritual', cat: 'espiritualidad', type: 'duration', goal: 15, minGoal: 5 }),
    // Rito
    h({ name: 'Paseo de la mañana', cat: 'rito', type: 'duration', time: '07:00', goal: 20, minGoal: 10, tag: 'paseo' }),
    h({ name: 'Paseo del mediodía', cat: 'rito', type: 'duration', time: '13:00', goal: 20, minGoal: 10, tag: 'paseo' }),
    h({ name: 'Paseo de la noche', cat: 'rito', type: 'duration', time: '19:00', goal: 20, minGoal: 10, tag: 'paseo' }),
    h({ name: 'Comida de Rito', cat: 'rito', type: 'numeric', unit: 'comidas', goal: 2, minGoal: 1 }),
    h({ name: 'Agua fresca para Rito', cat: 'rito' }),
    h({ name: 'Juego y estimulación', cat: 'rito', type: 'duration', goal: 15, minGoal: 5 }),
    // Desarrollo personal
    h({ name: 'Estudio', cat: 'desarrollo', type: 'duration', freq: 'days', days: D, goal: 30, minGoal: 10 }),
    h({ name: 'Lectura', cat: 'desarrollo', type: 'duration', goal: 20, minGoal: 10 }),
  ];
  list.forEach((x, i) => { x.order = i; });
  return list;
}
