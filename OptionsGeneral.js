// OptionsGeneral.js
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, ActivityIndicator } from 'react-native';
import { useStore } from './StoreContext';
import { baseUrl } from './api'; 

export default function OptionsGeneral() {
  const { storeId, user } = useStore();
  const idToken = user?.idToken;
  const authHeader = useMemo(
    () => (idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    [idToken]
  );

  const [loading, setLoading] = useState(true);
  const [maxWaiters, setMaxWaiters] = useState(0);
  const [maxKitchens, setMaxKitchens] = useState(0);

  useEffect(() => {
    if (!storeId || !idToken) return;
    (async () => {
      try {
        const res = await fetch(`${baseUrl}/stores/${storeId}`, { headers: authHeader });
        const data = await res.json();
        const f = data?.fields || {};
        setMaxWaiters(Number(f.maxWaiters?.integerValue ?? f.maxWaiters?.doubleValue ?? 0));
        setMaxKitchens(Number(f.maxKitchens?.integerValue ?? f.maxKitchens?.doubleValue ?? 0));
      } catch (e) {
        console.warn('OptionsGeneral load error', e);
      }
      setLoading(false);
    })();
  }, [storeId, idToken]);

  const patchStore = async (fields) => {
    const qs = Object.keys(fields).map(k => `updateMask.fieldPaths=${k}`).join('&');
    try {
      await fetch(`${baseUrl}/stores/${storeId}?${qs}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify({ fields }),
      });
    } catch (e) {
      console.warn('OptionsGeneral patch error', e);
    }
  };

  const onChangeWaiters = async (val) => {
    const n = Math.max(0, parseInt(val || '0', 10));
    setMaxWaiters(n);
    if (storeId && idToken) {
      await patchStore({ maxWaiters: { integerValue: String(n) } });
    }
  };

  const onChangeKitchens = async (val) => {
    const n = Math.max(0, parseInt(val || '0', 10));
    setMaxKitchens(n);
    if (storeId && idToken) {
      await patchStore({ maxKitchens: { integerValue: String(n) } });
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View style={{ padding: 16 }}>
      <Text style={{ fontSize: 18, fontWeight: '600', marginBottom: 12 }}>Γενικά</Text>

      <Text style={{ marginBottom: 6 }}>Αριθμός σερβιτόρων</Text>
      <TextInput
        keyboardType="number-pad"
        value={String(maxWaiters)}
        onChangeText={onChangeWaiters}
        style={{ backgroundColor: '#fff', borderRadius: 8, padding: 10, marginBottom: 14 }}
      />

      <Text style={{ marginBottom: 6 }}>Αριθμός κουζινών</Text>
      <TextInput
        keyboardType="number-pad"
        value={String(maxKitchens)}
        onChangeText={onChangeKitchens}
        style={{ backgroundColor: '#fff', borderRadius: 8, padding: 10 }}
      />
    </View>
  );
}
