import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const CHANNEL_ID = 'rest-timer';
let configured = false;
let channelReady = false;

async function configure(): Promise<boolean> {
  try {
    if (!configured) {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldPlaySound: true,
          shouldSetBadge: false,
          shouldShowBanner: true,
          shouldShowList: true,
        }),
      });
      if (Platform.OS === 'android') {
        try {
          await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
            name: 'Temporizador de descanso',
            // eslint-disable-next-line import/namespace -- reexportado con `export *` desde un archivo de tipos
            importance: Notifications.AndroidImportance.HIGH,
            enableVibrate: true,
            vibrationPattern: [0, 400, 200, 400],
            sound: 'default',
            showBadge: false,
          });
          channelReady = true;
        } catch (error) {
          // Algunas versiones de Expo Go fallan al crear canales: se usa el canal por defecto.
          console.warn('[notifications] canal no disponible', error);
        }
      }
      configured = true;
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch (error) {
    console.warn('[notifications]', error);
    return false;
  }
}

/** Programa el aviso de fin de descanso. Devuelve el id para poder cancelarlo. */
export async function scheduleRestEnd(seconds: number, exerciseName: string): Promise<string | null> {
  if (seconds <= 0 || Platform.OS === 'web') return null;
  const ok = await configure();
  if (!ok) return null;
  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Descanso terminado',
        body: `Siguiente serie: ${exerciseName}`,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.round(seconds),
        ...(channelReady ? { channelId: CHANNEL_ID } : {}),
      },
    });
  } catch (error) {
    console.warn('[notifications]', error);
    return null;
  }
}

export async function cancelRestNotification(id: string | null): Promise<void> {
  if (!id || Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // ya entregada o inexistente
  }
}
