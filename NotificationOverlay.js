// NotificationOverlay.js
import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TouchableOpacity, Modal } from 'react-native';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio'; // 🔁 νέο API
import { useStore } from './StoreContext';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function NotificationOverlay() {
  const { role, user, storeId, baseUrl } = useStore();
  const [readyNotif, setReadyNotif] = useState(null);
  const shownIdsRef = useRef(new Set());
  const pollingRef = useRef(null);

  // ⏯️ κρατάμε έναν player για reuse
  const playerRef = useRef(null);

  // iOS: παίζει σε silent mode
  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);

  // cleanup player στο unmount
  useEffect(() => {
    return () => {
      try {
        playerRef.current?.release?.();
      } catch {}
    };
  }, []);

  const authHeader = user?.idToken
    ? { Authorization: `Bearer ${user.idToken}` }
    : {};

  // 👉 Αντικατάσταση του παλιού playSound με expo-audio
  const ensurePlayerAsync = async () => {
    if (!playerRef.current) {
      // βάλε το σωστό path του asset σου
      playerRef.current = createAudioPlayer(require('./assets/notify.mp3'));
    }
    return playerRef.current;
  };

  const playSound = async () => {
    try {
      const player = await ensurePlayerAsync();
      // σε περίπτωση που «έπαιζε», σταμάτα & γύρνα στην αρχή
      await player.stop?.();
      await player.seekTo?.(0);
      await player.play();
    } catch (e) {
      console.warn('sound error', e);
    }
  };

  const checkReadyOrders = async () => {
    if (!storeId || !user?.localId || role !== 'waiter') return;

    try {
      const oRes = await fetch(`${baseUrl}/stores/${storeId}/orders`, {
        headers: authHeader,
      });
      const oData = await oRes.json();

      const orders = oData.documents
        ? oData.documents.map((d) => {
            const f = d.fields || {};
            return {
              id: d.name.split('/').pop(),
              kitchenStatus: f.kitchenStatus?.stringValue,
              waiterId: f.waiterId?.stringValue,
              tableName: f.tableName?.stringValue,
            };
          })
        : [];

      // Διάβασε ποια IDs έχουν ήδη εμφανιστεί από storage
      const seenRaw = await AsyncStorage.getItem('shownReadyOrders');
      const seenIds = seenRaw ? JSON.parse(seenRaw) : [];

      const myReady = orders.filter(
        (o) =>
          o.waiterId === user.localId &&
          o.kitchenStatus === 'ready' &&
          !seenIds.includes(o.id)
      );

      if (myReady.length > 0) {
        const newIds = [...seenIds, ...myReady.map((o) => o.id)];
        await AsyncStorage.setItem('shownReadyOrders', JSON.stringify(newIds));

        myReady.forEach((o) => shownIdsRef.current.add(o.id));
        setReadyNotif(myReady[0].tableName || 'Κάποιο τραπέζι');

        // 🔔 παίξε ήχο
        playSound();
      }
    } catch (e) {
      console.warn('notif error', e);
    }
  };

  useEffect(() => {
    // καθάρισε παλιά shown IDs όταν αλλάζει user/store
    shownIdsRef.current.clear();

    // καθάρισε παλιό interval
    if (pollingRef.current) clearInterval(pollingRef.current);

    // Αν δεν έχουμε user ή δεν είναι waiter, δεν κάνουμε polling
    if (!storeId || !user?.localId || role !== 'waiter') return;

    // πιο αραιό polling (15")
    pollingRef.current = setInterval(checkReadyOrders, 15000);

    // και ένα πρώτο check άμεσα
    checkReadyOrders();

    return () => clearInterval(pollingRef.current);
  }, [storeId, user?.localId, role]);

  // Auto close μετά από 5"
  useEffect(() => {
    if (readyNotif) {
      const t = setTimeout(() => setReadyNotif(null), 5000);
      return () => clearTimeout(t);
    }
  }, [readyNotif]);

  return (
    <Modal visible={!!readyNotif} transparent animationType="slide">
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.3)',
          justifyContent: 'center',
          alignItems: 'center',
        }}>
        <View
          style={{
            backgroundColor: '#fff',
            padding: 24,
            borderRadius: 16,
            alignItems: 'center',
            maxWidth: 300,
          }}>
          <MaterialCommunityIcons name="bell-ring" size={48} color="#E91E63" />
          <Text
            style={{
              fontSize: 18,
              fontWeight: 'bold',
              marginTop: 10,
              textAlign: 'center',
            }}>
            {readyNotif} — παραγγελία έτοιμη!
          </Text>
          <TouchableOpacity
            onPress={() => setReadyNotif(null)}
            style={{
              marginTop: 20,
              backgroundColor: '#4CAF50',
              padding: 12,
              borderRadius: 8,
              minWidth: 100,
              alignItems: 'center',
            }}>
            <Text style={{ color: 'white', fontWeight: 'bold' }}>OK</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
