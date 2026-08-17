import AsyncStorage from '@react-native-async-storage/async-storage';

const AUTH_KEY = 'wendi_auth_data';

export async function saveAuth(data) {
  try {
    await AsyncStorage.setItem(AUTH_KEY, JSON.stringify(data));
  } catch (e) {
    console.warn('Failed to save auth', e);
  }
}

export async function loadAuth() {
  try {
    const json = await AsyncStorage.getItem(AUTH_KEY);
    return json ? JSON.parse(json) : null;
  } catch (e) {
    console.warn('Failed to load auth', e);
    return null;
  }
}

// ✅ ΝΕΟ: καθαρισμός όλων των αποθηκευμένων credentials
export async function clearAuth() {
  try {
    await AsyncStorage.removeItem(AUTH_KEY);
    console.log('Auth data cleared');
  } catch (e) {
    console.warn('Failed to clear auth data', e);
  }
}
