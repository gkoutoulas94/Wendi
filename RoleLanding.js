// RoleLanding.js
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';

export default function RoleLanding({ onOwner, onWaiter, onKitchen }) {
  const [loading, setLoading] = useState(null); // 'owner' | 'waiter' | 'kitchen' | null

  const handlePress = async (who, fn) => {
    if (loading) return;       // guard: μην επιτρέπεις διπλό πάτημα
    setLoading(who);
    try {
      await fn();              // τρέξε το αντίστοιχο flow (owner/waiter/kitchen)
    } finally {
      setLoading(null);
    }
  };

  const Btn = ({ label, type, onPress, color = '#6200ee' }) => (
    <TouchableOpacity
      style={{
        backgroundColor: color,
        paddingVertical: 16,
        borderRadius: 12,
        marginBottom: 12,
        alignItems: 'center',
        opacity: loading && loading !== type ? 0.5 : 1,
      }}
      disabled={!!loading}
      onPress={() => handlePress(type, onPress)}
    >
      {loading === type ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <Text style={{ color: '#fff', fontWeight: 'bold' }}>{label}</Text>
      )}
    </TouchableOpacity>
  );

  return (
    <View style={{ flex: 1, padding: 24, justifyContent: 'center' }}>
      <Text style={{ fontSize: 22, fontWeight: '700', marginBottom: 20, textAlign: 'center' }}>
        Επιλέξτε ρόλο
      </Text>

      <Btn label="Ιδιοκτήτης" type="owner" onPress={onOwner} color="#9C27B0" />
      <Btn label="Σερβιτόρος" type="waiter" onPress={onWaiter} color="#03A9F4" />
      <Btn label="Κουζίνα" type="kitchen" onPress={onKitchen} color="#FF9800" />
    </View>
  );
}
