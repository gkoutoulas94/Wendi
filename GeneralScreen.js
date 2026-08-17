// GeneralScreen.js
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  ScrollView,          
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator, 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStore } from './StoreContext';
import { baseUrl } from './api';
import { styles } from './styles';


export default function GeneralScreen() {
  const { storeId, role, user, storeName, ownerUid } = useStore();
  const [joinCode, setJoinCode] = useState('');
  const [expiresAt, setExpiresAt] = useState(null);
  const [duration, setDuration] = useState(1);
  const [confirmVisible, setConfirmVisible] = useState(false);

  // ⬇️ ΝΕΑ: φόρτωση/αποθήκευση limits
  const [loading, setLoading] = useState(true);
  const [maxWaiters, setMaxWaiters] = useState(0);
  const [maxKitchens, setMaxKitchens] = useState(0);

  const authHeader = user?.idToken ? { Authorization: `Bearer ${user.idToken}` } : {};

  useFocusEffect(
    React.useCallback(() => {
      if (!storeId) {
        setJoinCode('');
        setExpiresAt(null);
        setLoading(false);
        return;
      }
      loadStoreInfo();
    }, [storeId, role, user])
  );

  const loadStoreInfo = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${baseUrl}/stores/${storeId}`, { headers: authHeader });
      const data = await res.json();
      const f = data?.fields || {};

      if (role === 'owner') {
        setJoinCode(f.joinCode?.stringValue || '');
        setExpiresAt(f.joinCodeExpiresAt?.timestampValue || null);
      }

      // ⬇️ limits
      const w = Number(f.maxWaiters?.integerValue ?? f.maxWaiters?.doubleValue ?? 0);
      const k = Number(f.maxKitchens?.integerValue ?? f.maxKitchens?.doubleValue ?? 0);
      setMaxWaiters(isNaN(w) ? 0 : w);
      setMaxKitchens(isNaN(k) ? 0 : k);
    } catch (e) {
      console.warn('loadStoreInfo error', e);
    } finally {
      setLoading(false);
    }
  };

  const patchStore = async (fields) => {
    const qs = Object.keys(fields).map(k => `updateMask.fieldPaths=${k}`).join('&');
    try {
      await fetch(`${baseUrl}/stores/${storeId}?${qs}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify({ fields }),
      });
    } catch (e) {
      console.warn('patchStore error', e);
    }
  };

  // ⬇️ Auto-save handlers
  const onChangeWaiters = async (val) => {
    const n = Math.max(0, parseInt(val || '0', 10));
    setMaxWaiters(n);
    if (storeId && user?.idToken) {
      await patchStore({ maxWaiters: { integerValue: String(n) } });
    }
  };

  const onChangeKitchens = async (val) => {
    const n = Math.max(0, parseInt(val || '0', 10));
    setMaxKitchens(n);
    if (storeId && user?.idToken) {
      await patchStore({ maxKitchens: { integerValue: String(n) } });
    }
  };

  const generateNewCode = async () => {
    const newCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    const expiryDate = new Date(Date.now() + duration * 24 * 60 * 60 * 1000).toISOString();

    await fetch(
      `${baseUrl}/stores/${storeId}?updateMask.fieldPaths=joinCode&updateMask.fieldPaths=joinCodeExpiresAt`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify({
          fields: {
            joinCode: { stringValue: newCode },
            joinCodeExpiresAt: { timestampValue: expiryDate },
          },
        }),
      }
    );

    setJoinCode(newCode);
    setExpiresAt(expiryDate);
    alert('Νέος κωδικός δημιουργήθηκε!');
  };

  const doLogoutAllWaiters = async () => {
    try {
      const res = await fetch(`${baseUrl}/stores/${storeId}/members`, { headers: authHeader });
      const data = await res.json();
      const docs = data?.documents || [];

      const waiters = docs
        .map((d) => {
          const id = d.name.split('/').pop();
          const r = d.fields?.role?.stringValue;
          return { uid: id, role: r };
        })
        .filter((m) => m.role === 'waiter');

      await Promise.all(
        waiters.map(async (w) => {
          await fetch(
            `${baseUrl}/users/${encodeURIComponent(w.uid)}?updateMask.fieldPaths=currentStoreId&updateMask.fieldPaths=role`,
            {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json', ...authHeader },
              body: JSON.stringify({
                fields: {
                  currentStoreId: { stringValue: '' },
                  role: { stringValue: '' },
                },
              }),
            }
          );

          await fetch(`${baseUrl}/stores/${storeId}/members/${encodeURIComponent(w.uid)}`, {
            method: 'DELETE',
            headers: authHeader,
          }).catch(() => {});
        })
      );

      alert('Όλοι οι σερβιτόροι αποσυνδέθηκαν. Θα χρειαστεί να ξανακάνουν login.');
      setConfirmVisible(false);
    } catch (e) {
      console.warn('doLogoutAllWaiters error', e);
      alert('Σφάλμα στο Logout All Waiters');
      setConfirmVisible(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.screenContainer}>
        <ActivityIndicator />
      </View>
    );
  }



  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#f9f9f9' }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0} // προσαρμόσ’ το αν έχεις header
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, paddingBottom: 40, flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* ΣΗΜΑΝΤΙΚΟ: το εσωτερικό container ΔΕΝ πρέπει να έχει flex:1 */}
          <View style={[styles.screenContainer, { flex: undefined }]}>
            {/* Πληροφορίες */}
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>
                Ρόλος: <Text style={styles.infoBold}>{role || '—'}</Text>
              </Text>
              <Text style={styles.infoText}>
                Κατάστημα: <Text style={styles.infoBold}>{storeName || storeId || '—'}</Text>
              </Text>
              {!!ownerUid && (
                <Text style={styles.infoText}>
                  ID Καταστήματος: <Text style={styles.infoBold}>{ownerUid}</Text>
                </Text>
              )}
            </View>

            {role === 'owner' && (
              <>
                {/* 🔢 Γενικές Ρυθμίσεις (Auto-save) */}
                <Text style={styles.title}>General</Text>

                <Text style={styles.label}>Αριθμός σερβιτόρων</Text>
                <TextInput
                  keyboardType="number-pad"
                  value={String(maxWaiters)}
                  onChangeText={onChangeWaiters}
                  style={[styles.obInput, { marginBottom: 12 }]}
                />

                <Text style={styles.label}>Αριθμός κουζινών</Text>
                <TextInput
                  keyboardType="number-pad"
                  value={String(maxKitchens)}
                  onChangeText={onChangeKitchens}
                  style={[styles.obInput, { marginBottom: 20 }]}
                />

                {/* Invite Section */}
                <Text style={styles.title}>Invite Waiters</Text>

                {joinCode ? (
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.codeLabel}>
                        Τρέχων κωδικός: <Text style={styles.infoBold}>{joinCode}</Text>
                      </Text>
                      <Text style={styles.codeExpiry}>
                        Λήγει: {expiresAt ? new Date(expiresAt).toLocaleString() : '—'}
                      </Text>
                    </View>
                    <TouchableOpacity onPress={loadStoreInfo}>
                      <MaterialCommunityIcons name="refresh" size={28} color="#333" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <Text style={styles.noCodeText}>Δεν έχει δημιουργηθεί ακόμα κωδικός.</Text>
                )}

                <Text style={styles.label}>Διάρκεια ισχύος:</Text>
                <View style={styles.durationRow}>
                  {[1, 7, 30].map((d) => (
                    <TouchableOpacity
                      key={d}
                      onPress={() => setDuration(d)}
                      style={[
                        styles.durationBtn,
                        { backgroundColor: duration === d ? '#e91e63' : '#eee' },
                      ]}
                    >
                      <Text style={{ color: duration === d ? 'white' : 'black' }}>
                        {d} μέρα{d > 1 ? 'ς' : ''}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TouchableOpacity
                  style={[styles.confirmButton, { backgroundColor: '#4CAF50', marginBottom: 18 }]}
                  onPress={generateNewCode}
                >
                  <Text style={styles.confirmBtnText}>Generate New Code</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.confirmButton, { backgroundColor: '#d32f2f', marginBottom: 60 }]}
                  onPress={() => setConfirmVisible(true)}
                >
                  <Text style={styles.confirmBtnText}>Logout All Waiters</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal έξω από το scroll, για να φαίνεται πάνω απ’ όλα */}
      <Modal visible={confirmVisible} transparent animationType="fade">
        <View style={styles.modalConfirmOverlay}>
          <View style={styles.modalConfirmBox}>
            <Text style={styles.modalConfirmText}>
              Είστε σίγουροι ότι θέλετε να αποσυνδέσετε όλους τους σερβιτόρους;
            </Text>
            <TouchableOpacity
              style={[styles.modalConfirmBtn, { backgroundColor: '#d32f2f' }]}
              onPress={doLogoutAllWaiters}
            >
              <Text style={styles.modalConfirmBtnTxt}>Ναι, αποσύνδεση</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalConfirmBtn, { backgroundColor: 'gray' }]}
              onPress={() => setConfirmVisible(false)}
            >
              <Text style={styles.modalConfirmBtnTxt}>Άκυρο</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
