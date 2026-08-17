import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Modal } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { styles } from './styles';

export default function OptionsScreen({ navigation, onLogout }) {
  const [logoutModal, setLogoutModal] = useState(false);

  const openLogout = () => setLogoutModal(true);
  const closeLogout = () => setLogoutModal(false);

  const baseCleanup = async () => {
    try {
      // 🧹 καθάρισε τοπικά flags/ειδοποιήσεις κλπ
      await AsyncStorage.removeItem('shownReadyOrders');
    } catch (e) {
      console.warn('Failed to clear local cache on logout', e);
    }
  };

  const doSoftLogout = async () => {
    await baseCleanup();
    closeLogout();
    // δεν σβήνουμε credentials -> πιθανό auto-restore σε επόμενη εκκίνηση
    onLogout && onLogout('soft');
  };

  const doFullLogout = async () => {
    await baseCleanup();
    closeLogout();
    // σβήνουμε credentials -> ΔΕΝ γίνεται auto-login στην επόμενη εκκίνηση
    onLogout && onLogout('full');
  };

  return (
    <View style={styles.screenContainer}>
      {/* Κεντρικό μενού */}
      <TouchableOpacity
        style={styles.optionButton}
        onPress={() => navigation.navigate('General')}
      >
        <Text style={styles.optionText}>General</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.optionButton}
        onPress={() => navigation.navigate('Language')}
      >
        <Text style={styles.optionText}>Language</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.optionButton}
        onPress={() => navigation.navigate('Subscription')}
      >
        <Text style={styles.optionText}>Subscription</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.optionButton}
        onPress={() => navigation.navigate('Contact')}
      >
        <Text style={styles.optionText}>Contact Us</Text>
      </TouchableOpacity>

      {/* Logout κάτω-κάτω */}
      <View style={{ marginTop: 'auto' }}>
        <TouchableOpacity
          style={[styles.optionButton, { backgroundColor: 'red' }]}
          onPress={openLogout}
        >
          <Text style={[styles.optionText, { color: 'white' }]}>Logout</Text>
        </TouchableOpacity>
      </View>

      {/* Modal επιλογών Logout */}
      <Modal visible={logoutModal} transparent animationType="fade">
        <View style={styles.modalConfirmOverlay}>
          <View style={styles.modalConfirmBox}>
            <Text style={styles.modalConfirmText}>
              Επιλέξτε τρόπο αποσύνδεσης
            </Text>

            <TouchableOpacity
              style={[styles.modalConfirmBtn, { backgroundColor: '#607D8B' }]}
              onPress={doSoftLogout}
            >
              <Text style={styles.modalConfirmBtnTxt}>
                Απλή αποσύνδεση (κρατά στοιχεία)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modalConfirmBtn, { backgroundColor: '#d32f2f' }]}
              onPress={doFullLogout}
            >
              <Text style={styles.modalConfirmBtnTxt}>
                Πλήρης αποσύνδεση (διαγραφή στοιχείων)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modalConfirmBtn, { backgroundColor: 'gray' }]}
              onPress={closeLogout}
            >
              <Text style={styles.modalConfirmBtnTxt}>Άκυρο</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
